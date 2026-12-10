import React, { useMemo, useState } from 'react';
import { Banknote, Clock, Plus, Users } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import { EmployeesRolesView } from './EmployeesRolesView.tsx';

export const HrView: React.FC = () => {
  const { staffDirectory, payroll, bankAccounts, settings, recordPayroll, notifyToast } = useErp();

  const [tab, setTab] = useState<'payroll' | 'staff_roles'>('payroll');
  const [selectedUid, setSelectedUid] = useState(staffDirectory[0]?.uid || '');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [basicSalary, setBasicSalary] = useState('35000');
  const [bonus, setBonus] = useState('0');
  const [deduction, setDeduction] = useState('0');
  const [accountId, setAccountId] = useState(bankAccounts[0]?.id || 'acc_cash_hand');
  const [status, setStatus] = useState<'paid' | 'advance'>('paid');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const netPaid = useMemo(
    () => Math.max(0, (Number(basicSalary) || 0) + (Number(bonus) || 0) - (Number(deduction) || 0)),
    [basicSalary, bonus, deduction]
  );

  const sortedPayroll = useMemo(
    () => [...payroll].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [payroll]
  );

  const handlePaySalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const staff = staffDirectory.find((s) => s.uid === selectedUid) ?? staffDirectory[0];
    if (!staff || netPaid <= 0) return;
    setSaving(true);
    try {
      await recordPayroll({
        uid: staff.uid,
        employeeName: staff.name,
        month,
        basicSalary: Number(basicSalary) || 0,
        bonus: Number(bonus) || 0,
        deduction: Number(deduction) || 0,
        accountId,
        status,
        notes: notes.trim() || undefined,
      });
      setNotes('');
      notifyToast('success', 'Salary Posted', `${staff.name} · ${formatPKR(netPaid, settings.currency)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab('payroll')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            tab === 'payroll' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Banknote className="w-3.5 h-3.5" />
          Payroll &amp; Advances
        </button>
        <button
          type="button"
          onClick={() => setTab('staff_roles')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            tab === 'staff_roles' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Staff, Attendance &amp; Roles
        </button>
      </div>

      {tab === 'staff_roles' ? (
        <EmployeesRolesView />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={(e) => void handlePaySalary(e)}
            className="lg:col-span-4 card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <Clock className="w-4 h-4 text-[#C6A24B]" />
              <h3 className="text-sm font-bold">Pay Salary / Staff Advance</h3>
            </div>

            <div>
              <label className="block font-medium mb-1">Employee</label>
              <select
                value={selectedUid || staffDirectory[0]?.uid || ''}
                onChange={(e) => setSelectedUid(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              >
                {staffDirectory.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {s.name} ({s.roleName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium mb-1">Payroll Month</label>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Payout Type</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'paid' | 'advance')}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="paid">Monthly Salary</option>
                  <option value="advance">Salary Advance</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-medium mb-1">Basic</label>
                <input
                  type="number"
                  min="0"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Bonus (+)</label>
                <input
                  type="number"
                  min="0"
                  value={bonus}
                  onChange={(e) => setBonus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Deduct (-)</label>
                <input
                  type="number"
                  min="0"
                  value={deduction}
                  onChange={(e) => setDeduction(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">Pay From Account</label>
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
                placeholder="Optional slip remarks..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#090E14] flex justify-between items-center font-bold">
              <span>Net Salary Payout</span>
              <span className="font-mono text-base text-[#0C3B2E] dark:text-[#E5C158]">
                {formatPKR(netPaid, settings.currency)}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving || staffDirectory.length === 0}
              className="btn-3d w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] py-2.5 font-bold text-white cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-4 h-4 text-[#E5C158]" />
              {saving ? 'Posting...' : 'Disburse Salary'}
            </button>
          </form>

          <div className="lg:col-span-8 card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Payroll Disbursement Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Month</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold text-end">Basic</th>
                    <th className="px-4 py-3 font-semibold text-end">Net Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {sortedPayroll.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                        No payroll disbursements posted yet.
                      </td>
                    </tr>
                  ) : (
                    sortedPayroll.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono text-slate-500">
                          {formatDateTimeKarachi(p.occurredAt, settings.timezone)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold">{p.employeeName}</td>
                        <td className="px-4 py-2.5 font-mono">{p.month}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase">
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-end font-mono">{formatPKR(p.basicSalary, settings.currency)}</td>
                        <td className="px-4 py-2.5 text-end font-mono font-bold text-[#0C3B2E] dark:text-[#E5C158]">
                          {formatPKR(p.netPaid, settings.currency)}
                        </td>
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
