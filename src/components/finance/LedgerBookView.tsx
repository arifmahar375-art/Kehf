import React, { useMemo, useState } from 'react';
import { BookMarked, Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';

interface LedgerRow {
  id: string;
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export const LedgerBookView: React.FC = () => {
  const { bankAccounts, customers, suppliers, sales, purchases, payments, transactions, settings } = useErp();

  const [ledgerKind, setLedgerKind] = useState<'account' | 'customer' | 'supplier'>('customer');
  const [selectedId, setSelectedId] = useState<string>(() => customers[0]?.id || bankAccounts[0]?.id || '');

  const entityOptions = useMemo(() => {
    if (ledgerKind === 'account') return bankAccounts.map((a) => ({ id: a.id, label: a.name }));
    if (ledgerKind === 'customer') return customers.map((c) => ({ id: c.id, label: `${c.name} (${c.phone})` }));
    return suppliers.map((s) => ({ id: s.id, label: `${s.company || s.name} (${s.phone})` }));
  }, [ledgerKind, bankAccounts, customers, suppliers]);

  const activeId = useMemo(() => {
    if (entityOptions.some((o) => o.id === selectedId)) return selectedId;
    return entityOptions[0]?.id || '';
  }, [entityOptions, selectedId]);

  const rows: LedgerRow[] = useMemo(() => {
    if (!activeId) return [];
    const raw: Omit<LedgerRow, 'balance'>[] = [];

    if (ledgerKind === 'account') {
      transactions
        .filter((t) => t.accountId === activeId)
        .forEach((t) => {
          raw.push({
            id: t.id,
            date: t.occurredAt,
            reference: t.referenceId,
            description: t.description,
            debit: t.direction === 'in' ? t.amount : 0,
            credit: t.direction === 'out' ? t.amount : 0,
          });
        });
    } else if (ledgerKind === 'customer') {
      sales
        .filter((s) => s.customerId === activeId && s.status === 'completed')
        .forEach((s) => {
          raw.push({
            id: s.id,
            date: s.occurredAt,
            reference: s.invoiceNumber,
            description: `Sales Invoice (${s.items.length} items) · ${s.paymentMethod}`,
            debit: s.grandTotal,
            credit: s.amountPaid,
          });
        });
      payments
        .filter((p) => p.partyType === 'customer' && p.partyId === activeId)
        .forEach((p) => {
          raw.push({
            id: p.id,
            date: p.occurredAt,
            reference: p.referenceId || p.id.slice(-6),
            description: p.notes || `Payment Received (${p.paymentMethod})`,
            debit: 0,
            credit: p.amount,
          });
        });
    } else {
      purchases
        .filter((po) => po.supplierId === activeId && po.status !== 'cancelled')
        .forEach((po) => {
          raw.push({
            id: po.id,
            date: po.occurredAt,
            reference: po.poNumber,
            description: `Purchase Bill (${po.items.length} items)`,
            debit: po.amountPaid,
            credit: po.grandTotal,
          });
        });
      payments
        .filter((p) => p.partyType === 'supplier' && p.partyId === activeId)
        .forEach((p) => {
          raw.push({
            id: p.id,
            date: p.occurredAt,
            reference: p.referenceId || p.id.slice(-6),
            description: p.notes || `Supplier Payment (${p.paymentMethod})`,
            debit: p.amount,
            credit: 0,
          });
        });
    }

    raw.sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return raw.map((r) => {
      running += ledgerKind === 'supplier' ? r.credit - r.debit : r.debit - r.credit;
      return { ...r, balance: running };
    });
  }, [ledgerKind, activeId, transactions, sales, payments, purchases]);

  const totals = useMemo(() => {
    const dr = rows.reduce((s, r) => s + r.debit, 0);
    const cr = rows.reduce((s, r) => s + r.credit, 0);
    const closing = rows.length > 0 ? rows[rows.length - 1].balance : 0;
    return { dr, cr, closing };
  }, [rows]);

  const handleExportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      rows.map((r) => ({
        Date: formatDateTimeKarachi(r.date, settings.timezone),
        Reference: r.reference,
        Description: r.description,
        Debit_Dr: r.debit,
        Credit_Cr: r.credit,
        Balance: r.balance,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ledger Statement');
    XLSX.writeFile(wb, `KahfTraders_Ledger_${ledgerKind}_${activeId}.xlsx`);
  };

  return (
    <div className="space-y-5">
      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#090E14] p-1 border border-slate-200 dark:border-slate-800 font-bold">
            {(
              [
                { id: 'customer', label: 'Customer Khata' },
                { id: 'supplier', label: 'Supplier Khata' },
                { id: 'account', label: 'Cash & Bank Ledger' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLedgerKind(t.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  ledgerKind === t.id ? 'bg-[#0C3B2E] text-white' : 'text-slate-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={activeId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 min-w-[240px]"
          >
            {entityOptions.length === 0 ? (
              <option value="">No records found</option>
            ) : (
              entityOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C3B2E] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-[#E5C158]" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Statement
          </button>
        </div>
      </div>

      {/* Statement Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4">
          <p className="text-[11px] text-slate-500 uppercase font-bold">Total Debit (Dr)</p>
          <p className="text-xl font-extrabold font-mono text-emerald-600 mt-1">{formatPKR(totals.dr, settings.currency)}</p>
        </div>
        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4">
          <p className="text-[11px] text-slate-500 uppercase font-bold">Total Credit (Cr)</p>
          <p className="text-xl font-extrabold font-mono text-sky-600 mt-1">{formatPKR(totals.cr, settings.currency)}</p>
        </div>
        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4">
          <p className="text-[11px] text-slate-500 uppercase font-bold">Closing Ledger Balance</p>
          <p className="text-xl font-extrabold font-mono text-[#0C3B2E] dark:text-[#E5C158] mt-1">
            {formatPKR(totals.closing, settings.currency)}
          </p>
        </div>
      </div>

      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-[#C6A24B]" />
          <h3 className="text-sm font-bold">Account Running Ledger Statement</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                <th className="px-4 py-3 font-semibold">Ref #</th>
                <th className="px-4 py-3 font-semibold">Particulars</th>
                <th className="px-4 py-3 font-semibold text-end">Debit (Dr)</th>
                <th className="px-4 py-3 font-semibold text-end">Credit (Cr)</th>
                <th className="px-4 py-3 font-semibold text-end">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No ledger entries posted for the selected account/party yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-slate-500">
                      {formatDateTimeKarachi(r.date, settings.timezone)}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold">{r.reference}</td>
                    <td className="px-4 py-2.5">{r.description}</td>
                    <td className="px-4 py-2.5 text-end font-mono text-emerald-600">
                      {r.debit > 0 ? formatPKR(r.debit, settings.currency) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end font-mono text-sky-600">
                      {r.credit > 0 ? formatPKR(r.credit, settings.currency) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end font-mono font-bold">
                      {formatPKR(r.balance, settings.currency)}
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
