<?php

namespace App\Http\Controllers;

use App\Contracts\PdfRendererInterface;
use App\Enums\AppointmentStatus;
use App\Enums\Currency;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Requests\StorePaymentRequest;
use App\Http\Requests\VoidPaymentRequest;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Insurer;
use App\Models\MedicalService;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\User;
use App\Support\ClinicTime;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\View\View;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BillingController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Payment::class);

        $user = $request->user();
        $defaultCurrency = self::clinicDefaultCurrency($user);

        $search = trim((string) $request->query('search', ''));
        $method = trim((string) $request->query('method', ''));
        $status = trim((string) $request->query('status', ''));
        $currency = trim((string) $request->query('currency', ''));
        $dateFrom = trim((string) $request->query('date_from', ''));
        $dateTo = trim((string) $request->query('date_to', ''));
        $tab = (string) $request->query('tab', 'payments');

        $paymentsQuery = $this->buildFilteredPaymentsQuery($search, $method, $status, $currency, $dateFrom, $dateTo);

        // SQL-aggregated totals grouped by currency (never mixing DOP + USD)
        $periodByCurrencyRows = (clone $paymentsQuery)
            ->where('status', PaymentStatus::Paid->value)
            ->selectRaw('currency, SUM(amount_cents) as total_cents, COUNT(*) as count')
            ->groupBy('currency')
            ->get();

        $periodByCurrency = $periodByCurrencyRows->mapWithKeys(fn ($row) => [
            (string) ($row->currency ?: $defaultCurrency) => [
                'currency' => (string) ($row->currency ?: $defaultCurrency),
                'total_cents' => (int) $row->total_cents,
                'count' => (int) $row->count,
            ],
        ])->all();

        $periodVoidCount = (clone $paymentsQuery)
            ->where('status', PaymentStatus::Void->value)
            ->count();

        $methodCurrencyFilter = ($currency !== '' && $currency !== 'all') ? $currency : $defaultCurrency;
        $methodRows = (clone $paymentsQuery)
            ->where('status', PaymentStatus::Paid->value)
            ->where('currency', $methodCurrencyFilter)
            ->selectRaw('method, SUM(amount_cents) as total_cents, COUNT(*) as count')
            ->groupBy('method')
            ->get()
            ->keyBy('method');

        $breakdownByMethod = [];
        foreach (PaymentMethod::cases() as $pm) {
            $row = $methodRows->get($pm->value);
            $breakdownByMethod[$pm->value] = [
                'method' => $pm->value,
                'label' => $pm->label(),
                'count' => (int) ($row->count ?? 0),
                'total_cents' => (int) ($row->total_cents ?? 0),
                'currency' => $methodCurrencyFilter,
            ];
        }

        $paymentsPaginator = $paymentsQuery
            ->latest('paid_at')
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        $payments = $paymentsPaginator->getCollection()
            ->map(fn (Payment $p) => $this->serializePayment($p))
            ->values();

        [$todayStartUtc, $todayEndUtc] = ClinicTime::todayUtcRange($user);
        $todayByCurrencyRows = Payment::query()
            ->whereBetween('paid_at', [$todayStartUtc, $todayEndUtc])
            ->where('status', PaymentStatus::Paid->value)
            ->selectRaw('currency, SUM(amount_cents) as total_cents, COUNT(*) as count')
            ->groupBy('currency')
            ->get();

        $todayByCurrency = $todayByCurrencyRows->mapWithKeys(fn ($row) => [
            (string) ($row->currency ?: $defaultCurrency) => [
                'currency' => (string) ($row->currency ?: $defaultCurrency),
                'total_cents' => (int) $row->total_cents,
                'count' => (int) $row->count,
            ],
        ])->all();

        $pendingCharges = $this->buildPendingCharges($defaultCurrency, $user->canAccessClinicalData());

        $pendingByCurrency = collect($pendingCharges)
            ->groupBy('currency')
            ->map(fn ($group, $curr) => [
                'currency' => (string) $curr,
                'total_cents' => (int) $group->sum('balance_cents'),
                'count' => $group->count(),
            ])
            ->values()
            ->all();

        $primaryPendingCents = (int) collect($pendingCharges)
            ->where('currency', $defaultCurrency)
            ->sum('balance_cents');

        // 14-day revenue trend for the active/default currency
        $trendCurrency = $methodCurrencyFilter;
        $clinicNow = ClinicTime::now($user);
        $trendStart = $clinicNow->copy()->subDays(13)->startOfDay();
        $recentPaid = Payment::query()
            ->where('status', PaymentStatus::Paid->value)
            ->where('currency', $trendCurrency)
            ->where('paid_at', '>=', $trendStart->copy()->setTimezone((string) config('app.timezone', 'UTC')))
            ->get(['paid_at', 'amount_cents']);

        $trendBuckets = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = $clinicNow->copy()->subDays($i);
            $key = $day->toDateString();
            $trendBuckets[$key] = [
                'date' => $key,
                'label' => $day->format('d/m'),
                'total_cents' => 0,
                'count' => 0,
            ];
        }
        foreach ($recentPaid as $p) {
            if (! $p->paid_at) {
                continue;
            }
            $dayKey = ClinicTime::toClinic($p->paid_at, $user)->toDateString();
            if (isset($trendBuckets[$dayKey])) {
                $trendBuckets[$dayKey]['total_cents'] += (int) $p->amount_cents;
                $trendBuckets[$dayKey]['count']++;
            }
        }

        // ARS Claims (payments with insurance_coverage_cents > 0)
        $arsClaims = Payment::query()
            ->with(['patient:id,first_name,last_name,document_id,insurance_number', 'insurer:id,name,code', 'medicalService:id,name'])
            ->where('status', PaymentStatus::Paid->value)
            ->where('insurance_coverage_cents', '>', 0)
            ->latest('paid_at')
            ->limit(100)
            ->get()
            ->map(fn (Payment $p) => [
                'id' => $p->id,
                'receipt_number' => $p->receipt_number ?? sprintf('REC-%04d', $p->id),
                'patient_id' => $p->patient_id,
                'patient_name' => $p->patient?->full_name ?? '—',
                'patient_document' => $p->patient?->document_id,
                'patient_insurance_number' => $p->patient?->insurance_number,
                'insurer_id' => $p->insurer_id,
                'insurer_name' => $p->insurer?->name ?? $p->insurance_provider ?? 'Sin ARS',
                'authorization_number' => $p->authorization_number,
                'ncf_number' => $p->ncf_number,
                'concept' => $p->concept ?? $p->medicalService?->name ?? 'Consulta médica',
                'insurance_coverage_cents' => $p->insurance_coverage_cents,
                'currency' => $p->currency ?: $defaultCurrency,
                'ars_claim_status' => $p->ars_claim_status === 'none' ? 'pending' : $p->ars_claim_status,
                'ars_claim_status_label' => $p->ars_claim_status === 'none' ? 'Pendiente' : $p->arsClaimStatusLabel(),
                'paid_at' => $p->paid_at?->toIso8601String(),
                'ars_claimed_at' => $p->ars_claimed_at?->toIso8601String(),
                'ars_paid_at' => $p->ars_paid_at?->toIso8601String(),
            ])
            ->values();

        $services = MedicalService::query()
            ->with('insurerCoverages:id,medical_service_id,insurer_id,coverage_cents')
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (MedicalService $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'code' => $s->code,
                'description' => $s->description,
                'default_price_cents' => $s->default_price_cents,
                'currency' => $s->currency,
                'default_duration_minutes' => $s->default_duration_minutes,
                'is_active' => $s->is_active,
                'insurer_coverages' => $s->insurerCoverages
                    ->mapWithKeys(fn ($c) => [(string) $c->insurer_id => $c->coverage_cents])
                    ->all(),
            ]);

        $insurers = Insurer::query()
            ->withCount('serviceCoverages')
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (Insurer $ins) => [
                'id' => $ins->id,
                'name' => $ins->name,
                'code' => $ins->code,
                'phone' => $ins->phone,
                'email' => $ins->email,
                'notes' => $ins->notes,
                'is_active' => $ins->is_active,
                'coverages_count' => $ins->service_coverages_count,
            ]);

        $patients = Patient::query()
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit(100)
            ->get(['id', 'first_name', 'last_name', 'document_id', 'insurer_id', 'insurance_provider'])
            ->map(fn (Patient $p) => [
                'id' => $p->id,
                'name' => $p->full_name,
                'document_id' => $p->document_id,
                'insurer_id' => $p->insurer_id,
                'insurance_provider' => $p->insurance_provider,
            ]);

        $preselectedCharge = $this->resolvePreselectedCharge($request, $defaultCurrency, $user->canAccessClinicalData());

        $todayPrimary = $todayByCurrency[$defaultCurrency]['total_cents'] ?? 0;
        $todayCount = (int) collect($todayByCurrency)->sum('count');
        $periodPrimary = ($currency !== '' && $currency !== 'all')
            ? ($periodByCurrency[$currency]['total_cents'] ?? 0)
            : ($periodByCurrency[$defaultCurrency]['total_cents'] ?? 0);
        $periodCount = (int) collect($periodByCurrency)->sum('count');

        return Inertia::render('Billing', [
            'summary' => [
                'default_currency' => $defaultCurrency,
                'today_total_cents' => (int) $todayPrimary,
                'today_by_currency' => array_values($todayByCurrency),
                'today_count' => $todayCount,
                'period_total_cents' => (int) $periodPrimary,
                'period_by_currency' => array_values($periodByCurrency),
                'period_count' => $periodCount,
                'period_void_count' => $periodVoidCount,
                'pending_total_cents' => $primaryPendingCents,
                'pending_by_currency' => $pendingByCurrency,
                'pending_count' => count($pendingCharges),
                'breakdown_by_method' => array_values($breakdownByMethod),
                'revenue_trend' => [
                    'currency' => $trendCurrency,
                    'days' => array_values($trendBuckets),
                ],
            ],
            'payments' => $payments,
            'paymentsMeta' => [
                'current_page' => $paymentsPaginator->currentPage(),
                'last_page' => $paymentsPaginator->lastPage(),
                'per_page' => $paymentsPaginator->perPage(),
                'total' => $paymentsPaginator->total(),
                'prev_page_url' => $paymentsPaginator->previousPageUrl(),
                'next_page_url' => $paymentsPaginator->nextPageUrl(),
            ],
            'pendingCharges' => $pendingCharges,
            'arsClaims' => $arsClaims,
            'services' => $services,
            'insurers' => $insurers,
            'patients' => $patients,
            'paymentMethods' => PaymentMethod::options(),
            'currencies' => Currency::options(),
            'filters' => [
                'search' => $search,
                'method' => $method ?: 'all',
                'status' => $status ?: 'all',
                'currency' => $currency ?: 'all',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'tab' => in_array($tab, ['payments', 'pending', 'ars', 'services', 'insurers'], true) ? $tab : 'payments',
            ],
            'preselectedCharge' => $preselectedCharge,
            'canManageServices' => $user->isDoctor(),
            'canVoid' => $user->isDoctor(),
        ]);
    }

    public function store(StorePaymentRequest $request): RedirectResponse
    {
        Gate::authorize('create', Payment::class);

        $user = $request->user();
        $amountCents = (int) $request->input('amount_cents');
        $subtotalCents = $request->filled('subtotal_cents') ? (int) $request->input('subtotal_cents') : $amountCents;
        $discountCents = (int) $request->input('discount_cents', 0);
        $insuranceCents = (int) $request->input('insurance_coverage_cents', 0);
        $method = $request->string('method')->toString();

        $amountReceivedCents = $request->filled('amount_received_cents')
            ? (int) $request->input('amount_received_cents')
            : ($method === PaymentMethod::Cash->value ? $amountCents : null);

        $changeCents = ($method === PaymentMethod::Cash->value && $amountReceivedCents !== null)
            ? max(0, $amountReceivedCents - $amountCents)
            : 0;

        $arsClaimStatus = $request->filled('ars_claim_status')
            ? $request->string('ars_claim_status')->toString()
            : ($insuranceCents > 0 ? 'pending' : 'none');

        $attempts = 0;
        $payment = null;

        while ($attempts < 3) {
            $attempts++;
            try {
                $payment = DB::transaction(function () use (
                    $request,
                    $user,
                    $amountCents,
                    $subtotalCents,
                    $discountCents,
                    $insuranceCents,
                    $method,
                    $amountReceivedCents,
                    $changeCents,
                    $arsClaimStatus,
                ): Payment {
                    $appointmentId = $request->filled('appointment_id') ? (int) $request->input('appointment_id') : null;
                    $consultationId = $request->filled('consultation_id') ? (int) $request->input('consultation_id') : null;
                    $medicalServiceId = $request->filled('medical_service_id') ? (int) $request->input('medical_service_id') : null;
                    $insurerId = $request->filled('insurer_id') ? (int) $request->input('insurer_id') : null;
                    $insuranceProvider = $request->filled('insurance_provider')
                        ? $request->string('insurance_provider')->trim()->toString()
                        : ($insurerId !== null ? Insurer::query()->whereKey($insurerId)->value('name') : null);
                    $currency = $request->string('currency')->toString();

                    if ($appointmentId !== null) {
                        $appointment = Appointment::query()->find($appointmentId);
                        if ($appointment && $appointment->fee_cents === null && $subtotalCents > 0) {
                            $appointment->update([
                                'medical_service_id' => $medicalServiceId ?? $appointment->medical_service_id,
                                'fee_cents' => $subtotalCents,
                                'discount_cents' => $discountCents,
                                'insurance_coverage_cents' => $insuranceCents,
                                'insurer_id' => $insurerId ?? $appointment->insurer_id,
                                'currency' => $currency,
                            ]);
                        }
                    }

                    if ($consultationId !== null) {
                        $consultation = Consultation::query()->find($consultationId);
                        if ($consultation && $consultation->fee_cents === null && $subtotalCents > 0) {
                            $consultation->update([
                                'medical_service_id' => $medicalServiceId ?? $consultation->medical_service_id,
                                'fee_cents' => $subtotalCents,
                                'discount_cents' => $discountCents,
                                'insurance_coverage_cents' => $insuranceCents,
                                'insurer_id' => $insurerId ?? $consultation->insurer_id,
                                'currency' => $currency,
                            ]);
                        }
                    }

                    return Payment::query()->create([
                        'patient_id' => (int) $request->input('patient_id'),
                        'appointment_id' => $appointmentId,
                        'consultation_id' => $consultationId,
                        'medical_service_id' => $medicalServiceId,
                        'recorded_by' => $user->id,
                        'receipt_number' => Payment::generateReceiptNumber(),
                        'concept' => $request->string('concept')->trim()->toString(),
                        'subtotal_cents' => $subtotalCents,
                        'discount_cents' => $discountCents,
                        'insurance_coverage_cents' => $insuranceCents,
                        'amount_cents' => $amountCents,
                        'amount_received_cents' => $amountReceivedCents,
                        'change_cents' => $changeCents,
                        'currency' => $currency,
                        'method' => $method,
                        'reference' => $request->filled('reference') ? $request->string('reference')->trim()->toString() : null,
                        'insurer_id' => $insurerId,
                        'insurance_provider' => $insuranceProvider,
                        'authorization_number' => $request->filled('authorization_number')
                            ? $request->string('authorization_number')->trim()->toString()
                            : null,
                        'ncf_number' => $request->filled('ncf_number')
                            ? strtoupper($request->string('ncf_number')->trim()->toString())
                            : null,
                        'ars_claim_status' => $arsClaimStatus,
                        'notes' => $request->filled('notes') ? $request->string('notes')->trim()->toString() : null,
                        'status' => PaymentStatus::Paid->value,
                        'paid_at' => $request->filled('paid_at') ? Carbon::parse($request->string('paid_at')->toString()) : now(),
                    ]);
                });

                break;
            } catch (QueryException $e) {
                if ($attempts >= 3) {
                    throw $e;
                }
            }
        }

        return redirect()
            ->route('billing')
            ->with('success', "Cobro registrado ({$payment->receipt_number}).");
    }

    public function updateArsClaim(Request $request, Payment $payment): RedirectResponse
    {
        Gate::authorize('view', $payment);

        $validated = $request->validate([
            'ars_claim_status' => ['required', 'string', 'in:pending,submitted,paid,rejected'],
            'authorization_number' => ['nullable', 'string', 'max:100'],
        ]);

        $updates = [
            'ars_claim_status' => $validated['ars_claim_status'],
        ];

        if (array_key_exists('authorization_number', $validated)) {
            $updates['authorization_number'] = $validated['authorization_number']
                ? trim((string) $validated['authorization_number'])
                : null;
        }

        if ($validated['ars_claim_status'] === 'submitted' && $payment->ars_claimed_at === null) {
            $updates['ars_claimed_at'] = now();
        }

        if ($validated['ars_claim_status'] === 'paid') {
            $updates['ars_paid_at'] = now();
        }

        $payment->update($updates);

        return back()->with('success', "Reclamación ARS del recibo {$payment->receipt_number} actualizada.");
    }

    public function void(VoidPaymentRequest $request, Payment $payment): RedirectResponse
    {
        Gate::authorize('void', $payment);

        if ($payment->status === PaymentStatus::Void->value) {
            return back()->with('error', 'Este cobro ya se encuentra anulado.');
        }

        $payment->update([
            'status' => PaymentStatus::Void->value,
            'voided_at' => now(),
            'voided_by' => $request->user()->id,
            'void_reason' => $request->string('void_reason')->trim()->toString(),
        ]);

        return back()->with('success', "Cobro {$payment->receipt_number} anulado correctamente.");
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Payment::class);

        $query = $this->buildFilteredPaymentsQuery(
            trim((string) $request->query('search', '')),
            trim((string) $request->query('method', '')),
            trim((string) $request->query('status', '')),
            trim((string) $request->query('currency', '')),
            trim((string) $request->query('date_from', '')),
            trim((string) $request->query('date_to', '')),
        );

        $filename = 'cobros-consultahq-'.ClinicTime::todayString($request->user()).'.csv';

        return response()->streamDownload(function () use ($query, $request): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'Recibo',
                'Fecha',
                'Paciente',
                'Cédula',
                'Concepto',
                'Moneda',
                'Subtotal',
                'Descuento',
                'Cobertura ARS',
                'Monto Cobrado',
                'Método',
                'Referencia',
                'Aseguradora',
                'Autorización',
                'NCF',
                'Estado',
                'Registrado por',
            ]);

            $query->latest('paid_at')->latest('id')->chunk(200, function ($rows) use ($out, $request): void {
                foreach ($rows as $p) {
                    fputcsv($out, [
                        $p->receipt_number ?? sprintf('REC-%04d', $p->id),
                        $p->paid_at ? ClinicTime::toClinic($p->paid_at, $request->user())->format('Y-m-d H:i') : '',
                        $p->patient?->full_name ?? '—',
                        $p->patient?->document_id ?? '',
                        $p->concept ?? '',
                        $p->currency ?: 'DOP',
                        number_format(($p->subtotal_cents ?: $p->amount_cents) / 100, 2, '.', ''),
                        number_format($p->discount_cents / 100, 2, '.', ''),
                        number_format($p->insurance_coverage_cents / 100, 2, '.', ''),
                        number_format($p->amount_cents / 100, 2, '.', ''),
                        $p->methodLabel(),
                        $p->reference ?? '',
                        $p->insurance_provider ?? '',
                        $p->authorization_number ?? '',
                        $p->ncf_number ?? '',
                        $p->statusLabel(),
                        $p->recordedBy?->name ?? '—',
                    ]);
                }
            });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function cashCloseoutPdf(Request $request, PdfRendererInterface $pdfService): HttpResponse
    {
        Gate::authorize('viewAny', Payment::class);

        $user = $request->user();
        $date = trim((string) $request->query('date', ClinicTime::todayString($user)));

        try {
            $clinicDate = Carbon::parse($date, ClinicTime::timezone($user));
        } catch (\Throwable) {
            $clinicDate = ClinicTime::now($user);
        }

        $appTz = (string) config('app.timezone', 'UTC');
        $startUtc = $clinicDate->copy()->startOfDay()->setTimezone($appTz);
        $endUtc = $clinicDate->copy()->endOfDay()->setTimezone($appTz);

        $payments = Payment::query()
            ->with(['patient:id,first_name,last_name,document_id', 'recordedBy:id,name'])
            ->whereBetween('paid_at', [$startUtc, $endUtc])
            ->orderBy('paid_at')
            ->get();

        $paid = $payments->where('status', PaymentStatus::Paid->value);
        $voided = $payments->where('status', PaymentStatus::Void->value);

        $totalsByCurrency = $paid->groupBy(fn (Payment $p) => $p->currency ?: 'DOP')->map(function ($group, $curr) {
            $byMethod = [];
            foreach (PaymentMethod::cases() as $pm) {
                $sub = $group->where('method', $pm->value);
                if ($sub->isNotEmpty()) {
                    $byMethod[] = [
                        'label' => $pm->label(),
                        'count' => $sub->count(),
                        'total_cents' => (int) $sub->sum('amount_cents'),
                    ];
                }
            }

            return [
                'currency' => $curr,
                'count' => $group->count(),
                'total_cents' => (int) $group->sum('amount_cents'),
                'insurance_cents' => (int) $group->sum('insurance_coverage_cents'),
                'discount_cents' => (int) $group->sum('discount_cents'),
                'by_method' => $byMethod,
            ];
        })->values()->all();

        $doctor = $user->isDoctor()
            ? $user
            : User::query()->where('role', UserRole::Doctor->value)->where('is_active', true)->orderBy('id')->first();

        $pdfBytes = $pdfService->renderView('pdf.cash-closeout', [
            'clinicName' => $doctor?->clinic_name ?: config('app.name', 'ConsultaHQ'),
            'clinicAddress' => $doctor?->clinic_address,
            'clinicPhone' => $doctor?->clinic_phone,
            'clinicRnc' => $doctor?->clinic_rnc,
            'logoDataUri' => $doctor?->logoDataUri(),
            'dateLabel' => $clinicDate->format('d/m/Y'),
            'generatedAt' => ClinicTime::now($user)->format('d/m/Y H:i'),
            'generatedBy' => $user->name,
            'totalsByCurrency' => $totalsByCurrency,
            'payments' => $paid->values(),
            'voidedCount' => $voided->count(),
            'timezone' => ClinicTime::timezone($user),
        ]);

        $filename = 'cierre-caja-'.$clinicDate->format('Y-m-d').'.pdf';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$filename}\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function receipt(Payment $payment): View
    {
        Gate::authorize('view', $payment);

        return view('pdf.payment-receipt', $this->buildReceiptViewData($payment, printable: true));
    }

    public function receiptPdf(Payment $payment, PdfRendererInterface $pdfService): HttpResponse
    {
        Gate::authorize('view', $payment);

        $data = $this->buildReceiptViewData($payment, printable: false);
        $pdfBytes = $pdfService->renderView('pdf.payment-receipt', $data);
        $filename = ($payment->receipt_number ?: "recibo-{$payment->id}").'.pdf';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$filename}\"",
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public static function clinicDefaultCurrency(?User $user = null): string
    {
        if ($user?->isDoctor() && $user->default_currency) {
            return $user->default_currency;
        }

        $doctorCurrency = User::query()
            ->where('role', UserRole::Doctor->value)
            ->where('is_active', true)
            ->orderBy('id')
            ->value('default_currency');

        return is_string($doctorCurrency) && $doctorCurrency !== '' ? $doctorCurrency : Currency::DOP->value;
    }

    private function buildFilteredPaymentsQuery(
        string $search,
        string $method,
        string $status,
        string $currency,
        string $dateFrom,
        string $dateTo,
    ) {
        return Payment::query()
            ->with([
                'patient:id,first_name,last_name,document_id,insurance_provider',
                'recordedBy:id,name',
                'voidedBy:id,name',
                'medicalService:id,name',
                'appointment:id,scheduled_at,reason',
            ])
            ->when($search !== '', function ($q) use ($search) {
                $like = "%{$search}%";
                $q->where(function ($sub) use ($like) {
                    $sub->where('receipt_number', 'like', $like)
                        ->orWhere('concept', 'like', $like)
                        ->orWhere('reference', 'like', $like)
                        ->orWhere('authorization_number', 'like', $like)
                        ->orWhere('ncf_number', 'like', $like)
                        ->orWhereHas('patient', function ($p) use ($like) {
                            $p->where('first_name', 'like', $like)
                                ->orWhere('last_name', 'like', $like)
                                ->orWhere('document_id', 'like', $like);
                        });
                });
            })
            ->when($method !== '' && $method !== 'all', fn ($q) => $q->where('method', $method))
            ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($currency !== '' && $currency !== 'all', fn ($q) => $q->where('currency', $currency))
            ->when($dateFrom !== '', function ($q) use ($dateFrom) {
                try {
                    $q->where('paid_at', '>=', Carbon::parse($dateFrom)->startOfDay());
                } catch (\Throwable) {
                }
            })
            ->when($dateTo !== '', function ($q) use ($dateTo) {
                try {
                    $q->where('paid_at', '<=', Carbon::parse($dateTo)->endOfDay());
                } catch (\Throwable) {
                }
            });
    }

    /**
     * @return array<string, mixed>
     */
    private function buildReceiptViewData(Payment $payment, bool $printable): array
    {
        $payment->loadMissing(['patient', 'recordedBy', 'voidedBy', 'medicalService', 'appointment.doctor', 'consultation.doctor']);

        $doctor = $payment->appointment?->doctor
            ?? $payment->consultation?->doctor
            ?? User::query()->where('role', UserRole::Doctor->value)->where('is_active', true)->orderBy('id')->first();

        return [
            'payment' => $payment,
            'patient' => $payment->patient,
            'doctor' => $doctor,
            'clinicName' => $doctor?->clinic_name ?: config('app.name', 'ConsultaHQ'),
            'clinicAddress' => $doctor?->clinic_address,
            'clinicPhone' => $doctor?->clinic_phone,
            'clinicRnc' => $doctor?->clinic_rnc,
            'logoDataUri' => $doctor?->logoDataUri(),
            'specialty' => $doctor?->specialty,
            'licenseNumber' => $doctor?->license_number,
            'printable' => $printable,
            'pdfUrl' => route('billing.payments.receipt.pdf', $payment),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializePayment(Payment $p): array
    {
        return [
            'id' => $p->id,
            'receipt_number' => $p->receipt_number ?? sprintf('REC-%04d', $p->id),
            'patient_id' => $p->patient_id,
            'patient_name' => $p->patient?->full_name ?? '—',
            'patient_document' => $p->patient?->document_id,
            'appointment_id' => $p->appointment_id,
            'consultation_id' => $p->consultation_id,
            'service_name' => $p->medicalService?->name,
            'concept' => $p->concept ?? $p->medicalService?->name ?? $p->appointment?->reason ?? 'Consulta médica',
            'recorded_by' => $p->recordedBy?->name ?? '—',
            'subtotal_cents' => $p->subtotal_cents ?: $p->amount_cents,
            'discount_cents' => $p->discount_cents,
            'insurance_coverage_cents' => $p->insurance_coverage_cents,
            'amount_cents' => $p->amount_cents,
            'amount_received_cents' => $p->amount_received_cents,
            'change_cents' => $p->change_cents,
            'currency' => $p->currency ?: 'DOP',
            'method' => $p->method,
            'method_label' => $p->methodLabel(),
            'reference' => $p->reference,
            'insurance_provider' => $p->insurance_provider,
            'authorization_number' => $p->authorization_number,
            'ncf_number' => $p->ncf_number,
            'ars_claim_status' => $p->ars_claim_status,
            'ars_claim_status_label' => $p->arsClaimStatusLabel(),
            'notes' => $p->notes,
            'status' => $p->status,
            'status_label' => $p->statusLabel(),
            'paid_at' => $p->paid_at?->toIso8601String(),
            'voided_at' => $p->voided_at?->toIso8601String(),
            'voided_by_name' => $p->voidedBy?->name,
            'void_reason' => $p->void_reason,
            'receipt_url' => route('billing.payments.receipt', $p),
            'receipt_pdf_url' => route('billing.payments.receipt.pdf', $p),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function buildPendingCharges(string $defaultCurrency, bool $canViewClinical): array
    {
        $since = now()->subDays(90)->startOfDay();

        $appointments = Appointment::query()
            ->with([
                'patient:id,first_name,last_name,document_id,insurer_id,insurance_provider',
                'doctor:id,name',
                'medicalService:id,name',
                'payments:id,appointment_id,amount_cents,status,currency',
            ])
            ->where('scheduled_at', '>=', $since)
            ->whereNotIn('status', [AppointmentStatus::Cancelled->value, AppointmentStatus::NoShow->value])
            ->where(function ($q) {
                $q->whereNotNull('fee_cents')
                    ->orWhereIn('status', [
                        AppointmentStatus::WaitingRoom->value,
                        AppointmentStatus::InConsultation->value,
                        AppointmentStatus::Completed->value,
                    ]);
            })
            ->orderByDesc('scheduled_at')
            ->limit(100)
            ->get();

        $charges = [];

        foreach ($appointments as $appt) {
            $status = $appt->paymentStatus();
            if ($status === 'paid') {
                continue;
            }

            $charges[] = [
                'key' => "appointment-{$appt->id}",
                'source' => 'appointment',
                'appointment_id' => $appt->id,
                'consultation_id' => null,
                'patient_id' => $appt->patient_id,
                'patient_name' => $appt->patient?->full_name ?? '—',
                'patient_document' => $appt->patient?->document_id,
                'insurer_id' => $appt->insurer_id ?? $appt->patient?->insurer_id,
                'patient_insurance' => $appt->patient?->insurance_provider,
                'doctor_name' => $appt->doctor?->name ?? '—',
                'medical_service_id' => $appt->medical_service_id,
                'service_name' => $appt->medicalService?->name,
                'concept' => $appt->medicalService?->name ?? $appt->reason ?? 'Consulta médica',
                'scheduled_at' => $appt->scheduled_at?->toIso8601String(),
                'days_overdue' => $appt->scheduled_at ? max(0, (int) $appt->scheduled_at->diffInDays(now(), false)) : 0,
                'appointment_status' => $appt->status->value,
                'appointment_status_label' => $appt->status->label(),
                'fee_cents' => $appt->fee_cents,
                'discount_cents' => $appt->discount_cents,
                'insurance_coverage_cents' => $appt->insurance_coverage_cents,
                'patient_due_cents' => $appt->patientDueCents(),
                'paid_cents' => $appt->paidCents(),
                'balance_cents' => $appt->balanceCents(),
                'currency' => $appt->currency ?: $defaultCurrency,
                'payment_status' => $status,
            ];
        }

        $standaloneConsultations = Consultation::query()
            ->with([
                'patient:id,first_name,last_name,document_id,insurer_id,insurance_provider',
                'doctor:id,name',
                'medicalService:id,name',
                'payments:id,consultation_id,amount_cents,status,currency',
            ])
            ->whereNull('appointment_id')
            ->whereNotNull('fee_cents')
            ->where('created_at', '>=', $since)
            ->latest('created_at')
            ->limit(50)
            ->get();

        foreach ($standaloneConsultations as $consult) {
            $status = $consult->paymentStatus();
            if ($status === 'paid') {
                continue;
            }

            $charges[] = [
                'key' => "consultation-{$consult->id}",
                'source' => 'consultation',
                'appointment_id' => null,
                'consultation_id' => $consult->id,
                'patient_id' => $consult->patient_id,
                'patient_name' => $consult->patient?->full_name ?? '—',
                'patient_document' => $consult->patient?->document_id,
                'insurer_id' => $consult->insurer_id ?? $consult->patient?->insurer_id,
                'patient_insurance' => $consult->patient?->insurance_provider,
                'doctor_name' => $consult->doctor?->name ?? '—',
                'medical_service_id' => $consult->medical_service_id,
                'service_name' => $consult->medicalService?->name,
                'concept' => $consult->medicalService?->name ?? ($canViewClinical ? $consult->chief_complaint : null) ?? 'Consulta médica',
                'scheduled_at' => $consult->created_at?->toIso8601String(),
                'days_overdue' => $consult->created_at ? max(0, (int) $consult->created_at->diffInDays(now(), false)) : 0,
                'appointment_status' => 'completed',
                'appointment_status_label' => 'Consulta directa',
                'fee_cents' => $consult->fee_cents,
                'discount_cents' => $consult->discount_cents,
                'insurance_coverage_cents' => $consult->insurance_coverage_cents,
                'patient_due_cents' => $consult->patientDueCents(),
                'paid_cents' => $consult->paidCents(),
                'balance_cents' => $consult->balanceCents(),
                'currency' => $consult->currency ?: $defaultCurrency,
                'payment_status' => $status,
            ];
        }

        return $charges;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function resolvePreselectedCharge(Request $request, string $defaultCurrency, bool $canViewClinical): ?array
    {
        if ($request->filled('appointment_id')) {
            $appt = Appointment::query()
                ->with(['patient:id,first_name,last_name,document_id,insurer_id,insurance_provider', 'doctor:id,name', 'medicalService:id,name', 'payments'])
                ->find((int) $request->query('appointment_id'));

            if ($appt) {
                return [
                    'key' => "appointment-{$appt->id}",
                    'source' => 'appointment',
                    'appointment_id' => $appt->id,
                    'consultation_id' => null,
                    'patient_id' => $appt->patient_id,
                    'patient_name' => $appt->patient?->full_name ?? '—',
                    'patient_document' => $appt->patient?->document_id,
                    'insurer_id' => $appt->insurer_id ?? $appt->patient?->insurer_id,
                    'patient_insurance' => $appt->patient?->insurance_provider,
                    'doctor_name' => $appt->doctor?->name ?? '—',
                    'medical_service_id' => $appt->medical_service_id,
                    'service_name' => $appt->medicalService?->name,
                    'concept' => $appt->medicalService?->name ?? $appt->reason ?? 'Consulta médica',
                    'scheduled_at' => $appt->scheduled_at?->toIso8601String(),
                    'appointment_status' => $appt->status->value,
                    'appointment_status_label' => $appt->status->label(),
                    'fee_cents' => $appt->fee_cents,
                    'discount_cents' => $appt->discount_cents,
                    'insurance_coverage_cents' => $appt->insurance_coverage_cents,
                    'patient_due_cents' => $appt->patientDueCents(),
                    'paid_cents' => $appt->paidCents(),
                    'balance_cents' => $appt->balanceCents(),
                    'currency' => $appt->currency ?: $defaultCurrency,
                    'payment_status' => $appt->paymentStatus(),
                ];
            }
        }

        if ($request->filled('consultation_id') && $canViewClinical) {
            $consult = Consultation::query()
                ->with(['patient:id,first_name,last_name,document_id,insurer_id,insurance_provider', 'doctor:id,name', 'medicalService:id,name', 'payments'])
                ->find((int) $request->query('consultation_id'));

            if ($consult && Gate::allows('view', $consult)) {
                return [
                    'key' => "consultation-{$consult->id}",
                    'source' => 'consultation',
                    'appointment_id' => $consult->appointment_id,
                    'consultation_id' => $consult->id,
                    'patient_id' => $consult->patient_id,
                    'patient_name' => $consult->patient?->full_name ?? '—',
                    'patient_document' => $consult->patient?->document_id,
                    'insurer_id' => $consult->insurer_id ?? $consult->patient?->insurer_id,
                    'patient_insurance' => $consult->patient?->insurance_provider,
                    'doctor_name' => $consult->doctor?->name ?? '—',
                    'medical_service_id' => $consult->medical_service_id,
                    'service_name' => $consult->medicalService?->name,
                    'concept' => $consult->medicalService?->name ?? $consult->chief_complaint ?? 'Consulta médica',
                    'scheduled_at' => $consult->created_at?->toIso8601String(),
                    'appointment_status' => 'completed',
                    'appointment_status_label' => 'Consulta médica',
                    'fee_cents' => $consult->fee_cents,
                    'discount_cents' => $consult->discount_cents,
                    'insurance_coverage_cents' => $consult->insurance_coverage_cents,
                    'patient_due_cents' => $consult->patientDueCents(),
                    'paid_cents' => $consult->paidCents(),
                    'balance_cents' => $consult->balanceCents(),
                    'currency' => $consult->currency ?: $defaultCurrency,
                    'payment_status' => $consult->paymentStatus(),
                ];
            }
        }

        return null;
    }
}
