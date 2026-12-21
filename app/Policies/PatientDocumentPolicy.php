<?php

namespace App\Policies;

use App\Models\PatientDocument;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class PatientDocumentPolicy
{
    private const SENSITIVE_DENY_MESSAGE = 'Acceso denegado: este documento está marcado como clínico sensible y es exclusivo del médico.';

    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver documentos de pacientes.');
    }

    public function view(User $user, PatientDocument $document): Response
    {
        if (! $user->is_active) {
            return Response::deny('Tu cuenta está desactivada.');
        }

        if ($document->is_clinical_sensitive) {
            return $user->canAccessClinicalData()
                ? Response::allow()
                : Response::deny(self::SENSITIVE_DENY_MESSAGE);
        }

        return ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para acceder a este documento.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para subir documentos.');
    }

    public function download(User $user, PatientDocument $document): Response
    {
        return $this->view($user, $document);
    }

    public function toggleSensitivity(User $user, PatientDocument $document): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede marcar o desmarcar documentos como clínicos sensibles.');
    }

    public function delete(User $user, PatientDocument $document): Response
    {
        if ($user->isDoctor()) {
            return Response::allow();
        }

        if ($user->isSecretaria() && ! $document->is_clinical_sensitive && $document->uploaded_by === $user->id) {
            return Response::allow();
        }

        return Response::deny('No tienes permisos para eliminar este documento.');
    }
}
