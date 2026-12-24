use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, RunEvent, Url};

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct RuntimeContext {
    php_binary: PathBuf,
    laravel_dir: PathBuf,
    data_dir: PathBuf,
    app_key: String,
    port: u16,
    children: Arc<Mutex<Vec<Child>>>,
    shutdown_done: Arc<Mutex<bool>>,
}

impl RuntimeContext {
    fn app_url(&self) -> String {
        format!("http://127.0.0.1:{}", self.port)
    }

    fn apply_env(&self, cmd: &mut Command) {
        let sqlite_path = self.data_dir.join("data").join("database.sqlite");
        cmd.current_dir(&self.laravel_dir)
            .env("APP_MODE", "desktop")
            .env("APP_ENV", "production")
            .env("APP_DEBUG", "false")
            .env("APP_KEY", &self.app_key)
            .env("APP_DATA_DIR", &self.data_dir)
            .env("APP_URL", self.app_url())
            .env("DB_CONNECTION", "sqlite")
            .env("DB_DATABASE", &sqlite_path)
            .env("SESSION_DRIVER", "file")
            .env("CACHE_STORE", "file")
            .env("QUEUE_CONNECTION", "database")
            .env("PDF_DRIVER", "dompdf")
            .env("LOG_CHANNEL", "daily");
    }

    fn shutdown(&self) {
        let mut already_done = match self.shutdown_done.lock() {
            Ok(guard) => guard,
            Err(poisoned) => poisoned.into_inner(),
        };

        if *already_done {
            return;
        }
        *already_done = true;

        // First stop running child processes so SQLite has no background writer contention.
        if let Ok(mut children) = self.children.lock() {
            for mut child in children.drain(..) {
                let _ = child.kill();
                let _ = child.wait();
            }
        }

        // Trigger a daily backup if none has been created today.
        let mut backup_cmd = Command::new(&self.php_binary);
        self.apply_env(&mut backup_cmd);
        apply_no_window(&mut backup_cmd);
        backup_cmd
            .args(["artisan", "app:backup-local", "--only-if-missing-today"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        if let Ok(mut child) = backup_cmd.spawn() {
            let deadline = Instant::now() + Duration::from_secs(20);
            loop {
                match child.try_wait() {
                    Ok(Some(_)) => break,
                    Ok(None) if Instant::now() < deadline => {
                        thread::sleep(Duration::from_millis(200));
                    }
                    _ => {
                        let _ = child.kill();
                        let _ = child.wait();
                        break;
                    }
                }
            }
        }
    }
}

fn apply_no_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

fn ensure_data_directories(base: &Path) -> std::io::Result<()> {
    let storage = base.join("storage");
    let dirs = [
        base.join("data"),
        base.join("backups"),
        storage.join("app").join("private"),
        storage.join("app").join("public"),
        storage.join("framework").join("cache").join("data"),
        storage.join("framework").join("cache").join("locks"),
        storage.join("framework").join("sessions"),
        storage.join("framework").join("views"),
        storage.join("logs"),
    ];

    for dir in dirs {
        fs::create_dir_all(dir)?;
    }

    Ok(())
}

fn resolve_data_dir() -> PathBuf {
    if let Some(local_data) = dirs::data_local_dir() {
        return local_data.join("ConsultorioApp");
    }

    std::env::current_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("ConsultorioApp")
}

fn resolve_runtime_paths(app: &AppHandle) -> (PathBuf, PathBuf) {
    let resource_dir = app
        .path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("resources"));

    let bundled_php = if cfg!(windows) {
        resource_dir.join("resources").join("php").join("php.exe")
    } else {
        resource_dir.join("resources").join("php").join("php")
    };

    let bundled_php_flat = if cfg!(windows) {
        resource_dir.join("php").join("php.exe")
    } else {
        resource_dir.join("php").join("php")
    };

    let php_binary = if bundled_php.is_file() {
        bundled_php
    } else if bundled_php_flat.is_file() {
        bundled_php_flat
    } else {
        PathBuf::from(if cfg!(windows) { "php.exe" } else { "php" })
    };

    let bundled_laravel = resource_dir.join("resources").join("laravel");
    let bundled_laravel_flat = resource_dir.join("laravel");

    let laravel_dir = if bundled_laravel.join("artisan").is_file() {
        bundled_laravel
    } else if bundled_laravel_flat.join("artisan").is_file() {
        bundled_laravel_flat
    } else {
        std::env::current_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .join("..")
    };

    (php_binary, laravel_dir)
}

fn ensure_persistent_app_key(php_binary: &Path, data_dir: &Path) -> Result<String, String> {
    let key_path = data_dir.join("data").join("app.key");

    if let Ok(existing) = fs::read_to_string(&key_path) {
        let trimmed = existing.trim();
        if trimmed.starts_with("base64:") && trimmed.len() > 20 {
            return Ok(trimmed.to_string());
        }
    }

    let mut cmd = Command::new(php_binary);
    apply_no_window(&mut cmd);
    cmd.args(["-r", "echo 'base64:'.base64_encode(random_bytes(32));"])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let output = cmd
        .output()
        .map_err(|err| format!("No se pudo generar la clave de cifrado local: {err}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Error generando APP_KEY local: {stderr}"));
    }

    let key = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if !key.starts_with("base64:") {
        return Err("La clave APP_KEY generada no tiene el formato esperado.".to_string());
    }

    fs::write(&key_path, &key).map_err(|err| {
        format!(
            "No se pudo guardar APP_KEY en {}: {err}",
            key_path.display()
        )
    })?;

    Ok(key)
}

fn initialize_sqlite_database(data_dir: &Path, laravel_dir: &Path) -> std::io::Result<bool> {
    let target = data_dir.join("data").join("database.sqlite");
    if target.is_file() {
        let has_data = fs::metadata(&target).map(|m| m.len() > 0).unwrap_or(false);
        return Ok(has_data);
    }

    let template = laravel_dir.join("database").join("template.sqlite");
    if template.is_file() {
        fs::copy(template, target)?;
    } else {
        fs::File::create(target)?;
    }

    Ok(false)
}

fn backup_before_migrate(ctx: &RuntimeContext) {
    let mut backup_cmd = Command::new(&ctx.php_binary);
    ctx.apply_env(&mut backup_cmd);
    apply_no_window(&mut backup_cmd);
    backup_cmd
        .args(["artisan", "app:backup-local", "--only-if-missing-today"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    if let Ok(mut child) = backup_cmd.spawn() {
        let deadline = Instant::now() + Duration::from_secs(20);
        loop {
            match child.try_wait() {
                Ok(Some(_)) => break,
                Ok(None) if Instant::now() < deadline => {
                    thread::sleep(Duration::from_millis(200));
                }
                _ => {
                    let _ = child.kill();
                    let _ = child.wait();
                    break;
                }
            }
        }
    }
}

fn find_free_port() -> u16 {
    for port in 18420..=18499 {
        if let Ok(listener) = TcpListener::bind(("127.0.0.1", port)) {
            drop(listener);
            return port;
        }
    }

    TcpListener::bind(("127.0.0.1", 0))
        .and_then(|listener| listener.local_addr())
        .map(|addr| addr.port())
        .unwrap_or(18420)
}

fn is_server_healthy(port: u16) -> bool {
    let addr = format!("127.0.0.1:{port}");
    let Ok(parsed) = addr.parse() else {
        return false;
    };

    let Ok(mut stream) = TcpStream::connect_timeout(&parsed, Duration::from_millis(500)) else {
        return false;
    };

    let _ = stream.set_read_timeout(Some(Duration::from_millis(1000)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(1000)));

    let request =
        format!("GET /up HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(request.as_bytes()).is_err() {
        return false;
    }

    let mut buffer = [0u8; 256];
    let Ok(n) = stream.read(&mut buffer) else {
        return false;
    };

    let response = String::from_utf8_lossy(&buffer[..n]);
    response.starts_with("HTTP/1.1 200") || response.starts_with("HTTP/1.0 200")
}

fn update_splash_status(app: &AppHandle, message: &str, is_error: bool) {
    if let Some(splash) = app.get_webview_window("splash") {
        let escaped = serde_json::to_string(message).unwrap_or_else(|_| "\"\"".to_string());
        let js = format!(
            "window.__SET_SPLASH_STATUS__ && window.__SET_SPLASH_STATUS__({escaped}, {is_error});"
        );
        let _ = splash.eval(&js);
    }
}

fn run_migrations(ctx: &RuntimeContext) -> Result<(), String> {
    let mut cmd = Command::new(&ctx.php_binary);
    ctx.apply_env(&mut cmd);
    apply_no_window(&mut cmd);
    cmd.args(["artisan", "migrate", "--force"])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    let output = cmd
        .output()
        .map_err(|err| format!("No se pudo ejecutar PHP para migrar la base de datos: {err}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!(
            "Error al preparar la base de datos local: {stderr}"
        ));
    }

    Ok(())
}

fn spawn_php_services(ctx: &RuntimeContext) -> Result<(), String> {
    let bind = format!("127.0.0.1:{}", ctx.port);
    let mut server_cmd = Command::new(&ctx.php_binary);
    ctx.apply_env(&mut server_cmd);
    apply_no_window(&mut server_cmd);
    server_cmd
        .args(["-S", &bind, "-t", "public", "public/router.php"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    let server_child = server_cmd
        .spawn()
        .map_err(|err| format!("No se pudo iniciar el servidor local PHP: {err}"))?;

    let mut queue_cmd = Command::new(&ctx.php_binary);
    ctx.apply_env(&mut queue_cmd);
    apply_no_window(&mut queue_cmd);
    queue_cmd
        .args([
            "artisan",
            "queue:work",
            "--sleep=5",
            "--tries=3",
            "--backoff=30",
            "--max-time=3600",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    let queue_child = queue_cmd.spawn().ok();

    if let Ok(mut children) = ctx.children.lock() {
        children.push(server_child);
        if let Some(worker) = queue_child {
            children.push(worker);
        }
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let handle = app.handle().clone();
            let data_dir = resolve_data_dir();
            let (php_binary, laravel_dir) = resolve_runtime_paths(&handle);
            let port = find_free_port();

            if let Err(err) = ensure_data_directories(&data_dir) {
                eprintln!("Error creando carpetas locales: {err}");
            }

            let app_key = ensure_persistent_app_key(&php_binary, &data_dir).unwrap_or_default();

            let ctx = Arc::new(RuntimeContext {
                php_binary,
                laravel_dir,
                data_dir,
                app_key,
                port,
                children: Arc::new(Mutex::new(Vec::new())),
                shutdown_done: Arc::new(Mutex::new(false)),
            });

            app.manage(Arc::clone(&ctx));

            thread::spawn(move || {
                update_splash_status(&handle, "Preparando carpetas y base de datos…", false);

                if let Err(err) = ensure_data_directories(&ctx.data_dir) {
                    update_splash_status(&handle, &format!("Error creando carpetas: {err}"), true);
                    return;
                }

                if ctx.app_key.is_empty() {
                    update_splash_status(
                        &handle,
                        "No se pudo inicializar la clave de cifrado local (APP_KEY).",
                        true,
                    );
                    return;
                }

                let existing_db = match initialize_sqlite_database(&ctx.data_dir, &ctx.laravel_dir)
                {
                    Ok(exists) => exists,
                    Err(err) => {
                        update_splash_status(
                            &handle,
                            &format!("Error inicializando SQLite: {err}"),
                            true,
                        );
                        return;
                    }
                };

                if existing_db {
                    update_splash_status(&handle, "Verificando respaldo de seguridad…", false);
                    backup_before_migrate(&ctx);
                }

                if let Err(err) = run_migrations(&ctx) {
                    update_splash_status(&handle, &err, true);
                    return;
                }

                update_splash_status(&handle, "Iniciando servidor local…", false);

                if let Err(err) = spawn_php_services(&ctx) {
                    update_splash_status(&handle, &err, true);
                    return;
                }

                let deadline = Instant::now() + Duration::from_secs(30);
                let mut healthy = false;
                while Instant::now() < deadline {
                    if is_server_healthy(ctx.port) {
                        healthy = true;
                        break;
                    }
                    thread::sleep(Duration::from_millis(250));
                }

                if !healthy {
                    update_splash_status(
                        &handle,
                        "El servidor local tardó demasiado en responder.",
                        true,
                    );
                    return;
                }

                if let Some(main_window) = handle.get_webview_window("main") {
                    if let Ok(url) = Url::parse(&ctx.app_url()) {
                        let _ = main_window.navigate(url);
                    }
                    let _ = main_window.show();
                    let _ = main_window.set_focus();
                }

                if let Some(splash_window) = handle.get_webview_window("splash") {
                    let _ = splash_window.close();
                }
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("No se pudo inicializar ConsultaHQ Desktop");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            if let Some(ctx) = app_handle.try_state::<Arc<RuntimeContext>>() {
                ctx.shutdown();
            }
        }
    });
}
