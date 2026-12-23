<?php

namespace App\Console\Commands;

use App\Services\LocalBackupService;
use Illuminate\Console\Command;
use RuntimeException;

class BackupLocalCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:backup-local
        {--path= : Directorio destino opcional para guardar el respaldo ZIP}
        {--only-if-missing-today : Solo crear el respaldo si no existe uno generado hoy}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Crea un respaldo ZIP local consistente de SQLite y storage/app con rotación a 14 copias.';

    /**
     * Execute the console command.
     */
    public function handle(LocalBackupService $backupService): int
    {
        $targetPath = $this->option('path');
        $customDir = is_string($targetPath) && trim($targetPath) !== '' ? trim($targetPath) : null;

        if ((bool) $this->option('only-if-missing-today') && $backupService->hasBackupForToday($customDir)) {
            $this->info('Ya existe un respaldo para el día de hoy. Se omite la creación.');

            return self::SUCCESS;
        }

        try {
            $result = $backupService->createBackup($customDir);
        } catch (RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $sizeKb = round($result['size_bytes'] / 1024, 1);
        $this->info("Respaldo creado: {$result['filename']} ({$sizeKb} KB) en {$result['path']}");

        return self::SUCCESS;
    }
}
