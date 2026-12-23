<?php

namespace App\Providers;

use App\Contracts\PdfRendererInterface;
use App\Services\DompdfService;
use App\Services\GotenbergPdfService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Events\DiagnosingHealth;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(PdfRendererInterface::class, function (): PdfRendererInterface {
            return match (config('pdf.driver', 'gotenberg')) {
                'dompdf' => new DompdfService,
                default => new GotenbergPdfService,
            };
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Event::listen(DiagnosingHealth::class, function (): void {
            DB::connection()->select('SELECT 1');
        });
        RateLimiter::for('login', function (Request $request): Limit {
            $email = Str::transliterate(Str::lower((string) $request->input('email', '')));

            return Limit::perMinute(10)->by("login:{$email}|{$request->ip()}");
        });

        RateLimiter::for('two-factor', function (Request $request): Limit {
            $loginId = (string) ($request->session()->get('login.id') ?? $request->ip());

            return Limit::perMinute(6)->by("two-factor:{$loginId}|{$request->ip()}");
        });

        RateLimiter::for('password-reset', function (Request $request): Limit {
            return Limit::perMinute(5)->by("password-reset:{$request->ip()}");
        });

        RateLimiter::for('security-settings', function (Request $request): Limit {
            $id = (string) ($request->user()?->id ?? $request->ip());

            return Limit::perMinute(10)->by("security-settings:{$id}");
        });

        RateLimiter::for('calendar-feed', function (Request $request): Limit {
            return Limit::perMinute(60)->by("calendar-feed:{$request->ip()}");
        });
    }
}
