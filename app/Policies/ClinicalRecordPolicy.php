<?php

namespace App\Policies;

use App\Models\ClinicalRecord;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ClinicalRecordPolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: los diagnósticos e historia clínica son exclusivos del médico.';

    public function viewAny(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, ClinicalRecord $clinicalRecord): Response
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

    public function update(User $user, ClinicalRecord $clinicalRecord): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function delete(User $user, ClinicalRecord $clinicalRecord): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
