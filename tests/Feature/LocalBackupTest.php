<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\LocalBackupService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

class LocalBackupTest extends TestCase
{
    use RefreshDatabase;

    private string $tempRoot;

    private User $doctor;

    protected function setUp(): void
    {
        parent::setUp();

        $this->tempRoot = sys_get_temp_dir().'/consultahq-backup-test-'.uniqid();
        File::ensureDirectoryExists($this->tempRoot.'/backups');
        File::ensureDirectoryExists(storage_path('app/private'));

        $this->doctor = User::factory()->doctor()->create();
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tempRoot);
        $configPath = storage_path('app/private/backup-config.json');
        if (is_file($configPath)) {
            @unlink($configPath);
        }

        parent::tearDown();
    }

    public function test_backup_command_creates_zip_with_storage_files_and_skips_when_only_if_missing_today(): void
    {
        $markerFile = storage_path('app/private/backup-test-marker.txt');
        file_put_contents($markerFile, 'contenido-clinico-de-prueba');

        try {
            $this->artisan('app:backup-local', ['--path' => $this->tempRoot.'/backups'])
                ->assertExitCode(0);

            $files = glob($this->tempRoot.'/backups/consultahq-backup-*.zip') ?: [];
            $this->assertCount(1, $files);

            $zip = new ZipArchive;
            $this->assertTrue($zip->open($files[0]));
            $this->assertNotFalse($zip->locateName('backup-manifest.json'));
            $this->assertNotFalse($zip->locateName('storage/app/private/backup-test-marker.txt'));
            $zip->close();

            $this->artisan('app:backup-local', [
                '--path' => $this->tempRoot.'/backups',
                '--only-if-missing-today' => true,
            ])->assertExitCode(0);

            $filesAfter = glob($this->tempRoot.'/backups/consultahq-backup-*.zip') ?: [];
            $this->assertCount(1, $filesAfter);
        } finally {
            @unlink($markerFile);
        }
    }

    public function test_backup_service_rotates_old_copies_keeping_latest_fourteen(): void
    {
        $dir = $this->tempRoot.'/backups';

        for ($i = 1; $i <= 16; $i++) {
            $day = str_pad((string) $i, 2, '0', STR_PAD_LEFT);
            $path = "{$dir}/consultahq-backup-2026-11-{$day}_120000.zip";
            file_put_contents($path, 'fake-zip');
            touch($path, strtotime("2026-11-{$day} 12:00:00"));
        }

        $service = app(LocalBackupService::class);
        $service->setBackupDirectory($dir);
        $service->createBackup($dir);

        $remaining = glob($dir.'/consultahq-backup-*.zip') ?: [];
        $this->assertCount(LocalBackupService::MAX_BACKUPS, $remaining);
    }

    public function test_doctor_can_manage_backups_and_download_archives_via_settings_endpoints(): void
    {
        Storage::disk('local')->put('doctor-assets/sample.txt', 'ok');
        $dir = $this->tempRoot.'/backups';

        $this->actingAs($this->doctor)
            ->patch(route('settings.backups.settings'), ['backup_dir' => $dir])
            ->assertRedirect();

        $createResponse = $this->actingAs($this->doctor)
            ->postJson(route('settings.backups.store'));

        $createResponse->assertStatus(201)
            ->assertJsonStructure([
                'message',
                'filename',
                'download_url',
                'backup' => [
                    'backup_dir',
                    'last_backup_at',
                    'backups',
                ],
            ]);

        $filename = (string) $createResponse->json('filename');

        $downloadResponse = $this->actingAs($this->doctor)
            ->get(route('settings.backups.download', ['filename' => $filename]));

        $downloadResponse->assertOk();
        $this->assertStringContainsString('application/zip', (string) $downloadResponse->headers->get('Content-Type'));

        $traversalResponse = $this->actingAs($this->doctor)
            ->get(route('settings.backups.download', ['filename' => '..%2F..%2F.env']));
        $traversalResponse->assertNotFound();
    }

    public function test_secretaria_cannot_access_backups_settings(): void
    {
        $secretaria = User::factory()->secretaria()->create();

        $this->actingAs($secretaria)
            ->get(route('settings.backups'))
            ->assertForbidden();
    }
}
