<?php

namespace App\Policies;

use App\Models\DocumentTemplate;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class DocumentTemplatePolicy
{
    private const DENY_MESSAGE = 'Acceso denegado: las plantillas clínicas son exclusivas del médico.';

    public function viewAny(User $user): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function view(User $user, DocumentTemplate $documentTemplate): Response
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

    public function update(User $user, DocumentTemplate $documentTemplate): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }

    public function delete(User $user, DocumentTemplate $documentTemplate): Response
    {
        return $user->canAccessClinicalData()
            ? Response::allow()
            : Response::deny(self::DENY_MESSAGE);
    }
}
