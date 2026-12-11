import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Clock, Lock, Unlock, Wallet, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';

interface ShiftDrawerModalProps {
  onClose: () => void;
}

export const ShiftDrawerModal: React.FC<ShiftDrawerModalProps> = ({ onClose }) => {
  const {
    cashSessions,
    bankAccounts,
    settings,
    openCashSession,
    closeCashSession,
    recordCashInOut,
    notifyToast,
  } = useErp();

  const openSession = useMemo(
    () => cashSessions.find((s) => s.status === 'open') ?? null,
    [cashSessions]
  );

  const recentClosed = useMemo(
    () =>
      cashSessions
        .filter((s) => s.status === 'closed')
        .sort((a, b) => (b.closedAt || b.openedAt).localeCompare(a.closedAt || a.openedAt))
        .slice(0, 4),
    [cashSessions]
  );

  const cashAccount = useMemo(
    () => bankAccounts.find((a) => a.type === 'cash') ?? bankAccounts[0],
    [bankAccounts]
  );

  const [openingInput, setOpeningInput] = useState(() => String(cashAccount?.balance ?? 0));
  const [closingInput, setClosingInput] = useState(() => String(openSession?.expectedClosing ?? 0));
  const [cashDirection, setCashDirection] = useState<'in' | 'out'>('in');
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [busy, setBusy] = useState(false);

  const curr = settings.currency || 'PKR';
  const actualClosingNum = Number(closingInput || 0);
  const variance = openSession ? actualClosingNum - openSession.expectedClosing : 0;

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Number(openingInput || 0));
    setBusy(true);
    try {
      await openCashSession(val);
      notifyToast('success', 'Shift Opened', `Cash drawer opened with ${formatPKR(val, curr)}.`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openSession) return;
    setBusy(true);
    try {
      await closeCashSession(openSession, Math.max(0, actualClosingNum));
      notifyToast(
        'success',
        'Shift Closed',
        `Drawer closed. Variance: ${variance === 0 ? 'Balanced' : formatPKR(variance, curr)}`
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCashMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(cashAmount || 0);
    if (amt <= 0 || !cashAccount) return;
    setBusy(true);
    try {
      await recordCashInOut({
        direction: cashDirection,
        amount: amt,
        accountId: cashAccount.id,
        description: cashNote.trim() || (cashDirection === 'in' ? 'Drawer Cash Added' : 'Drawer Cash Drop / Withdrawal'),
      });
      setCashAmount('');
      setCashNote('');
      notifyToast('success', 'Drawer Updated', `${cashDirection === 'in' ? 'Cash In' : 'Cash Out'} ${formatPKR(amt, curr)} recorded.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-5 print:hidden">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-[#E5C158]/40 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-[#E5C158]" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">Shift &amp; Cash Drawer (Galla Control)</h3>
              <p className="text-[11px] text-emerald-100/80">
                {openSession
                  ? `Active Shift · ${openSession.cashierName} · Opened ${formatDateTimeKarachi(openSession.openedAt)}`
                  : 'Open a counter shift to track opening cash, sales, and closing variance'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Shift Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {!openSession ? (
            <form onSubmit={(e) => void handleOpenShift(e)} className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-4">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Current Cash-in-Hand Account ({cashAccount?.name || 'Counter Cash'})
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {formatPKR(cashAccount?.balance ?? 0, curr)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Opening Cash in Drawer ({curr})</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-4 py-3 font-mono text-base font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C3B2E] hover:bg-[#145945] py-3 text-xs font-bold text-white cursor-pointer"
              >
                <Unlock className="w-4 h-4 text-[#E5C158]" />
                {busy ? 'Opening Shift...' : 'Open Cash Shift'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Live Drawer Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-3">
                  <p className="text-[10px] text-slate-500">Opening Cash</p>
                  <p className="font-mono text-xs font-bold mt-0.5 tabular-nums">
                    {formatPKR(openSession.openingBalance, curr)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-3">
                  <p className="text-[10px] text-slate-500">Cash Sales + In</p>
                  <p className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                    +{formatPKR(openSession.cashSalesTotal + openSession.cashInTotal, curr)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-3">
                  <p className="text-[10px] text-slate-500">Cash Out / Drops</p>
                  <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                    -{formatPKR(openSession.cashOutTotal, curr)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#C6A24B]/40 bg-[#0C3B2E]/5 dark:bg-[#0C3B2E]/30 p-3">
                  <p className="text-[10px] text-slate-500 dark:text-emerald-200/80">Expected Galla</p>
                  <p className="font-mono text-xs font-extrabold text-[#0C3B2E] dark:text-[#E5C158] mt-0.5 tabular-nums">
                    {formatPKR(openSession.expectedClosing, curr)}
                  </p>
                </div>
              </div>

              {/* Quick Drawer Cash In / Out */}
              <form
                onSubmit={(e) => void handleCashMovement(e)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold">Quick Drawer Cash In / Cash Out</p>
                <div className="flex flex-wrap gap-2">
                  <div className="flex rounded-lg bg-slate-100 dark:bg-[#090E14] p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCashDirection('in')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        cashDirection === 'in' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" /> Cash In
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashDirection('out')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        cashDirection === 'out' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" /> Cash Out
                    </button>
                  </div>
                  <input
                    type="number"
                    min="1"
                    placeholder="Amount"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Reason (e.g. Change / Safe drop)"
                    value={cashNote}
                    onChange={(e) => setCashNote(e.target.value)}
                    className="flex-1 min-w-[140px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !cashAmount}
                    className="rounded-lg bg-slate-900 dark:bg-[#C6A24B] text-white dark:text-[#090E14] px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Record
                  </button>
                </div>
              </form>

              {/* Close Shift & Variance Calculation */}
              <form
                onSubmit={(e) => void handleCloseShift(e)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold">Counted Cash at Closing ({curr})</label>
                  <span
                    className={`text-xs font-mono font-bold tabular-nums ${
                      variance === 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : variance > 0
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    Variance: {variance === 0 ? 'Balanced (0)' : `${variance > 0 ? '+' : ''}${formatPKR(variance, curr)}`}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={closingInput}
                    onChange={(e) => setClosingInput(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101720] px-4 py-2.5 font-mono text-sm font-bold"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {busy ? 'Closing...' : 'Close Shift'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Recent Closed Shifts */}
          {recentClosed.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Recent Closed Shifts
              </p>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {recentClosed.map((s) => {
                  const diff = (s.actualClosing ?? 0) - s.expectedClosing;
                  return (
                    <div key={s.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold truncate flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{s.cashierName}</span>
                        </p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {formatDateTimeKarachi(s.closedAt || s.openedAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold tabular-nums">{formatPKR(s.actualClosing ?? 0, curr)}</p>
                        <p className={`text-[10px] font-mono ${diff === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          Var: {diff >= 0 ? `+${diff}` : diff}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
