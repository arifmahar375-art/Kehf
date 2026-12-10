import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Landmark, Plus, TrendingUp } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import { Tilt3DCard } from '../common/Tilt3DCard.tsx';

export const InvestmentView: React.FC = () => {
  const { investments, bankAccounts, settings, recordInvestment, notifyToast } = useErp();

  const [partnerName, setPartnerName] = useState(settings.ownerName || 'Khalil Ur Rehman');
  const [kind, setKind] = useState<'invest' | 'withdraw'>('invest');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(bankAccounts[0]?.id || 'acc_cash_hand');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    const totalIn = investments.filter((i) => i.kind === 'invest').reduce((s, i) => s + i.amount, 0);
    const totalOut = investments.filter((i) => i.kind === 'withdraw').reduce((s, i) => s + i.amount, 0);
    return { totalIn, totalOut, netCapital: totalIn - totalOut };
  }, [investments]);

  const sorted = useMemo(
    () => [...investments].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [investments]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!partnerName.trim() || !num || num <= 0) return;
    setSaving(true);
    try {
      await recordInvestment({
        partnerName: partnerName.trim(),
        kind,
        amount: num,
        accountId,
        notes: notes.trim() || undefined,
      });
      setAmount('');
      setNotes('');
      notifyToast(
        'success',
        kind === 'invest' ? 'Capital Added' : 'Drawing Recorded',
        `${partnerName} · ${formatPKR(num, settings.currency)}`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Capital Invested</p>
              <p className="text-2xl font-extrabold font-mono mt-1">{formatPKR(summary.totalIn, settings.currency)}</p>
            </div>
            <ArrowDownLeft className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-rose-500 via-pink-600 to-purple-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Partner Drawings</p>
              <p className="text-2xl font-extrabold font-mono mt-1">{formatPKR(summary.totalOut, settings.currency)}</p>
            </div>
            <ArrowUpRight className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-violet-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Net Owner Equity</p>
              <p className="text-2xl font-extrabold font-mono mt-1">{formatPKR(summary.netCapital, settings.currency)}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-4 card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 space-y-3.5 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
            <Landmark className="w-4 h-4 text-[#C6A24B]" />
            <h3 className="text-sm font-bold">Record Capital Entry</h3>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setKind('invest')}
              className={`py-2 rounded-xl border font-bold cursor-pointer ${
                kind === 'invest' ? 'bg-emerald-600 text-white border-emerald-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              + Capital In
            </button>
            <button
              type="button"
              onClick={() => setKind('withdraw')}
              className={`py-2 rounded-xl border font-bold cursor-pointer ${
                kind === 'withdraw' ? 'bg-rose-600 text-white border-rose-500' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              - Drawing Out
            </button>
          </div>

          <div>
            <label className="block font-medium mb-1">Owner / Investor Name</label>
            <input
              required
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Amount ({settings.currency})</label>
            <input
              required
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono font-bold"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Account (Cash / Bank)</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            >
              {bankAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatPKR(a.balance, settings.currency)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium mb-1">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share capital, expansion fund, personal drawing..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-3d w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] py-2.5 font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E5C158]" />
            {saving ? 'Saving...' : 'Post Capital Transaction'}
          </button>
        </form>

        <div className="lg:col-span-8 card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold">Investment &amp; Equity History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                  <th className="px-4 py-3 font-semibold">Partner / Investor</th>
                  <th className="px-4 py-3 font-semibold">Account</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold text-end">Amount</th>
                  <th className="px-4 py-3 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                      No capital investments or drawings recorded yet.
                    </td>
                  </tr>
                ) : (
                  sorted.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {formatDateTimeKarachi(rec.occurredAt, settings.timezone)}
                      </td>
                      <td className="px-4 py-3 font-semibold">{rec.partnerName}</td>
                      <td className="px-4 py-3">{rec.accountName}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            rec.kind === 'invest'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {rec.kind === 'invest' ? 'Capital In' : 'Drawing'}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-end font-mono font-bold ${
                          rec.kind === 'invest' ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      >
                        {rec.kind === 'invest' ? '+' : '-'}
                        {formatPKR(rec.amount, settings.currency)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{rec.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
