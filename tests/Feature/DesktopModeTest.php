<?php

namespace Tests\Feature;

use App\Jobs\SendClinicalDocumentEmailJob;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class DesktopModeTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok_with_sqlite(): void
    {
        $this->get('/up')
            ->assertOk();
    }

    public function test_inertia_shares_desktop_mode_props(): void
    {
        $doctor = User::factory()->doctor()->create();

        config(['app.mode' => 'desktop']);

        $this->actingAs($doctor)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('app.mode', 'desktop')
                ->where('app.is_desktop', true)
            );
    }

    public function test_email_job_has_backoff_and_logs_offline_failures_cleanly(): void
    {
        Log::spy();

        $job = new SendClinicalDocumentEmailJob(
            consultationId: 1,
            documentType: 'prescription',
            recipientEmail: 'paciente@example.com',
        );

        $this->assertSame(3, $job->tries);
        $this->assertSame([30, 120, 300], $job->backoff);

        $job->failed(new RuntimeException('SMTP unreachable (offline)'));

        Log::shouldHaveReceived('warning')
            ->once();
    }
}
