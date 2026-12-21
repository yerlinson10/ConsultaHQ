<?php

namespace App\Traits;

use App\Enums\AuditAction;
use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;

trait Auditable
{
    /**
     * @var list<string>
     */
    protected static array $defaultAuditExclude = [
        'password',
        'remember_token',
        'created_at',
        'updated_at',
    ];

    public static function bootAuditable(): void
    {
        static::created(function (Model $model): void {
            /** @var self $model */
            $newValues = $model->filterAuditableAttributes($model->getAttributes());

            $model->recordAudit(AuditAction::Created, null, $newValues ?: null);
        });

        static::updated(function (Model $model): void {
            /** @var self $model */
            $changes = $model->filterAuditableAttributes($model->getChanges());

            if ($changes === []) {
                return;
            }

            $oldValues = $model->filterAuditableAttributes(
                Arr::only($model->getRawOriginal(), array_keys($changes)),
            );

            $model->recordAudit(AuditAction::Updated, $oldValues, $changes);
        });

        static::deleted(function (Model $model): void {
            /** @var self $model */
            $oldValues = $model->filterAuditableAttributes($model->getRawOriginal());

            $model->recordAudit(AuditAction::Deleted, $oldValues ?: null, null);
        });
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    protected function filterAuditableAttributes(array $attributes): array
    {
        $excluded = static::$defaultAuditExclude;

        if (property_exists($this, 'auditExclude') && is_array($this->auditExclude)) {
            $excluded = array_values(array_unique([...$excluded, ...$this->auditExclude]));
        }

        return Arr::except($attributes, $excluded);
    }

    /**
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     */
    protected function recordAudit(AuditAction $action, ?array $oldValues, ?array $newValues): void
    {
        $request = app()->bound('request') && ! app()->runningInConsole()
            ? request()
            : null;

        AuditLog::query()->create([
            'user_id' => Auth::id(),
            'action' => $action,
            'auditable_type' => $this->getMorphClass(),
            'auditable_id' => $this->getKey(),
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
        ]);
    }
}
