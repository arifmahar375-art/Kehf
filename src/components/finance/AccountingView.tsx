import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Lock, Plus, Unlock, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';

export const AccountingView: React.FC = () => {
  const {
    bankAccounts,
    transactions,
    cashSessions,
    sales,
    expenses,
    customers,
    suppliers,
    currentUser,
    settings,
    can,
    recordCashInOut,
    openCashSession,
    closeCashSession,
    upsertBankAccount,
    notifyToast,
  } = useErp();

  const [tab, setTab] = useState<'cashbook' | 'accounts' | 'closing' | 'pnl'>('cashbook');
  const [showCashModal, setShowCashModal] = useState<'in' | 'out' | null>(null);
  const [cashAmt, setCashAmt] = useState('');
  const [cashAccId, setCashAccId] = useState('acc_cash_hand');
  const [cashDesc, setCashDesc] = useState('');

  const [openingInput, setOpeningInput] = useState('5000');
  const [closingInput, setClosingInput] = useState('');
  const [showAddAcc, setShowAddAcc] = useState(false);
  const [accName, setAccName] = useState('');
  const [accBank, setAccBank] = useState('');
  const [accNum, setAccNum] = useState('');
  const [accBal, setAccBal] = useState('0');

  const activeSession = useMemo(
    () => cashSessions.find((s) => s.cashierUid === currentUser?.uid && s.status === 'open'),
    [cashSessions, currentUser]
  );

  const pnl = useMemo(() => {
    const validSales = sales.filter((s) => s.status === 'completed');
    const grossSales = validSales.reduce((a, s) => a + s.grandTotal, 0);
    const discounts = validSales.reduce((a, s) => a + s.discountTotal, 0);
    const cogs = validSales.reduce(
      (a, s) => a + s.items.reduce((x, i) => x + (i.purchasePrice || 0) * i.quantity, 0),
      0
    );
    const grossProfit = grossSales - cogs;
    const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    const receivables = customers.reduce((a, c) => a + Math.max(0, c.outstandingBalance), 0);
    const payables = suppliers.reduce((a, s) => a + Math.max(0, s.outstandingBalance), 0);
    return { grossSales, discounts, cogs, grossProfit, totalExpenses, netProfit, receivables, payables };
  }, [sales, expenses, customers, suppliers]);

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showCashModal) return;
    const amt = Number(cashAmt) || 0;
    if (amt <= 0) return;
    await recordCashInOut({
      direction: showCashModal,
      amount: amt,
      accountId: cashAccId,
      description: cashDesc.trim() || `Manual Cash ${showCashModal.toUpperCase()}`,
    });
    setShowCashModal(null);
    setCashAmt('');
    setCashDesc('');
    notifyToast('success', 'Cashbook Updated', `Recorded ${formatPKR(amt, settings.currency)}.`);
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    await upsertBankAccount({
      id: `acc_${Date.now()}`,
      name: accName.trim(),
      type: 'bank',
      bankName: accBank.trim() || undefined,
      accountNumber: accNum.trim() || undefined,
      balance: Number(accBal) || 0,
    });
    setShowAddAcc(false);
    setAccName('');
    setAccBank('');
    setAccNum('');
    setAccBal('0');
    notifyToast('success', 'Account Added', 'Payment account saved.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#131C28] p-1 overflow-x-auto">
          {(
            [
              { id: 'cashbook', label: 'Cashbook & Ledger' },
              { id: 'accounts', label: 'Cash & Bank Accounts' },
              { id: 'closing', label: 'Daily Cash Closing' },
              { id: 'pnl', label: 'Profit & Loss / Statements' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-[#0C3B2E] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCashModal('in')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            Cash In
          </button>
          <button
            type="button"
            onClick={() => setShowCashModal('out')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-red-500" />
            Cash Out
          </button>
        </div>
      </div>

      {/* Accounts Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {bankAccounts.map((acc) => (
          <div key={acc.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
            <p className="text-xs text-slate-500">{acc.name}</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatPKR(acc.balance, settings.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400 capitalize">
              {acc.type.replace('_', ' ')} {acc.accountNumber ? `· ${acc.accountNumber}` : ''}
            </p>
          </div>
        ))}
      </div>

      {/* Cashbook Ledger */}
      {tab === 'cashbook' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium text-right">Cash In</th>
                  <th className="px-4 py-3 font-medium text-right">Cash Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No financial transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  [...transactions]
                    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
                    .map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-500">
                          {formatDateTimeKarachi(t.occurredAt, settings.timezone)}
                        </td>
                        <td className="px-4 py-2.5 capitalize">{t.type.replace('_', ' ')}</td>
                        <td className="px-4 py-2.5">{t.accountName}</td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{t.description}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-600">
                          {t.direction === 'in' ? formatPKR(t.amount, settings.currency) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-red-500">
                          {t.direction === 'out' ? formatPKR(t.amount, settings.currency) : '—'}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bank Accounts Management */}
      {tab === 'accounts' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold">Configured Payment Accounts</h3>
            {can('accounting', 'create') && (
              <button
                type="button"
                onClick={() => setShowAddAcc(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bank Account
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {bankAccounts.map((acc) => (
              <div key={acc.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{acc.name}</p>
                  <p className="text-slate-500">
                    {acc.bankName || 'Counter'} &middot; {acc.accountNumber || acc.type}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold">{formatPKR(acc.balance, settings.currency)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Cash Closing */}
      {tab === 'closing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold">Active Cashier Shift</h3>
            {!activeSession ? (
              <div className="space-y-3 text-xs">
                <p className="text-slate-500">No active cash register shift is open for {currentUser?.name}.</p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={openingInput}
                    onChange={(e) => setOpeningInput(e.target.value)}
                    placeholder="Opening float (PKR)"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void openCashSession(Number(openingInput) || 0)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 font-semibold text-white cursor-pointer"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Open Register
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 dark:bg-[#090E14] p-3.5 border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-slate-500">Opening Balance</p>
                    <p className="font-mono font-bold">{formatPKR(activeSession.openingBalance)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Cash Sales</p>
                    <p className="font-mono font-bold text-emerald-600">{formatPKR(activeSession.cashSalesTotal)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Expected Closing</p>
                    <p className="font-mono text-sm font-bold text-[#B59449]">{formatPKR(activeSession.expectedClosing)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Opened At</p>
                    <p className="font-mono">{formatDateTimeKarachi(activeSession.openedAt)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={closingInput}
                    onChange={(e) => setClosingInput(e.target.value)}
                    placeholder="Actual counted cash (PKR)"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await closeCashSession(activeSession, Number(closingInput) || activeSession.expectedClosing);
                      setClosingInput('');
                      notifyToast('success', 'Shift Closed', 'Daily cash closing recorded.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Close Register
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold">Cash Closing History</h3>
            <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
              {cashSessions.length === 0 ? (
                <p className="text-slate-500">No register sessions recorded yet.</p>
              ) : (
                [...cashSessions]
                  .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
                  .map((s) => (
                    <div key={s.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div>
                        <p className="font-semibold">{s.cashierName}</p>
                        <p className="text-slate-400 font-mono">
                          {formatDateTimeKarachi(s.openedAt)} &middot; {s.status.toUpperCase()}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <p>Exp: {formatPKR(s.expectedClosing)}</p>
                        {s.actualClosing !== undefined && <p className="text-emerald-600">Act: {formatPKR(s.actualClosing)}</p>}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Profit & Loss Statement */}
      {tab === 'pnl' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 max-w-2xl space-y-4 text-xs">
          <h3 className="font-display text-base font-bold">Profit &amp; Loss &amp; Balance Position</h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="py-2.5 flex justify-between">
              <span>Gross Sales Revenue</span>
              <span className="font-mono font-semibold">{formatPKR(pnl.grossSales, settings.currency)}</span>
            </div>
            <div className="py-2.5 flex justify-between text-slate-500">
              <span>Cost of Goods Sold (COGS)</span>
              <span className="font-mono">-{formatPKR(pnl.cogs, settings.currency)}</span>
            </div>
            <div className="py-2.5 flex justify-between font-semibold">
              <span>Gross Profit</span>
              <span className="font-mono text-emerald-600">{formatPKR(pnl.grossProfit, settings.currency)}</span>
            </div>
            <div className="py-2.5 flex justify-between text-slate-500">
              <span>Operating Expenses</span>
              <span className="font-mono text-red-500">-{formatPKR(pnl.totalExpenses, settings.currency)}</span>
            </div>
            <div className="py-3 flex justify-between text-sm font-bold">
              <span>Net Business Profit</span>
              <span className={`font-mono ${pnl.netProfit >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                {formatPKR(pnl.netProfit, settings.currency)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span>Accounts Receivable (Customer Credit)</span>
              <span className="font-mono font-semibold">{formatPKR(pnl.receivables, settings.currency)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span>Accounts Payable (Supplier Dues)</span>
              <span className="font-mono font-semibold">{formatPKR(pnl.payables, settings.currency)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Cash In / Out Modal */}
      {showCashModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleCashSubmit(e)}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                {showCashModal === 'in' ? 'Record Cash In / Capital' : 'Record Cash Out / Drawing'}
              </h3>
              <button type="button" onClick={() => setShowCashModal(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Account</label>
                <select
                  value={cashAccId}
                  onChange={(e) => setCashAccId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  {bankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={cashAmt}
                  onChange={(e) => setCashAmt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <input
                  required
                  value={cashDesc}
                  onChange={(e) => setCashDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCashModal(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Bank Account Modal */}
      {showAddAcc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleAddAccount(e)}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Add Bank / Payment Account</h3>
              <button type="button" onClick={() => setShowAddAcc(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                required
                placeholder="Account Display Name"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
              <input
                placeholder="Bank Name (e.g. HBL Jampur)"
                value={accBank}
                onChange={(e) => setAccBank(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
              <input
                placeholder="Account / IBAN Number"
                value={accNum}
                onChange={(e) => setAccNum(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
              <input
                type="number"
                placeholder="Opening Balance (PKR)"
                value={accBal}
                onChange={(e) => setAccBal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddAcc(false)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
