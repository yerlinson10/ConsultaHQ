<?php

namespace App\Policies;

use App\Models\Appointment;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class AppointmentPolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para acceder a la agenda.');
    }

    public function view(User $user, Appointment $appointment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver esta cita.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para agendar citas.');
    }

    public function update(User $user, Appointment $appointment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para modificar esta cita.');
    }

    public function updateStatus(User $user, Appointment $appointment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para cambiar el estado de esta cita.');
    }

    public function markArrived(User $user, Appointment $appointment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para registrar la llegada del paciente.');
    }

    public function cancel(User $user, Appointment $appointment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para cancelar esta cita.');
    }

    public function delete(User $user, Appointment $appointment): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede eliminar citas del historial.');
    }
}
