<?php

namespace App\Policies;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class AuditLogPolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: solo el médico puede consultar el registro de auditoría y configuración.';

    public function viewAny(User $user): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, AuditLog $auditLog): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
