import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  GitBranch,
  Plus,
  Trash2,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import {
  getParallelRunData,
  saveParallelRunData,
  type ParallelReconciliationEntry,
  type ParallelRunData,
} from '../../lib/hardwareConfig.ts';
import { formatPKR } from '../../utils/formatters.ts';
import type { NavKey } from '../../types/erp.ts';

function toKarachiIsoYmd(input: string | Date, timeZone = 'Asia/Karachi'): string {
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

interface ParallelRunViewProps {
  onNavigate?: (nav: NavKey) => void;
}

export const ParallelRunView: React.FC<ParallelRunViewProps> = ({ onNavigate }) => {
  const {
    sales,
    products,
    customers,
    suppliers,
    counterOperators,
    settings,
    currentUser,
    offlineHint,
    notifyToast,
  } = useErp();

  const [data, setData] = useState<ParallelRunData>(() => getParallelRunData());
  const todayKey = useMemo(() => toKarachiIsoYmd(new Date(), settings.timezone), [settings.timezone]);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [legacySalesInput, setLegacySalesInput] = useState<string>('');
  const [legacyCashInput, setLegacyCashInput] = useState<string>('');
  const [notesInput, setNotesInput] = useState<string>('');

  const persist = (next: ParallelRunData) => {
    setData(next);
    saveParallelRunData(next);
  };

  // Live metrics from this app for selectedDate
  const liveDayTotals = useMemo(() => {
    let appSales = 0;
    let bills = 0;
    let appCash = 0;
    for (const s of sales) {
      if (s.status !== 'completed') continue;
      if (toKarachiIsoYmd(s.occurredAt, settings.timezone) !== selectedDate) continue;
      appSales += s.grandTotal || 0;
      bills += 1;
      if (s.paymentBreakdown?.cash) {
        appCash += s.paymentBreakdown.cash;
      } else if (s.paymentMethod === 'cash') {
        appCash += s.amountPaid || 0;
      }
    }
    return {
      appSales: Math.round(appSales * 100) / 100,
      appCash: Math.round(appCash * 100) / 100,
      bills,
    };
  }, [sales, selectedDate, settings.timezone]);

  const cutoverItems = useMemo(() => {
    const matchedDays = data.reconciliations.filter((r) => r.status === 'matched').length;
    return [
      {
        id: 'catalog',
        title: 'Product catalog & prices entered',
        detail: `${products.length} product(s) currently loaded in inventory.`,
        autoDone: products.length > 0,
        nav: 'products' as NavKey,
        cta: 'Products',
      },
      {
        id: 'khata',
        title: 'Opening customer Khata balances matched',
        detail: `${customers.length} customer record(s) verified against manual ledger.`,
        autoDone: customers.length > 0 && Boolean(data.checklist.khata),
        nav: 'party' as NavKey,
        cta: 'Customers',
      },
      {
        id: 'suppliers',
        title: 'Supplier opening balances verified',
        detail: `${suppliers.length} supplier account(s) ready.`,
        autoDone: suppliers.length > 0 && Boolean(data.checklist.suppliers),
        nav: 'suppliers' as NavKey,
        cta: 'Suppliers',
      },
      {
        id: 'hardware',
        title: 'Receipt printer & barcode scanner test passed',
        detail: 'Confirm 58mm / 80mm / A4 alignment in Printer & hardware.',
        autoDone: Boolean(data.checklist.hardware),
        nav: 'printer_hardware' as NavKey,
        cta: 'Printer setup',
      },
      {
        id: 'offline_pin',
        title: 'Offline mode & staff counter PINs tested',
        detail: `${counterOperators.length} counter operator(s) configured.`,
        autoDone: Boolean(offlineHint) || counterOperators.length > 0 || Boolean(data.checklist.offline_pin),
        nav: 'hr' as NavKey,
        cta: 'Staff & PINs',
      },
      {
        id: 'three_days',
        title: 'Zero-variance daily matching recorded',
        detail: `${matchedDays} zero-variance day(s) reconciled so far.`,
        autoDone: matchedDays >= 1,
        nav: undefined,
        cta: '',
      },
    ];
  }, [products.length, customers.length, suppliers.length, counterOperators.length, offlineHint, data.checklist, data.reconciliations]);

  const completedCount = cutoverItems.filter((item) => item.autoDone || data.checklist[item.id]).length;

  const handleToggleChecklist = (id: string) => {
    const next = {
      ...data,
      checklist: { ...data.checklist, [id]: !data.checklist[id] },
    };
    persist(next);
  };

  const handleSaveReconciliation = (e: React.FormEvent) => {
    e.preventDefault();
    const legacySales = Number(legacySalesInput || 0);
    const legacyCash = Number(legacyCashInput || 0);
    if (!Number.isFinite(legacySales) || legacySales < 0) {
      notifyToast('warning', 'Invalid Amount', 'Enter a valid previous system / register sales total.');
      return;
    }

    const variance = Math.round((liveDayTotals.appSales - legacySales) * 100) / 100;
    const entry: ParallelReconciliationEntry = {
      id: `pr_${Date.now()}`,
      date: selectedDate,
      legacySalesTotal: legacySales,
      appSalesTotal: liveDayTotals.appSales,
      legacyCashTotal: Number.isFinite(legacyCash) ? legacyCash : 0,
      appCashTotal: liveDayTotals.appCash,
      variance,
      status: Math.abs(variance) < 1 ? 'matched' : 'variance',
      notes: notesInput.trim(),
      signedOffBy: currentUser?.name || 'Owner',
      createdAt: new Date().toISOString(),
    };

    const filtered = data.reconciliations.filter((r) => r.date !== selectedDate);
    persist({
      ...data,
      reconciliations: [entry, ...filtered].sort((a, b) => b.date.localeCompare(a.date)),
    });
    setLegacySalesInput('');
    setLegacyCashInput('');
    setNotesInput('');
    notifyToast(
      entry.status === 'matched' ? 'success' : 'warning',
      entry.status === 'matched' ? 'Daily Totals Matched' : 'Variance Recorded',
      `${selectedDate}: Variance is ${formatPKR(variance, settings.currency)}`
    );
  };

  const handleDeleteEntry = (id: string) => {
    persist({
      ...data,
      reconciliations: data.reconciliations.filter((r) => r.id !== id),
    });
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Legacy Sales', 'App Sales', 'Variance', 'Legacy Cash', 'App Cash', 'Status', 'Signed Off By', 'Notes'];
    const rows = data.reconciliations.map((r) => [
      r.date,
      r.legacySalesTotal,
      r.appSalesTotal,
      r.variance,
      r.legacyCashTotal,
      r.appCashTotal,
      r.status,
      r.signedOffBy,
      `"${(r.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kahf_Parallel_Run_${todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('success', 'CSV Exported', 'Parallel run reconciliation sheet downloaded.');
  };

  const previewVariance =
    legacySalesInput.trim() === ''
      ? null
      : Math.round((liveDayTotals.appSales - Number(legacySalesInput || 0)) * 100) / 100;

  return (
    <div className="space-y-6">
      {/* Header & Mode Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#0C3B2E] text-[#E5B84B] flex items-center justify-center shrink-0">
              <GitBranch className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Parallel Run &amp; Register Reconciliation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare daily sales &amp; cash totals side-by-side with your manual khata or previous billing software before retiring old registers.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <input
            value={data.legacySystemName}
            onChange={(e) => persist({ ...data, legacySystemName: e.target.value })}
            placeholder="Previous system / register name"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-medium min-w-[200px]"
          />
          <button
            type="button"
            onClick={() => persist({ ...data, enabled: !data.enabled })}
            className={`px-3.5 py-2 rounded-lg font-bold border cursor-pointer transition ${
              data.enabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            {data.enabled ? 'Parallel Run Active' : 'Cutover Complete'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Side-by-Side Reconciliation Form */}
        <form
          onSubmit={handleSaveReconciliation}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="font-display text-sm font-bold">Record Daily Comparison</h3>
            <span className="text-[11px] font-mono text-slate-500">{liveDayTotals.bills} bill(s)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Reconciliation Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
            </div>

            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-3">
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">This App Sales</p>
              <p className="mt-1 font-mono font-bold text-sm text-emerald-900 dark:text-white">
                {formatPKR(liveDayTotals.appSales, settings.currency)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-[#090E14] border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[11px] text-slate-500 font-medium">This App Cash Paid</p>
              <p className="mt-1 font-mono font-bold text-sm">
                {formatPKR(liveDayTotals.appCash, settings.currency)}
              </p>
            </div>

            <div>
              <label className="block font-medium mb-1">Old Register Sales ({settings.currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={legacySalesInput}
                onChange={(e) => setLegacySalesInput(e.target.value)}
                placeholder="e.g. 45000"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Old Register Cash (Optional)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={legacyCashInput}
                onChange={(e) => setLegacyCashInput(e.target.value)}
                placeholder="e.g. 32000"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
            </div>

            {previewVariance !== null && (
              <div
                className={`sm:col-span-2 rounded-lg p-3 border flex items-center justify-between ${
                  Math.abs(previewVariance) < 1
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                }`}
              >
                <span className="font-semibold">Calculated Difference (App - Old):</span>
                <span className="font-mono font-bold">
                  {previewVariance > 0 ? '+' : ''}
                  {formatPKR(previewVariance, settings.currency)}
                </span>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Audit Notes (Optional)</label>
              <textarea
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="e.g. Manual bill #104 missed in old register or discount rounding..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0C3B2E] hover:bg-[#125240] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5B84B]" />
            Save Daily Reconciliation
          </button>
        </form>

        {/* Cutover Readiness Checklist */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#C6A24B]" />
              <h3 className="font-display text-sm font-bold">Go-Live Cutover Readiness</h3>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
              {completedCount} / {cutoverItems.length} Ready
            </span>
          </div>

          <div className="space-y-2.5">
            {cutoverItems.map((item) => {
              const checked = item.autoDone || Boolean(data.checklist[item.id]);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090E14] p-3"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-[220px]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleChecklist(item.id)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <div>
                      <p className={`text-xs font-bold ${checked ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-100'}`}>
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                    </div>
                  </label>

                  {item.nav && onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(item.nav!)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-[#0C3B2E] dark:hover:border-[#E5B84B] cursor-pointer"
                    >
                      <span>{item.cta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Saved Reconciliation History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold">
            Daily Audit History ({data.legacySystemName})
          </h3>
          {data.reconciliations.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Audit CSV
            </button>
          )}
        </div>

        {data.reconciliations.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            No daily parallel comparisons saved yet. Enter today&apos;s old register total above to log your first verification.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2 text-start">Date</th>
                  <th className="py-2 text-end">Old Register</th>
                  <th className="py-2 text-end">App Total</th>
                  <th className="py-2 text-end">Variance</th>
                  <th className="py-2 text-center">Status</th>
                  <th className="py-2 text-start ps-3">Notes / Signed By</th>
                  <th className="py-2 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.reconciliations.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 font-mono font-semibold">{rec.date}</td>
                    <td className="py-2.5 text-end font-mono tabular-nums">
                      {formatPKR(rec.legacySalesTotal, settings.currency)}
                    </td>
                    <td className="py-2.5 text-end font-mono font-bold tabular-nums">
                      {formatPKR(rec.appSalesTotal, settings.currency)}
                    </td>
                    <td
                      className={`py-2.5 text-end font-mono font-bold tabular-nums ${
                        rec.status === 'matched' ? 'text-emerald-600' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rec.variance > 0 ? '+' : ''}
                      {formatPKR(rec.variance, settings.currency)}
                    </td>
                    <td className="py-2.5 text-center">
                      {rec.status === 'matched' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Matched
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-3 h-3" />
                          Variance
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 ps-3 text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{rec.signedOffBy}</span>
                      {rec.notes ? ` — ${rec.notes}` : ''}
                    </td>
                    <td className="py-2.5 text-end">
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(rec.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Remove record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
