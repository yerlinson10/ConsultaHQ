<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\User;
use App\Services\IcalFeedService;
use App\Support\ClinicTime;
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
            'ical_privacy_mode' => $request->has('privacy_mode')
                ? $request->boolean('privacy_mode')
                : (bool) $user->ical_privacy_mode,
        ])->save();

        $feedUrl = route('calendar.feed', ['token' => $token]);

        return response()->json([
            'enabled' => true,
            'feed_url' => $feedUrl,
            'webcal_url' => preg_replace('/^https?:\/\//i', 'webcal://', $feedUrl),
            'privacy_mode' => (bool) $user->ical_privacy_mode,
            'created_at' => $user->calendar_feed_created_at?->toIso8601String(),
        ]);
    }

    /**
     * Toggle iCal privacy mode (hide patient names in external calendars).
     */
    public function updatePrivacy(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Appointment::class);

        $user = $request->user();
        $user->forceFill([
            'ical_privacy_mode' => $request->boolean('privacy_mode'),
        ])->save();

        return response()->json([
            'privacy_mode' => (bool) $user->ical_privacy_mode,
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
            'privacy_mode' => (bool) $user->ical_privacy_mode,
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

        $ics = $this->icalService->buildFeed(
            $appointments,
            $calendarName,
            ClinicTime::timezone($user),
            (bool) $user->ical_privacy_mode,
        );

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
        Gate::authorize('view', $appointment);

        $ics = $this->icalService->buildSingleEvent($appointment);
        $filename = 'cita-'.$appointment->id.'.ics';

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }
}
