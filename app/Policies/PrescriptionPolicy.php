<?php

namespace App\Policies;

use App\Models\Prescription;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class PrescriptionPolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: las recetas médicas son exclusivas del médico.';

    public function viewAny(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, Prescription $prescription): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function create(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function update(User $user, Prescription $prescription): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function duplicateLatest(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function delete(User $user, Prescription $prescription): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
