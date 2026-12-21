<?php

namespace App\Policies;

use App\Models\User;
use App\Models\WaitlistEntry;
use Illuminate\Auth\Access\Response;

class WaitlistEntryPolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver la lista de espera.');
    }

    public function view(User $user, WaitlistEntry $waitlistEntry): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver esta entrada.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para agregar pacientes a la lista de espera.');
    }

    public function update(User $user, WaitlistEntry $waitlistEntry): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para actualizar la lista de espera.');
    }

    public function convert(User $user, WaitlistEntry $waitlistEntry): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para convertir esta entrada en cita.');
    }

    public function delete(User $user, WaitlistEntry $waitlistEntry): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para eliminar entradas de la lista de espera.');
    }
}
