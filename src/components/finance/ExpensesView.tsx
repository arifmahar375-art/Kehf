import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import {
  formatDateTimeKarachi,
  formatPKR,
  isSameKarachiDay,
  isSameKarachiMonth,
  isSameKarachiYear,
} from '../../utils/formatters.ts';

export const ExpensesView: React.FC = () => {
  const {
    expenses,
    expenseCategories,
    bankAccounts,
    settings,
    can,
    createExpense,
    addExpenseCategory,
    notifyToast,
  } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [catId, setCatId] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'bank_transfer' | 'card'>('cash');
  const [accountId, setAccountId] = useState('acc_cash_hand');
  const [receiptRef, setReceiptRef] = useState('');
  const [newCat, setNewCat] = useState('');

  const summary = useMemo(() => {
    const daily = expenses.filter((e) => isSameKarachiDay(e.occurredAt)).reduce((a, e) => a + e.amount, 0);
    const monthly = expenses.filter((e) => isSameKarachiMonth(e.occurredAt)).reduce((a, e) => a + e.amount, 0);
    const yearly = expenses.filter((e) => isSameKarachiYear(e.occurredAt)).reduce((a, e) => a + e.amount, 0);
    return { daily, monthly, yearly };
  }, [expenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount) || 0;
    if (amt <= 0 || !desc.trim()) return;
    const cat = expenseCategories.find((c) => c.id === (catId || expenseCategories[0]?.id));
    await createExpense({
      categoryId: cat?.id || 'exp_misc',
      categoryName: cat?.name || 'General Expense',
      description: desc.trim(),
      amount: amt,
      paymentMethod: method,
      accountId,
      receiptRef: receiptRef.trim() || undefined,
    });
    setShowModal(false);
    setDesc('');
    setAmount('');
    setReceiptRef('');
    notifyToast('success', 'Expense Saved', `Recorded ${formatPKR(amt, settings.currency)}.`);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
          <p className="text-xs text-slate-500">Today&apos;s Expenses</p>
          <p className="mt-1 font-mono text-xl font-bold">{formatPKR(summary.daily, settings.currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
          <p className="text-xs text-slate-500">Monthly Expenses</p>
          <p className="mt-1 font-mono text-xl font-bold">{formatPKR(summary.monthly, settings.currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
          <p className="text-xs text-slate-500">Yearly Expenses</p>
          <p className="mt-1 font-mono text-xl font-bold">{formatPKR(summary.yearly, settings.currency)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newCat.trim()) return;
            await addExpenseCategory(newCat.trim());
            setNewCat('');
          }}
          className="flex items-center gap-2"
        >
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="New expense category..."
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C28] px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
            Add Category
          </button>
        </form>

        {can('expenses', 'create') && (
          <button
            type="button"
            onClick={() => {
              setCatId(expenseCategories[0]?.id || 'exp_misc');
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Record Expense
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Method &amp; Receipt</th>
                <th className="px-4 py-3 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No expenses recorded yet. Works seamlessly online and offline.
                  </td>
                </tr>
              ) : (
                [...expenses]
                  .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
                  .map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">
                        {formatDateTimeKarachi(e.occurredAt, settings.timezone)}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{e.categoryName}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{e.description}</td>
                      <td className="px-4 py-2.5 capitalize text-slate-500">
                        {e.paymentMethod.replace('_', ' ')} {e.receiptRef ? `· #${e.receiptRef}` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-red-500">
                        {formatPKR(e.amount, settings.currency)}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Add Expense Voucher</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Category</label>
                <select
                  value={catId}
                  onChange={(e) => setCatId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Description *</label>
                <input
                  required
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Electricity bill, loader wages, etc."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Amount (PKR) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Receipt / Slip Ref</label>
                  <input
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as 'cash' | 'bank_transfer' | 'card')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Account</label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                  >
                    {bankAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
