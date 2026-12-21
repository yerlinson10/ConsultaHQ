<?php

namespace App\Policies;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class PaymentPolicy
{
    public function viewAny(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para acceder a caja y cobros.');
    }

    public function view(User $user, Payment $payment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para ver este cobro.');
    }

    public function create(User $user): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para registrar cobros.');
    }

    public function update(User $user, Payment $payment): Response
    {
        return $user->is_active && ($user->isDoctor() || $user->isSecretaria())
            ? Response::allow()
            : Response::deny('No tienes permisos para editar cobros.');
    }

    public function void(User $user, Payment $payment): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede anular cobros registrados.');
    }

    public function delete(User $user, Payment $payment): Response
    {
        return $user->isDoctor()
            ? Response::allow()
            : Response::deny('Solo el médico puede eliminar registros de caja.');
    }
}
