<?php

namespace App\Policies;

use App\Models\Insurer;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class InsurerPolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para consultar aseguradoras.');
    }

    public function view(User $user, Insurer $insurer): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver esta aseguradora.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para registrar aseguradoras.');
    }

    public function update(User $user, Insurer $insurer): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede editar aseguradoras.');
    }

    public function delete(User $user, Insurer $insurer): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede eliminar aseguradoras.');
    }
}
