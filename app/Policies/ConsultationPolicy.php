<?php

namespace App\Policies;

use App\Models\Consultation;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ConsultationPolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: las consultas clínicas son exclusivas del médico.';

    public function viewAny(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, Consultation $consultation): Response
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

    public function update(User $user, Consultation $consultation): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function delete(User $user, Consultation $consultation): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
