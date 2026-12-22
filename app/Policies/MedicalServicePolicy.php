<?php

namespace App\Policies;

use App\Models\MedicalService;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class MedicalServicePolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para consultar el tarifario.');
    }

    public function view(User $user, MedicalService $medicalService): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver este servicio.');
    }

    public function create(User $user): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede configurar el tarifario de consultas.');
    }

    public function update(User $user, MedicalService $medicalService): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede modificar tarifas de consultas.');
    }

    public function delete(User $user, MedicalService $medicalService): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede eliminar servicios del tarifario.');
    }
}
