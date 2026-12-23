# ConsultaHQ

Sistema de gestión clínica y consultorio médico construido con **Laravel 13**, **Inertia.js v3**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL**, **Valkey** y **Gotenberg**.

## Módulos principales

- **Agenda y lista de espera:** Vistas diaria, semanal y mensual, control de horarios y solapamientos, sala de espera, confirmación de citas y sincronización iCal (`.ics`).
- **Pacientes y expediente clínico:** CRUD con búsqueda server-side, documentos adjuntos privados, informe general con control de concurrencia y sincronización de consultas.
- **Consultas y prescripciones:** Workspace clínico, recetas, catálogo de analíticas, plantillas reutilizables, notas/addenda y cierre/firma.
- **Generación de PDFs y envíos:** Recetas, órdenes, informes, recibos y cuadre de caja generados vía Gotenberg, con envío en cola por correo.
- **Facturación y ARS:** Tarifario de servicios, aseguradoras y coberturas, cobros parciales/totales multi-moneda, seguimiento de reclamaciones ARS, anulación auditada, exportación CSV y cuadre de caja.
- **Seguridad y configuración:** Roles y políticas de autorización (`doctor` / `secretaria`), 2FA (TOTP + códigos de recuperación), auditoría, perfil médico y branding.

## Requisitos previos

- Docker y Docker Compose (recomendado), **o**
- PHP 8.4+, Composer 2, Node.js 22+, PostgreSQL 17, Valkey/Redis y Gotenberg 8.

## Inicio rápido con Docker

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate
docker compose exec app npm install
docker compose exec app npm run build
```

La aplicación queda disponible en `http://localhost:8080` (configurable con `APP_PORT`).

### Servicios en `docker-compose.yml`

| Servicio | Propósito |
| --- | --- |
| `app` | FrankenPHP + Caddy sirviendo la aplicación Laravel/Inertia |
| `postgres` | Base de datos PostgreSQL 17 |
| `valkey` | Caché, sesiones y colas (compatible con Redis) |
| `queue` | Worker de colas (`php artisan queue:work redis`) para correos/trabajos en segundo plano |
| `scheduler` | Planificador (`php artisan schedule:work`) para recordatorios de citas y cierre nocturno de sala de espera |
| `gotenberg` | Motor Chromium para generar PDFs clínicos y recibos |

## Variables de entorno clave para producción

- `APP_ENV=production` y `APP_DEBUG=false`
- `APP_TIMEZONE=America/Santo_Domingo` (ajustar según la zona horaria de la clínica)
- `APP_URL=https://tu-dominio.com`
- `MAIL_MAILER=smtp` (o proveedor transaccional) con `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` y `MAIL_FROM_ADDRESS`
- `BUILD_TARGET=prod`

## Tareas programadas (`routes/console.php`)

- `appointments:send-reminders` — cada 15 minutos (`withoutOverlapping`)
- `appointments:close-stale-waiting` — todos los días a las `02:00`

## Respaldos

El script [docker/backup.sh](docker/backup.sh) genera un dump comprimido de PostgreSQL y un archivo `tar.gz` de `storage/app`, con retención configurable:

```bash
./docker/backup.sh
```

Variables opcionales: `BACKUP_DIR` (por defecto `./backups`), `RETENTION_DAYS` (por defecto `14`), `POSTGRES_CONTAINER`, `DB_DATABASE`, `DB_USERNAME`.

## Desarrollo y pruebas

```bash
# Compilar frontend para producción
npm run build

# Verificar tipos TypeScript
npx tsc --noEmit

# Formateo PHP (Pint)
vendor/bin/pint --dirty --format agent

# Suite de pruebas (PHPUnit)
php artisan test --compact
```

> **Nota sobre datos de prueba:** Actualmente existen migraciones de datos demo en `database/migrations/` (`2026_12_22_203929_seed_demo_*` y `2026_12_22_203930_seed_demo_*`). Antes de un despliegue limpio en producción, conviene moverlas a `database/seeders/`.
