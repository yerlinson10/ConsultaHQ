<#
.SYNOPSIS
    Empaqueta ConsultaHQ como instalador de escritorio .exe (NSIS) para Windows usando Tauri v2.

.DESCRIPTION
    1. Compila el frontend React/Vite (public/build).
    2. Prepara una copia limpia de Laravel en src-tauri/resources/laravel con composer --no-dev y .env.desktop.
    3. Descarga y configura el binario portable de PHP 8.4 NTS x64 para Windows (con extensiones requeridas).
    4. Ejecuta `cargo tauri build --bundles nsis` para producir el instalador único .exe.
#>

param(
    [string]$PhpDownloadUrl = "https://windows.php.net/downloads/releases/archives/php-8.4.6-nts-Win32-vs17-x64.zip",
    [switch]$SkipPhpDownload
)

$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$TauriDir = Join-Path $RootDir "src-tauri"
$ResourcesDir = Join-Path $TauriDir "resources"
$LaravelOut = Join-Path $ResourcesDir "laravel"
$PhpOut = Join-Path $ResourcesDir "php"

Write-Host "==> [1/4] Compilando frontend (Vite / React 19)..." -ForegroundColor Cyan
Push-Location $RootDir
try {
    npm ci
    npm run build
} finally {
    Pop-Location
}

Write-Host "==> [2/4] Preparando aplicación Laravel en src-tauri/resources/laravel..." -ForegroundColor Cyan
if (Test-Path $LaravelOut) {
    Remove-Item -Recurse -Force $LaravelOut
}
New-Item -ItemType Directory -Force -Path $LaravelOut | Out-Null

# Copiar solo los archivos necesarios para ejecución en producción
$ExcludeDirs = @("node_modules", ".git", "tests", "src-tauri", "docker", ".agents", ".claude", ".zed", "storage", "vendor")
$ExcludeFiles = @(".env", ".phpunit.result.cache", "docker-compose.yml", "Dockerfile", ".dockerignore")

robocopy $RootDir $LaravelOut /E /NFL /NDL /NJH /NJS /NC /NS `
    /XD $ExcludeDirs `
    /XF $ExcludeFiles | Out-Null

# Crear estructura base de storage y copiar .env.desktop
$StorageBase = Join-Path $LaravelOut "storage"
foreach ($sub in @(
    "app/private",
    "app/public",
    "framework/cache/data",
    "framework/cache/locks",
    "framework/sessions",
    "framework/views",
    "logs"
)) {
    New-Item -ItemType Directory -Force -Path (Join-Path $StorageBase $sub) | Out-Null
}

Copy-Item (Join-Path $RootDir ".env.desktop.example") (Join-Path $LaravelOut ".env") -Force

Push-Location $LaravelOut
try {
    composer install --no-dev --optimize-autoloader --no-interaction

    # Crear plantilla inicial de database.sqlite (APP_KEY se genera y persiste
    # en %LOCALAPPDATA%\ConsultorioApp\data\app.key en el primer arranque).
    $TemplateDb = Join-Path $LaravelOut "database\template.sqlite"
    if (Test-Path $TemplateDb) { Remove-Item -Force $TemplateDb }
    New-Item -ItemType File -Force -Path $TemplateDb | Out-Null
    $env:APP_MODE = "desktop"
    $env:APP_KEY = "base64:" + [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
    $env:DB_CONNECTION = "sqlite"
    $env:DB_DATABASE = $TemplateDb
    php artisan migrate --force
    Remove-Item Env:\APP_MODE, Env:\APP_KEY, Env:\DB_CONNECTION, Env:\DB_DATABASE -ErrorAction SilentlyContinue
} finally {
    Pop-Location
}

Write-Host "==> [3/4] Preparando runtime portable de PHP para Windows..." -ForegroundColor Cyan
if (-not $SkipPhpDownload -and -not (Test-Path (Join-Path $PhpOut "php.exe"))) {
    New-Item -ItemType Directory -Force -Path $PhpOut | Out-Null
    $PhpZip = Join-Path $env:TEMP "php-win-portable.zip"
    Write-Host "    Descargando PHP desde $PhpDownloadUrl ..."
    Invoke-WebRequest -Uri $PhpDownloadUrl -OutFile $PhpZip
    Expand-Archive -Path $PhpZip -DestinationPath $PhpOut -Force
    Remove-Item -Force $PhpZip
}

if (Test-Path $PhpOut) {
    $PhpIni = @"
[PHP]
engine = On
short_open_tag = Off
max_execution_time = 120
memory_limit = 512M
error_reporting = E_ALL & ~E_DEPRECATED & ~E_STRICT
display_errors = Off
log_errors = On
post_max_size = 64M
upload_max_filesize = 64M
default_charset = "UTF-8"
extension_dir = "ext"
extension=curl
extension=fileinfo
extension=gd
extension=mbstring
extension=openssl
extension=pdo_sqlite
extension=sqlite3
extension=zip
date.timezone = America/Santo_Domingo
"@
    Set-Content -Path (Join-Path $PhpOut "php.ini") -Value $PhpIni -Encoding UTF8
}

Write-Host "==> [4/4] Compilando instalador NSIS (.exe) con Tauri v2..." -ForegroundColor Cyan
Push-Location $TauriDir
try {
    cargo tauri build --bundles nsis
} finally {
    Pop-Location
}

$BundleDir = Join-Path $TauriDir "target\release\bundle\nsis"
Write-Host ""
Write-Host "Build completado. Revisa el instalador .exe en: $BundleDir" -ForegroundColor Green
