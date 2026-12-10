import React, { useMemo, useState } from 'react';
import { Banknote, BookOpen, Plus, Search, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import type { Supplier } from '../../types/erp.ts';

export const SuppliersView: React.FC = () => {
  const {
    suppliers,
    purchases,
    payments,
    settings,
    can,
    upsertSupplier,
    recordPartyPayment,
    notifyToast,
  } = useErp();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Supplier> | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<Supplier | null>(null);
  const [payTarget, setPayTarget] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'bank_transfer' | 'card'>('cash');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.company || '').toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const ledgerEntries = useMemo(() => {
    if (!ledgerTarget) return [];
    const supBills = purchases
      .filter((p) => p.supplierId === ledgerTarget.id && p.status !== 'cancelled')
      .map((p) => ({
        date: p.occurredAt,
        ref: p.poNumber,
        desc: `Purchase (${p.items.length} items)`,
        credit: p.grandTotal,
        debit: p.amountPaid,
      }));
    const supPays = payments
      .filter((p) => p.partyType === 'supplier' && p.partyId === ledgerTarget.id)
      .map((p) => ({
        date: p.occurredAt,
        ref: p.id.slice(0, 10),
        desc: `Supplier Payment (${p.paymentMethod})`,
        credit: 0,
        debit: p.amount,
      }));
    return [...supBills, ...supPays].sort((a, b) => a.date.localeCompare(b.date));
  }, [ledgerTarget, purchases, payments]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    await upsertSupplier({
      id: editing.id,
      name: editing.name.trim(),
      company: editing.company?.trim() || undefined,
      phone: editing.phone?.trim() || 'N/A',
      email: editing.email?.trim() || undefined,
      address: editing.address?.trim() || undefined,
    });
    setEditing(null);
    notifyToast('success', 'Supplier Saved', `${editing.name} saved.`);
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) return;
    const accId =
      payMethod === 'bank_transfer'
        ? 'acc_meezan_jampur'
        : payMethod === 'card'
        ? 'acc_jazzcash_biz'
        : 'acc_cash_hand';
    await recordPartyPayment({
      partyType: 'supplier',
      partyId: payTarget.id,
      partyName: payTarget.name,
      amount: amt,
      paymentMethod: payMethod,
      accountId: accId,
    });
    setPayTarget(null);
    setPayAmount('');
    notifyToast('success', 'Supplier Paid', `Paid ${formatPKR(amt, settings.currency)} to ${payTarget.name}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers by name, company, phone..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C28] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        {can('suppliers', 'create') && (
          <button
            type="button"
            onClick={() => setEditing({ name: '', phone: '', company: '' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Supplier
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Supplier &amp; Company</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium text-right">Total Purchased</th>
                <th className="px-4 py-3 font-medium text-right">Payable Balance</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No suppliers added yet.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                      <p className="text-[11px] text-slate-400">{s.company || 'Independent Vendor'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono">{s.phone}</p>
                      <p className="text-[11px] text-slate-400">{s.address || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPKR(s.totalPurchased, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatPKR(s.outstandingBalance, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Supplier Ledger"
                          onClick={() => setLedgerTarget(s)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Pay Supplier"
                          onClick={() => {
                            setPayTarget(s);
                            setPayAmount(String(s.outstandingBalance || ''));
                          }}
                          className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">{editing.id ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Contact Name *</label>
                <input
                  required
                  value={editing.name ?? ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Company / Mill Name</label>
                <input
                  value={editing.company ?? ''}
                  onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Phone *</label>
                <input
                  required
                  value={editing.phone ?? ''}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Address</label>
                <input
                  value={editing.address ?? ''}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Supplier
              </button>
            </div>
          </form>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handlePayment(e)}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Pay Supplier &mdash; {payTarget.name}</h3>
              <button type="button" onClick={() => setPayTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Amount Paid (PKR)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Pay From</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as 'cash' | 'bank_transfer' | 'card')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="cash">Cash in Hand</option>
                  <option value="bank_transfer">Meezan Bank Transfer</option>
                  <option value="card">JazzCash / Card</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {ledgerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold">Supplier Statement &mdash; {ledgerTarget.name}</h3>
                <p className="text-xs text-slate-500">
                  Payable Balance: {formatPKR(ledgerTarget.outstandingBalance, settings.currency)}
                </p>
              </div>
              <button type="button" onClick={() => setLedgerTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2">Date</th>
                    <th className="py-2">Ref</th>
                    <th className="py-2">Description</th>
                    <th className="py-2 text-right">Purchased (Cr)</th>
                    <th className="py-2 text-right">Paid (Dr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">No supplier transactions yet.</td>
                    </tr>
                  ) : (
                    ledgerEntries.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-mono text-slate-500">{formatDateTimeKarachi(row.date)}</td>
                        <td className="py-2 font-mono font-semibold">{row.ref}</td>
                        <td className="py-2">{row.desc}</td>
                        <td className="py-2 text-right font-mono">{row.credit > 0 ? formatPKR(row.credit) : '—'}</td>
                        <td className="py-2 text-right font-mono text-emerald-600">{row.debit > 0 ? formatPKR(row.debit) : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
