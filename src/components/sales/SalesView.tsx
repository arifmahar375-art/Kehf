import React, { useMemo, useState } from 'react';
import {
  Ban,
  Banknote,
  PlayCircle,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import type { Sale } from '../../types/erp.ts';
import { InvoiceModal } from '../invoice/InvoiceModal.tsx';

export const SalesView: React.FC<{ onResumeHeld: (sale: Sale) => void }> = ({ onResumeHeld }) => {
  const { sales, returns, settings, can, cancelSale, collectSaleBalance, processReturn, notifyToast } = useErp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'held' | 'partial' | 'cancelled'>('all');
  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [collectTarget, setCollectTarget] = useState<Sale | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMethod, setCollectMethod] = useState<'cash' | 'bank_transfer' | 'card'>('cash');

  const [returnTarget, setReturnTarget] = useState<Sale | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...sales]
      .filter((s) => {
        if (statusFilter === 'completed' && s.status !== 'completed') return false;
        if (statusFilter === 'held' && s.status !== 'held') return false;
        if (statusFilter === 'partial' && !(s.status === 'completed' && s.remainingBalance > 0)) return false;
        if (statusFilter === 'cancelled' && s.status !== 'cancelled') return false;
        if (!q) return true;
        return (
          s.invoiceNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          s.cashierName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [sales, search, statusFilter]);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    const amt = Number(collectAmt) || 0;
    if (amt <= 0) return;
    await collectSaleBalance(collectTarget, amt, collectMethod);
    setCollectTarget(null);
    setCollectAmt('');
    notifyToast('success', 'Payment Collected', `Recorded ${formatPKR(amt, settings.currency)} against ${collectTarget.invoiceNumber}.`);
  };

  const handleFullReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    await processReturn({
      kind: 'sale_return',
      referenceId: returnTarget.id,
      referenceNumber: returnTarget.invoiceNumber,
      partyName: returnTarget.customerName,
      items: returnTarget.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        quantity: i.quantity,
        amount: i.lineTotal,
      })),
      refundAmount: returnTarget.amountPaid,
      reason: returnReason.trim() || 'Customer return',
    });
    setReturnTarget(null);
    setReturnReason('');
    notifyToast('info', 'Return Processed', `Stock restored for ${returnTarget.invoiceNumber}.`);
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#131C28] p-1 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Invoices' },
              { id: 'completed', label: 'Completed' },
              { id: 'partial', label: 'Credit / Partial' },
              { id: 'held', label: 'Held Orders' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                statusFilter === f.id
                  ? 'bg-white dark:bg-[#0C3B2E] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, customer, cashier..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C28] pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Sales Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Invoice #</th>
                <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Salesperson</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Paid</th>
                <th className="px-4 py-3 font-medium text-right">Due</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    No invoices found matching your criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {s.invoiceNumber}
                      {s.offlineCreated && (
                        <span className="block text-[10px] font-normal text-amber-600 dark:text-amber-400">
                          Created Offline
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {formatDateTimeKarachi(s.occurredAt, settings.timezone)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{s.customerName}</td>
                    <td className="px-4 py-3 text-slate-500">{s.cashierName}</td>
                    <td className="px-4 py-3 capitalize">
                      <span
                        className={`font-medium ${
                          s.status === 'cancelled'
                            ? 'text-red-500'
                            : s.status === 'held'
                            ? 'text-amber-500'
                            : s.remainingBalance > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {s.status === 'completed' ? s.paymentStatus : s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatPKR(s.grandTotal, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatPKR(s.amountPaid, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {formatPKR(s.remainingBalance, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Print / View Invoice"
                          onClick={() => setPreviewSale(s)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {s.status === 'held' && (
                          <button
                            type="button"
                            title="Resume in POS"
                            onClick={() => onResumeHeld(s)}
                            className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {s.status === 'completed' && s.remainingBalance > 0 && (
                          <button
                            type="button"
                            title="Collect Balance"
                            onClick={() => {
                              setCollectTarget(s);
                              setCollectAmt(String(s.remainingBalance));
                            }}
                            className="rounded p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {s.status === 'completed' && (
                          <button
                            type="button"
                            title="Process Return / Refund"
                            onClick={() => setReturnTarget(s)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {can('sales', 'edit') && s.status !== 'cancelled' && (
                          <button
                            type="button"
                            title="Cancel Invoice"
                            onClick={() => void cancelSale(s)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Returns History */}
      {returns.filter((r) => r.kind === 'sale_return').length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
          <h3 className="font-display text-sm font-bold mb-3">Sales Returns &amp; Refunds</h3>
          <div className="space-y-2 text-xs">
            {returns
              .filter((r) => r.kind === 'sale_return')
              .map((r) => (
                <div key={r.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0">
                  <div>
                    <span className="font-mono font-semibold">{r.referenceNumber}</span> &middot; {r.partyName} &middot;{' '}
                    <span className="text-slate-500">{r.reason}</span>
                  </div>
                  <span className="font-mono font-bold text-red-500">
                    -{formatPKR(r.refundAmount, settings.currency)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {previewSale && (
        <InvoiceModal sale={previewSale} settings={settings} onClose={() => setPreviewSale(null)} />
      )}

      {/* Collect Payment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleCollect(e)}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Collect Payment &mdash; {collectTarget.invoiceNumber}</h3>
              <button type="button" onClick={() => setCollectTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Amount Received (PKR)</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={collectTarget.remainingBalance}
                  value={collectAmt}
                  onChange={(e) => setCollectAmt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Payment Method</label>
                <select
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value as 'cash' | 'bank_transfer' | 'card')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="cash">Cash in Hand</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card / Merchant</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCollectTarget(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Record Collection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Return Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleFullReturn(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Return &amp; Refund &mdash; {returnTarget.invoiceNumber}</h3>
              <button type="button" onClick={() => setReturnTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Restores {returnTarget.items.reduce((a, i) => a + i.quantity, 0)} unit(s) to inventory and refunds{' '}
              <strong className="font-mono">{formatPKR(returnTarget.amountPaid, settings.currency)}</strong>.
            </p>
            <input
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="Reason for return..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReturnTarget(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Confirm Return
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
