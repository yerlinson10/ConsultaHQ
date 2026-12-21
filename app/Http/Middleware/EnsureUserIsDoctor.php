<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsDoctor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isDoctor()) {
            abort(Response::HTTP_FORBIDDEN, 'Acceso restringido al rol médico.');
        }

        return $next($request);
    }
}
