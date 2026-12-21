<?php

namespace App\Policies;

use App\Models\MedicalTemplate;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class MedicalTemplatePolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: las plantillas médicas son exclusivas del médico.';

    public function viewAny(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, MedicalTemplate $template): Response
    {
        return $user->canAccessClinicalData() && $template->doctor_id === $user->id
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function create(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function update(User $user, MedicalTemplate $template): Response
    {
        return $user->canAccessClinicalData() && $template->doctor_id === $user->id
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function delete(User $user, MedicalTemplate $template): Response
    {
        return $user->canAccessClinicalData() && $template->doctor_id === $user->id
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
