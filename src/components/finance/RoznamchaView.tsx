import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BookOpen, Calendar, Plus, Printer, Wallet } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import { Tilt3DCard } from '../common/Tilt3DCard.tsx';

export const RoznamchaView: React.FC = () => {
  const { transactions, bankAccounts, settings, recordCashInOut, notifyToast } = useErp();

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountFilter, setAccountFilter] = useState('all');
  const [showQuickEntry, setShowQuickEntry] = useState(false);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(bankAccounts[0]?.id || 'acc_cash_hand');
  const [description, setDescription] = useState('');

  const { dayRows, openingBalance, totalIn, totalOut, closingBalance } = useMemo(() => {
    const filteredAcc = transactions.filter((t) =>
      accountFilter === 'all' ? true : t.accountId === accountFilter
    );

    const prior = filteredAcc.filter((t) => t.occurredAt.slice(0, 10) < selectedDate);
    const today = filteredAcc
      .filter((t) => t.occurredAt.slice(0, 10) === selectedDate)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));

    const open = prior.reduce((s, t) => s + (t.direction === 'in' ? t.amount : -t.amount), 0);
    const inSum = today.filter((t) => t.direction === 'in').reduce((s, t) => s + t.amount, 0);
    const outSum = today.filter((t) => t.direction === 'out').reduce((s, t) => s + t.amount, 0);

    let running = open;
    const rows = today.map((t) => {
      running += t.direction === 'in' ? t.amount : -t.amount;
      return { ...t, running };
    });

    return {
      dayRows: rows,
      openingBalance: open,
      totalIn: inSum,
      totalOut: outSum,
      closingBalance: open + inSum - outSum,
    };
  }, [transactions, selectedDate, accountFilter]);

  const handleQuickPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0 || !description.trim()) return;
    await recordCashInOut({
      direction,
      amount: amt,
      accountId,
      description: description.trim(),
    });
    setAmount('');
    setDescription('');
    setShowQuickEntry(false);
    notifyToast('success', 'Roznamcha Updated', `Daily cashbook entry recorded (${formatPKR(amt, settings.currency)}).`);
  };

  return (
    <div className="space-y-5">
      {/* 4 Colorful 3D Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 p-4 text-white shadow-lg">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">Opening Balance (سابقہ)</p>
          <p className="text-xl font-extrabold font-mono mt-1">{formatPKR(openingBalance, settings.currency)}</p>
          <p className="text-[11px] text-white/70 mt-1">Carried forward before {selectedDate}</p>
        </Tilt3DCard>
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-green-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Inflow / آمد</p>
              <p className="text-xl font-extrabold font-mono mt-1">{formatPKR(totalIn, settings.currency)}</p>
            </div>
            <ArrowDownLeft className="w-7 h-7 text-white/80" />
          </div>
        </Tilt3DCard>
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-rose-500 via-red-600 to-orange-600 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Outflow / خرچ</p>
              <p className="text-xl font-extrabold font-mono mt-1">{formatPKR(totalOut, settings.currency)}</p>
            </div>
            <ArrowUpRight className="w-7 h-7 text-white/80" />
          </div>
        </Tilt3DCard>
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-purple-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Closing Balance / بیلنس</p>
              <p className="text-xl font-extrabold font-mono mt-1">{formatPKR(closingBalance, settings.currency)}</p>
            </div>
            <Wallet className="w-7 h-7 text-white/80" />
          </div>
        </Tilt3DCard>
      </div>

      {/* Controls */}
      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C6A24B]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
            />
          </div>
          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
          >
            <option value="all">All Cash &amp; Bank Accounts</option>
            {bankAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQuickEntry((s) => !s)}
            className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5C158]" />
            Quick Roznamcha Entry
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Day Book
          </button>
        </div>
      </div>

      {showQuickEntry && (
        <form
          onSubmit={(e) => void handleQuickPost(e)}
          className="card-3d-surface rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#101720] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
        >
          <div>
            <label className="block font-medium mb-1">Type</label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'in' | 'out')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-bold"
            >
              <option value="in">Cash In (آمد)</option>
              <option value="out">Cash Out (خرچ)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Account</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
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
              required
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Description / Particulars</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Roznamcha detail..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0C3B2E] text-white py-2.5 font-bold cursor-pointer"
          >
            Post Entry
          </button>
        </form>
      )}

      {/* Day Book Table */}
      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#C6A24B]" />
            <h3 className="text-sm font-bold">General Roznamcha &mdash; {selectedDate}</h3>
          </div>
          <span className="font-mono text-xs text-slate-500">{dayRows.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Account</th>
                <th className="px-4 py-3 font-semibold">Particulars / Description</th>
                <th className="px-4 py-3 font-semibold text-end text-emerald-600">Cash In (آمد)</th>
                <th className="px-4 py-3 font-semibold text-end text-rose-500">Cash Out (خرچ)</th>
                <th className="px-4 py-3 font-semibold text-end">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dayRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No cashbook entries recorded on {selectedDate}.
                  </td>
                </tr>
              ) : (
                dayRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-slate-500">
                      {formatDateTimeKarachi(row.occurredAt, settings.timezone)}
                    </td>
                    <td className="px-4 py-2.5 capitalize">{row.type.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5">{row.accountName}</td>
                    <td className="px-4 py-2.5 font-medium">{row.description}</td>
                    <td className="px-4 py-2.5 text-end font-mono font-bold text-emerald-600">
                      {row.direction === 'in' ? formatPKR(row.amount, settings.currency) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end font-mono font-bold text-rose-500">
                      {row.direction === 'out' ? formatPKR(row.amount, settings.currency) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end font-mono font-bold">
                      {formatPKR(row.running, settings.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
