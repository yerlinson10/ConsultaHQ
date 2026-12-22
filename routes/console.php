<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('appointments:send-reminders')->everyFifteenMinutes()->withoutOverlapping();
Schedule::command('appointments:close-stale-waiting')->dailyAt('02:00');
