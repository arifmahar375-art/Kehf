import React, { useMemo, useState } from 'react';
import { Banknote, BookOpen, MessageCircle, Plus, Search, Trash2, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import type { Customer } from '../../types/erp.ts';

export const CustomersView: React.FC = () => {
  const {
    customers,
    sales,
    payments,
    bankAccounts,
    settings,
    can,
    upsertCustomer,
    deleteCustomer,
    recordPartyPayment,
    notifyToast,
  } = useErp();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<Customer | null>(null);
  const [payTarget, setPayTarget] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'bank_transfer' | 'card'>('cash');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const ledgerEntries = useMemo(() => {
    if (!ledgerTarget) return [];
    const custSales = sales
      .filter((s) => s.customerId === ledgerTarget.id && s.status === 'completed')
      .map((s) => ({
        date: s.occurredAt,
        ref: s.invoiceNumber,
        desc: `Sales Invoice (${s.items.length} items)`,
        debit: s.grandTotal,
        credit: s.amountPaid,
      }));
    const custPays = payments
      .filter((p) => p.partyType === 'customer' && p.partyId === ledgerTarget.id)
      .map((p) => ({
        date: p.occurredAt,
        ref: p.id.slice(0, 10),
        desc: `Payment Received (${p.paymentMethod})`,
        debit: 0,
        credit: p.amount,
      }));
    return [...custSales, ...custPays].sort((a, b) => a.date.localeCompare(b.date));
  }, [ledgerTarget, sales, payments]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    await upsertCustomer({
      id: editing.id,
      name: editing.name.trim(),
      phone: editing.phone?.trim() || 'N/A',
      email: editing.email?.trim() || undefined,
      address: editing.address?.trim() || undefined,
      creditLimit: Number(editing.creditLimit) || 50000,
      notes: editing.notes?.trim() || undefined,
    });
    setEditing(null);
    notifyToast('success', 'Customer Saved', `${editing.name} updated.`);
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
      partyType: 'customer',
      partyId: payTarget.id,
      partyName: payTarget.name,
      amount: amt,
      paymentMethod: payMethod,
      accountId: accId,
    });
    setPayTarget(null);
    setPayAmount('');
    notifyToast('success', 'Collection Recorded', `Received ${formatPKR(amt, settings.currency)} from ${payTarget.name}.`);
  };

  const openWhatsApp = (cust: Customer) => {
    const cleanPhone = cust.phone.replace(/[^0-9]/g, '');
    const msg = `Assalam-o-Alaikum ${cust.name}, this is ${settings.businessName} (${settings.location}). Your current account balance is ${formatPKR(cust.outstandingBalance, settings.currency)}. Thank you for your business.`;
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, phone, address..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C28] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        {can('customers', 'create') && (
          <button
            type="button"
            onClick={() => setEditing({ name: '', phone: '', creditLimit: 50000 })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Customer
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone &amp; Address</th>
                <th className="px-4 py-3 font-medium text-right">Credit Limit</th>
                <th className="px-4 py-3 font-medium text-right">Total Spent</th>
                <th className="px-4 py-3 font-medium text-right">Outstanding</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No customers registered yet.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <p className="font-mono">{c.phone}</p>
                      <p className="text-[11px] text-slate-400">{c.address || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPKR(c.creditLimit, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPKR(c.totalSpent, settings.currency)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                        c.outstandingBalance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatPKR(c.outstandingBalance, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Customer Ledger & Statement"
                          onClick={() => setLedgerTarget(c)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Collect Payment"
                          onClick={() => {
                            setPayTarget(c);
                            setPayAmount(String(c.outstandingBalance || ''));
                          }}
                          className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="WhatsApp Contact"
                          onClick={() => openWhatsApp(c)}
                          className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </button>
                        {can('customers', 'delete') && (
                          <button
                            type="button"
                            title="Delete Customer"
                            onClick={() => void deleteCustomer(c.id)}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* Add / Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">{editing.id ? 'Edit Customer' : 'Register Customer'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Name *</label>
                <input
                  required
                  value={editing.name ?? ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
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
                <label className="block font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={editing.email ?? ''}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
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
              <div>
                <label className="block font-medium mb-1">Credit Limit (PKR)</label>
                <input
                  type="number"
                  min="0"
                  value={editing.creditLimit ?? 50000}
                  onChange={(e) => setEditing({ ...editing, creditLimit: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handlePayment(e)}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Collect Payment &mdash; {payTarget.name}</h3>
              <button type="button" onClick={() => setPayTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Outstanding Balance: <strong className="font-mono">{formatPKR(payTarget.outstandingBalance, settings.currency)}</strong>
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Amount (PKR)</label>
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
                <label className="block font-medium mb-1">Deposit To ({bankAccounts.length} accounts)</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as 'cash' | 'bank_transfer' | 'card')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="cash">Cash in Hand</option>
                  <option value="bank_transfer">Meezan Bank Transfer</option>
                  <option value="card">Card / JazzCash Merchant</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Record Collection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Ledger & Statement Modal */}
      {ledgerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold">Customer Statement &mdash; {ledgerTarget.name}</h3>
                <p className="text-xs text-slate-500">
                  {ledgerTarget.phone} &middot; Balance Due: {formatPKR(ledgerTarget.outstandingBalance, settings.currency)}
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
                    <th className="py-2 text-right">Billed (Dr)</th>
                    <th className="py-2 text-right">Paid (Cr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        No ledger transactions yet.
                      </td>
                    </tr>
                  ) : (
                    ledgerEntries.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-mono text-slate-500">{formatDateTimeKarachi(row.date)}</td>
                        <td className="py-2 font-mono font-semibold">{row.ref}</td>
                        <td className="py-2">{row.desc}</td>
                        <td className="py-2 text-right font-mono">{row.debit > 0 ? formatPKR(row.debit) : '—'}</td>
                        <td className="py-2 text-right font-mono text-emerald-600">{row.credit > 0 ? formatPKR(row.credit) : '—'}</td>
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
