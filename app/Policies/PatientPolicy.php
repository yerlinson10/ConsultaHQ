<?php

namespace App\Policies;

use App\Models\Patient;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class PatientPolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver el listado de pacientes.');
    }

    public function view(User $user, Patient $patient): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver este paciente.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para registrar pacientes.');
    }

    public function update(User $user, Patient $patient): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para actualizar datos de pacientes.');
    }

    public function delete(User $user, Patient $patient): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede eliminar registros de pacientes.');
    }
}
