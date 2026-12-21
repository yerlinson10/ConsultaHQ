<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\User;
use App\Services\IcalFeedService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class CalendarSyncController extends Controller
{
    public function __construct(private readonly IcalFeedService $icalService) {}

    /**
     * Generate or regenerate the authenticated user's private iCalendar feed token.
     */
    public function generateToken(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Appointment::class);

        $user = $request->user();
        $token = Str::random(48);

        $user->forceFill([
            'calendar_feed_token' => $token,
            'calendar_feed_created_at' => now(),
        ])->save();

        $feedUrl = route('calendar.feed', ['token' => $token]);

        return response()->json([
            'enabled' => true,
            'feed_url' => $feedUrl,
            'webcal_url' => preg_replace('/^https?:\/\//i', 'webcal://', $feedUrl),
            'created_at' => $user->calendar_feed_created_at?->toIso8601String(),
        ]);
    }

    /**
     * Revoke the authenticated user's private iCalendar feed token.
     */
    public function revokeToken(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Appointment::class);

        $user = $request->user();
        $user->forceFill([
            'calendar_feed_token' => null,
            'calendar_feed_created_at' => null,
        ])->save();

        return response()->json([
            'enabled' => false,
            'feed_url' => null,
            'webcal_url' => null,
            'created_at' => null,
        ]);
    }

    /**
     * Public token-authenticated RFC 5545 iCalendar feed for Google Calendar & Apple Calendar.
     */
    public function feed(Request $request, string $token): Response
    {
        $user = User::query()
            ->where('calendar_feed_token', $token)
            ->where('is_active', true)
            ->first();

        abort_if(! $user, 404, 'Feed de calendario no válido o revocado.');

        $allDoctors = $request->boolean('all');
        $appointments = $this->icalService->appointmentsForUser($user, $allDoctors);

        $calendarName = $user->isDoctor() && ! $allDoctors
            ? 'Agenda — '.$user->name
            : 'Agenda — '.($user->clinic_name ?: config('app.name', 'ConsultaHQ'));

        $ics = $this->icalService->buildFeed($appointments, $calendarName);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'inline; filename="agenda-consultahq.ics"',
            'Cache-Control' => 'no-cache, private, max-age=300',
        ]);
    }

    /**
     * Download a single appointment as an .ics file (for Apple Calendar / Outlook / desktop).
     */
    public function downloadAppointmentIcs(Appointment $appointment): Response
    {
        Gate::authorize('viewAny', Appointment::class);

        $ics = $this->icalService->buildSingleEvent($appointment);
        $filename = 'cita-'.$appointment->id.'.ics';

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }
}
