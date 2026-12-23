<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use SplFileInfo;
use ZipArchive;

class LocalBackupService
{
    public const int MAX_BACKUPS = 14;

    private const string FILENAME_PREFIX = 'consultahq-backup-';

    private const string FILENAME_PATTERN = '/^consultahq-backup-\d{4}-\d{2}-\d{2}_\d{6}\.zip$/';

    public function getDefaultBackupDirectory(): string
    {
        $dataDir = config('app.data_dir');
        if (is_string($dataDir) && trim($dataDir) !== '') {
            return rtrim(trim($dataDir), '/\\').DIRECTORY_SEPARATOR.'backups';
        }

        return storage_path('app'.DIRECTORY_SEPARATOR.'backups');
    }

    public function getBackupDirectory(): string
    {
        $config = $this->readConfig();
        $configured = $config['backup_dir'] ?? null;

        if (is_string($configured) && trim($configured) !== '') {
            return rtrim(trim($configured), '/\\');
        }

        return $this->getDefaultBackupDirectory();
    }

    public function setBackupDirectory(?string $path): string
    {
        $normalized = ($path === null || trim($path) === '') ? null : rtrim(trim($path), '/\\');

        if ($normalized !== null) {
            if (! is_dir($normalized) && ! @mkdir($normalized, 0755, true) && ! is_dir($normalized)) {
                throw new RuntimeException("No se pudo crear la carpeta de respaldos: {$normalized}");
            }

            if (! is_writable($normalized)) {
                throw new RuntimeException("La carpeta de respaldos no tiene permisos de escritura: {$normalized}");
            }
        }

        $config = $this->readConfig();
        $config['backup_dir'] = $normalized;
        $this->writeConfig($config);

        return $this->getBackupDirectory();
    }

    /**
     * @return array{
     *     backup_dir: string,
     *     default_backup_dir: string,
     *     is_custom_dir: bool,
     *     last_backup_at: string|null,
     *     last_backup_filename: string|null,
     *     last_backup_size_bytes: int|null,
     *     max_backups: int,
     *     backups: list<array{filename: string, size_bytes: int, created_at: string}>
     * }
     */
    public function getStatus(): array
    {
        $config = $this->readConfig();
        $defaultDir = $this->getDefaultBackupDirectory();
        $currentDir = $this->getBackupDirectory();
        $backups = $this->listBackups($currentDir);

        $latest = $backups[0] ?? null;

        return [
            'backup_dir' => $currentDir,
            'default_backup_dir' => $defaultDir,
            'is_custom_dir' => $currentDir !== $defaultDir,
            'last_backup_at' => $config['last_backup_at'] ?? ($latest['created_at'] ?? null),
            'last_backup_filename' => $config['last_backup_filename'] ?? ($latest['filename'] ?? null),
            'last_backup_size_bytes' => isset($config['last_backup_size_bytes'])
                ? (int) $config['last_backup_size_bytes']
                : ($latest['size_bytes'] ?? null),
            'max_backups' => self::MAX_BACKUPS,
            'backups' => $backups,
        ];
    }

    public function hasBackupForToday(?string $targetDir = null): bool
    {
        $dir = $targetDir !== null && trim($targetDir) !== ''
            ? rtrim(trim($targetDir), '/\\')
            : $this->getBackupDirectory();

        $todayPrefix = self::FILENAME_PREFIX.now()->format('Y-m-d').'_';

        foreach ($this->listBackups($dir) as $backup) {
            if (str_starts_with($backup['filename'], $todayPrefix)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array{path: string, filename: string, size_bytes: int, created_at: string}
     */
    public function createBackup(?string $targetDir = null): array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new RuntimeException('La extensión PHP zip (ZipArchive) es requerida para crear respaldos.');
        }

        $dir = $targetDir !== null && trim($targetDir) !== ''
            ? rtrim(trim($targetDir), '/\\')
            : $this->getBackupDirectory();

        if (! is_dir($dir) && ! @mkdir($dir, 0755, true) && ! is_dir($dir)) {
            throw new RuntimeException("No se pudo crear la carpeta de respaldos: {$dir}");
        }

        $timestamp = now();
        $filename = self::FILENAME_PREFIX.$timestamp->format('Y-m-d_His').'.zip';
        $zipPath = $dir.DIRECTORY_SEPARATOR.$filename;
        $counter = 1;

        while (file_exists($zipPath)) {
            $filename = self::FILENAME_PREFIX.$timestamp->format('Y-m-d_His').'_'.$counter.'.zip';
            $zipPath = $dir.DIRECTORY_SEPARATOR.$filename;
            $counter++;
        }

        $snapshotPath = $this->createSqliteSnapshot();

        try {
            $zip = new ZipArchive;
            $openResult = $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);

            if ($openResult !== true) {
                throw new RuntimeException("No se pudo crear el archivo ZIP de respaldo (código {$openResult}).");
            }

            if ($snapshotPath !== null && is_file($snapshotPath)) {
                $zip->addFile($snapshotPath, 'database.sqlite');
            }

            $storageAppPath = storage_path('app');
            if (is_dir($storageAppPath)) {
                $this->addDirectoryToZip($zip, $storageAppPath, 'storage/app');
            }

            $manifest = json_encode([
                'app' => config('app.name', 'ConsultaHQ'),
                'mode' => config('app.mode', 'web'),
                'created_at' => $timestamp->toIso8601String(),
                'db_driver' => DB::getDriverName(),
                'includes_database' => $snapshotPath !== null && is_file($snapshotPath),
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            if ($manifest !== false) {
                $zip->addFromString('backup-manifest.json', $manifest);
            }

            $zip->close();
        } finally {
            if ($snapshotPath !== null && is_file($snapshotPath)) {
                @unlink($snapshotPath);
            }
        }

        $sizeBytes = (int) (filesize($zipPath) ?: 0);

        $this->rotateBackups($dir);

        $config = $this->readConfig();
        $config['last_backup_at'] = $timestamp->toIso8601String();
        $config['last_backup_filename'] = $filename;
        $config['last_backup_size_bytes'] = $sizeBytes;
        $this->writeConfig($config);

        return [
            'path' => $zipPath,
            'filename' => $filename,
            'size_bytes' => $sizeBytes,
            'created_at' => $timestamp->toIso8601String(),
        ];
    }

    public function resolveBackupPath(string $filename): ?string
    {
        $safe = basename($filename);
        if (preg_match(self::FILENAME_PATTERN, $safe) !== 1 && preg_match('/^consultahq-backup-\d{4}-\d{2}-\d{2}_\d{6}_\d+\.zip$/', $safe) !== 1) {
            return null;
        }

        $fullPath = $this->getBackupDirectory().DIRECTORY_SEPARATOR.$safe;

        return is_file($fullPath) ? $fullPath : null;
    }

    /**
     * @return list<array{filename: string, size_bytes: int, created_at: string}>
     */
    private function listBackups(string $dir): array
    {
        if (! is_dir($dir)) {
            return [];
        }

        $files = glob($dir.DIRECTORY_SEPARATOR.self::FILENAME_PREFIX.'*.zip') ?: [];
        $items = [];

        foreach ($files as $file) {
            if (! is_file($file)) {
                continue;
            }

            $name = basename($file);
            if (preg_match('/^consultahq-backup-\d{4}-\d{2}-\d{2}_\d{6}(?:_\d+)?\.zip$/', $name) !== 1) {
                continue;
            }

            $mtime = filemtime($file) ?: time();
            $items[] = [
                'filename' => $name,
                'size_bytes' => (int) (filesize($file) ?: 0),
                'created_at' => Carbon::createFromTimestamp($mtime)->toIso8601String(),
                '_sort' => $mtime.'|'.$name,
            ];
        }

        usort($items, fn (array $a, array $b): int => strcmp($b['_sort'], $a['_sort']));

        return array_map(
            fn (array $item): array => [
                'filename' => $item['filename'],
                'size_bytes' => $item['size_bytes'],
                'created_at' => $item['created_at'],
            ],
            $items,
        );
    }

    private function rotateBackups(string $dir): void
    {
        $backups = $this->listBackups($dir);
        if (count($backups) <= self::MAX_BACKUPS) {
            return;
        }

        $toDelete = array_slice($backups, self::MAX_BACKUPS);
        foreach ($toDelete as $item) {
            $path = $dir.DIRECTORY_SEPARATOR.$item['filename'];
            if (is_file($path)) {
                @unlink($path);
            }
        }
    }

    private function createSqliteSnapshot(): ?string
    {
        if (DB::getDriverName() !== 'sqlite') {
            return null;
        }

        $dbPath = (string) DB::connection()->getDatabaseName();
        if ($dbPath === '' || $dbPath === ':memory:') {
            return null;
        }

        $tmpDir = storage_path('app'.DIRECTORY_SEPARATOR.'private'.DIRECTORY_SEPARATOR.'tmp-backup');
        if (! is_dir($tmpDir)) {
            @mkdir($tmpDir, 0755, true);
        }

        $snapshotPath = $tmpDir.DIRECTORY_SEPARATOR.'snapshot-'.uniqid('', true).'.sqlite';

        try {
            $escaped = str_replace("'", "''", str_replace('\\', '/', $snapshotPath));
            DB::statement("VACUUM INTO '{$escaped}'");

            if (is_file($snapshotPath) && filesize($snapshotPath) > 0) {
                return $snapshotPath;
            }
        } catch (\Throwable) {
            if (is_file($snapshotPath)) {
                @unlink($snapshotPath);
            }
        }

        if (is_file($dbPath) && @copy($dbPath, $snapshotPath)) {
            return $snapshotPath;
        }

        return null;
    }

    private function addDirectoryToZip(ZipArchive $zip, string $sourceDir, string $zipPrefix): void
    {
        $realSource = realpath($sourceDir);
        if ($realSource === false) {
            return;
        }

        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($realSource, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::LEAVES_ONLY,
        );

        /** @var SplFileInfo $file */
        foreach ($iterator as $file) {
            if (! $file->isFile()) {
                continue;
            }

            $filePath = $file->getRealPath();
            if ($filePath === false) {
                continue;
            }

            $relative = str_replace('\\', '/', substr($filePath, strlen($realSource) + 1));

            // Exclude backup archives and temporary scratch directories to avoid recursive bloat.
            if (
                str_starts_with($relative, 'backups/')
                || str_starts_with($relative, 'private/tmp-pdf/')
                || str_starts_with($relative, 'private/tmp-backup/')
            ) {
                continue;
            }

            $zip->addFile($filePath, $zipPrefix.'/'.$relative);
        }
    }

    private function configPath(): string
    {
        return storage_path('app'.DIRECTORY_SEPARATOR.'private'.DIRECTORY_SEPARATOR.'backup-config.json');
    }

    /**
     * @return array<string, mixed>
     */
    private function readConfig(): array
    {
        $path = $this->configPath();
        if (! is_file($path)) {
            return [];
        }

        $raw = file_get_contents($path);
        if (! is_string($raw) || $raw === '') {
            return [];
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : [];
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private function writeConfig(array $config): void
    {
        $path = $this->configPath();
        $dir = dirname($path);

        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        file_put_contents(
            $path,
            (string) json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        );
    }
}
