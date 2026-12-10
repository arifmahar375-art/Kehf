import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Banknote,
  Building2,
  CreditCard,
  Keyboard,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR, generateInvoiceNumber } from '../../utils/formatters.ts';
import type { PaymentMethod, Product, Sale, SaleItem } from '../../types/erp.ts';
import { InvoiceModal } from '../invoice/InvoiceModal.tsx';
import { playPosBeep } from '../../lib/localMedia.ts';

export const ClassicPosView: React.FC = () => {
  const {
    products,
    customers,
    settings,
    can,
    completeSale,
    notifyToast,
    t,
  } = useErp();

  const [queryText, setQueryText] = useState('');
  const [priceTier, setPriceTier] = useState<'retail' | 'wholesale'>('retail');
  const [customerId, setCustomerId] = useState<string>('walkin');
  const [rows, setRows] = useState<SaleItem[]>([]);
  const [billDiscMode, setBillDiscMode] = useState<'pkr' | 'pct'>('pkr');
  const [billDiscInput, setBillDiscInput] = useState<string>('');
  const [rowDiscModes, setRowDiscModes] = useState<Record<string, 'pkr' | 'pct'>>({});
  const [rowDiscRaw, setRowDiscRaw] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [invoiceSale, setInvoiceSale] = useState<Sale | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const canEditPrice = can('pos', 'edit');
  const round2 = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
  const parseDec = (raw: string | undefined): number => {
    const n = parseFloat(raw || '');
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const cleanDecStr = (val: string): string =>
    val.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F8' && rows.length > 0) {
        e.preventDefault();
        void handleCheckout('completed');
      } else if (e.key === 'F4' && rows.length > 0) {
        e.preventDefault();
        void handleCheckout('held');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const matchingProducts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return products.filter((p) => p.active).slice(0, 12);
    return products
      .filter(
        (p) =>
          p.active &&
          (p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [products, queryText]);

  const addProductRow = (p: Product) => {
    playPosBeep();
    const rate = priceTier === 'wholesale' ? p.wholesalePrice : p.retailPrice;
    const taxRate = p.taxRate ?? settings.defaultTaxRate ?? 0;
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.productId === p.id);
      if (idx >= 0) {
        return prev.map((r, i) => {
          if (i !== idx) return r;
          const q = r.quantity + 1;
          const gross = round2(q * r.unitPrice);
          const mode = rowDiscModes[p.id] ?? 'pkr';
          const rawVal = rowDiscRaw[p.id] !== undefined ? parseDec(rowDiscRaw[p.id]) : r.discountAmount;
          const discountAmount =
            mode === 'pct'
              ? round2((gross * Math.min(100, Math.max(0, rawVal))) / 100)
              : Math.min(gross, Math.max(0, round2(r.discountAmount)));
          const net = Math.max(0, round2(gross - discountAmount));
          const taxAmount = round2((net * r.taxRate) / 100);
          return {
            ...r,
            quantity: q,
            discountAmount,
            taxAmount,
            lineTotal: round2(net + taxAmount),
          };
        });
      }
      const taxAmount = round2((rate * taxRate) / 100);
      return [
        ...prev,
        {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          unit: p.unit,
          quantity: 1,
          unitPrice: rate,
          purchasePrice: p.purchasePrice,
          discountAmount: 0,
          taxRate,
          taxAmount,
          lineTotal: round2(rate + taxAmount),
        },
      ];
    });
    setQueryText('');
    searchRef.current?.focus();
  };

  const updateRow = (
    productId: string,
    patch: Partial<Pick<SaleItem, 'quantity' | 'unitPrice' | 'discountAmount'>>,
    overrideMode?: 'pkr' | 'pct',
    overrideRaw?: number
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.productId !== productId) return r;
        const quantity = Math.max(0.01, patch.quantity ?? r.quantity);
        const unitPrice = Math.max(0, patch.unitPrice ?? r.unitPrice);
        const gross = round2(quantity * unitPrice);
        const mode = overrideMode ?? rowDiscModes[productId] ?? 'pkr';
        const rawVal =
          overrideRaw !== undefined
            ? overrideRaw
            : patch.discountAmount !== undefined
            ? patch.discountAmount
            : rowDiscRaw[productId] !== undefined
            ? parseDec(rowDiscRaw[productId])
            : r.discountAmount;
        const discountAmount =
          mode === 'pct'
            ? round2((gross * Math.min(100, Math.max(0, rawVal))) / 100)
            : Math.min(gross, Math.max(0, round2(rawVal)));
        const net = Math.max(0, round2(gross - discountAmount));
        const taxAmount = round2((net * r.taxRate) / 100);
        return {
          ...r,
          quantity,
          unitPrice,
          discountAmount,
          taxAmount,
          lineTotal: round2(net + taxAmount),
        };
      })
    );
  };

  const handleToggleRowDiscMode = (row: SaleItem, nextMode: 'pkr' | 'pct') => {
    const curMode = rowDiscModes[row.productId] ?? 'pkr';
    if (curMode === nextMode) return;
    const gross = round2(row.quantity * row.unitPrice);
    const nextNum =
      nextMode === 'pct'
        ? gross > 0
          ? round2((row.discountAmount / gross) * 100)
          : 0
        : row.discountAmount;
    setRowDiscModes((p) => ({ ...p, [row.productId]: nextMode }));
    setRowDiscRaw((p) => ({ ...p, [row.productId]: nextNum > 0 ? String(nextNum) : '' }));
    updateRow(row.productId, {}, nextMode, nextNum);
  };

  const handleRowDiscInput = (row: SaleItem, rawStr: string) => {
    const cleaned = cleanDecStr(rawStr);
    const mode = rowDiscModes[row.productId] ?? 'pkr';
    const gross = round2(row.quantity * row.unitPrice);
    const parsed = parseDec(cleaned);
    const clamped = mode === 'pct' ? Math.min(100, parsed) : Math.min(gross, parsed);
    setRowDiscRaw((p) => ({ ...p, [row.productId]: cleaned }));
    updateRow(row.productId, {}, mode, clamped);
  };

  const totals = useMemo(() => {
    const subtotal = round2(rows.reduce((s, r) => s + r.quantity * r.unitPrice, 0));
    const itemDiscount = round2(rows.reduce((s, r) => s + r.discountAmount, 0));
    const netAfterItemDisc = Math.max(0, round2(subtotal - itemDiscount));
    const rawTaxTotal = round2(rows.reduce((s, r) => s + r.taxAmount, 0));

    const parsedBillInput = parseDec(billDiscInput);
    const billDiscountPKR =
      billDiscMode === 'pct'
        ? round2((netAfterItemDisc * Math.min(100, Math.max(0, parsedBillInput))) / 100)
        : Math.min(netAfterItemDisc, Math.max(0, round2(parsedBillInput)));

    const taxFactor = netAfterItemDisc > 0 ? Math.max(0, netAfterItemDisc - billDiscountPKR) / netAfterItemDisc : 1;
    const taxTotal = round2(rawTaxTotal * taxFactor);
    const discountTotal = round2(itemDiscount + billDiscountPKR);
    const grandTotal = Math.max(0, round2(subtotal - discountTotal + taxTotal));
    return { subtotal, itemDiscount, netAfterItemDisc, billDiscountPKR, discountTotal, taxTotal, grandTotal };
  }, [rows, billDiscMode, billDiscInput]);

  const handleToggleBillDiscMode = (nextMode: 'pkr' | 'pct') => {
    if (nextMode === billDiscMode) return;
    if (nextMode === 'pct') {
      const pct = totals.netAfterItemDisc > 0 ? round2((totals.billDiscountPKR / totals.netAfterItemDisc) * 100) : 0;
      const clampedPct = Math.min(100, Math.max(0, pct));
      setBillDiscInput(clampedPct > 0 ? String(clampedPct) : '');
    } else {
      setBillDiscInput(totals.billDiscountPKR > 0 ? String(totals.billDiscountPKR) : '');
    }
    setBillDiscMode(nextMode);
  };

  const effectivePaid = useMemo(() => {
    if (paymentMethod === 'credit') return 0;
    if (amountPaid.trim() === '') return totals.grandTotal;
    return Math.min(totals.grandTotal, Math.max(0, round2(Number(amountPaid) || 0)));
  }, [paymentMethod, amountPaid, totals.grandTotal]);

  const changeDue = useMemo(() => {
    if (paymentMethod !== 'cash' || amountPaid.trim() === '') return 0;
    return Math.max(0, round2((Number(amountPaid) || 0) - totals.grandTotal));
  }, [paymentMethod, amountPaid, totals.grandTotal]);

  const handleCheckout = async (status: 'completed' | 'held') => {
    if (rows.length === 0 || saving) return;
    const cust = customers.find((c) => c.id === customerId);

    if (status === 'completed' && (paymentMethod === 'credit' || effectivePaid < totals.grandTotal)) {
      if (customerId === 'walkin') {
        notifyToast('warning', 'Customer Required', 'Select a customer for credit or partial-payment sales.');
        return;
      }
      if (cust) {
        const projected = cust.outstandingBalance + (totals.grandTotal - effectivePaid);
        if (cust.creditLimit > 0 && projected > cust.creditLimit) {
          notifyToast('warning', 'Credit Limit Exceeded', `${cust.name} credit limit is ${formatPKR(cust.creditLimit, settings.currency)}.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const created = await completeSale({
        invoiceNumber: generateInvoiceNumber('KT'),
        customerId,
        customerName: cust ? cust.name : 'Walk-in Customer',
        items: rows,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        amountPaid: status === 'held' ? 0 : effectivePaid,
        paymentMethod,
        status,
        notes: notes.trim() || undefined,
      });

      setRows([]);
      setBillDiscMode('pkr');
      setBillDiscInput('');
      setRowDiscModes({});
      setRowDiscRaw({});
      setAmountPaid('');
      setNotes('');
      setCustomerId('walkin');
      if (status === 'completed') {
        setInvoiceSale(created);
        notifyToast('success', 'Classic Bill Saved', `Invoice ${created.invoiceNumber} issued.`);
      } else {
        notifyToast('info', 'Bill Held', `Order ${created.invoiceNumber} saved to Held list.`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Fast Billing Bar */}
      <div className="card-3d-surface rounded-2xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[260px]">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Keyboard className="w-5 h-5" />
          </div>
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matchingProducts.length > 0) {
                  e.preventDefault();
                  const exact =
                    matchingProducts.find(
                      (p) =>
                        p.barcode.toLowerCase() === queryText.trim().toLowerCase() ||
                        p.sku.toLowerCase() === queryText.trim().toLowerCase()
                    ) ?? matchingProducts[0];
                  addProductRow(exact);
                }
              }}
              placeholder="Scan barcode, SKU, or product name & press Enter (F2)..."
              className="w-full ps-9 pe-9 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] text-xs font-mono"
            />
            <Barcode className="w-4 h-4 text-slate-400 absolute end-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#090E14] p-1 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPriceTier('retail')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                priceTier === 'retail' ? 'bg-[#0C3B2E] text-white' : 'text-slate-500'
              }`}
            >
              {t('retail')}
            </button>
            <button
              type="button"
              onClick={() => setPriceTier('wholesale')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                priceTier === 'wholesale' ? 'bg-[#C6A24B] text-[#090E14]' : 'text-slate-500'
              }`}
            >
              {t('wholesale')}
            </button>
          </div>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs min-w-[200px]"
          >
            <option value="walkin">{t('walkinCustomer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split Workspace: Tabular Invoice Grid + Quick Pick Strip + Checkout Footer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-4">
          {/* Quick Pick Suggestions */}
          <div className="flex flex-wrap gap-2">
            {matchingProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addProductRow(p)}
                className="btn-3d inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] text-xs hover:border-[#C6A24B] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-500" />
                <span className="font-semibold truncate max-w-[160px]">{p.name}</span>
                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  {formatPKR(priceTier === 'wholesale' ? p.wholesalePrice : p.retailPrice, settings.currency)}
                </span>
                <span className="text-[10px] text-slate-400">({p.stockQuantity})</span>
              </button>
            ))}
          </div>

          {/* Tabular Line Items */}
          <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">#</th>
                    <th className="px-4 py-3 font-semibold">Item &amp; SKU</th>
                    <th className="px-4 py-3 font-semibold text-end">Rate (PKR)</th>
                    <th className="px-4 py-3 font-semibold text-center">Qty</th>
                    <th className="px-4 py-3 font-semibold text-end">Disc (PKR / %)</th>
                    <th className="px-4 py-3 font-semibold text-end">Line Total</th>
                    <th className="px-3 py-3 text-end" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center text-slate-400">
                        Scan a barcode or click any product chip above to start billing in Classic tabular mode.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, i) => {
                      const dMode = rowDiscModes[r.productId] ?? 'pkr';
                      const dVal =
                        rowDiscRaw[r.productId] !== undefined
                          ? rowDiscRaw[r.productId]
                          : r.discountAmount > 0
                          ? String(r.discountAmount)
                          : '';
                      return (
                        <tr key={r.productId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-mono text-slate-400">{i + 1}</td>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold">{r.productName}</p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {r.sku} · {r.unit}
                              {r.discountAmount > 0 ? ` · -PKR ${r.discountAmount.toFixed(0)}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-end">
                            <input
                              type="number"
                              disabled={!canEditPrice}
                              min="0"
                              step="0.01"
                              value={r.unitPrice}
                              onChange={(e) => updateRow(r.productId, { unitPrice: Number(e.target.value) })}
                              className="w-24 text-end font-mono px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14]"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <input
                              type="number"
                              min="0.1"
                              step="1"
                              value={r.quantity}
                              onChange={(e) => updateRow(r.productId, { quantity: Number(e.target.value) })}
                              className="w-20 text-center font-mono font-bold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14]"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-end">
                            <div className="inline-flex items-center gap-1 justify-end">
                              <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#090E14] p-0.5 text-[10px] font-bold">
                                <button
                                  type="button"
                                  onClick={() => handleToggleRowDiscMode(r, 'pkr')}
                                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                                    dMode === 'pkr'
                                      ? 'bg-[#0C3B2E] text-white'
                                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                                  }`}
                                >
                                  PKR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleRowDiscMode(r, 'pct')}
                                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                                    dMode === 'pct'
                                      ? 'bg-[#C6A24B] text-[#090E14]'
                                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                                  }`}
                                >
                                  %
                                </button>
                              </div>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={dVal}
                                onChange={(e) => handleRowDiscInput(r, e.target.value)}
                                onBlur={() => {
                                  const gross = round2(r.quantity * r.unitPrice);
                                  const parsed = parseDec(rowDiscRaw[r.productId]);
                                  const clamped = dMode === 'pct' ? Math.min(100, parsed) : Math.min(gross, parsed);
                                  setRowDiscRaw((p) => ({
                                    ...p,
                                    [r.productId]: clamped > 0 ? String(clamped) : '',
                                  }));
                                }}
                                placeholder="0"
                                className="w-20 text-end font-mono px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] text-slate-900 dark:text-white"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-end font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {formatPKR(r.lineTotal, settings.currency)}
                          </td>
                          <td className="px-3 py-2.5 text-end">
                            <button
                              type="button"
                              onClick={() => {
                                setRows((p) => p.filter((x) => x.productId !== r.productId));
                                setRowDiscModes((p) => {
                                  const next = { ...p };
                                  delete next[r.productId];
                                  return next;
                                });
                                setRowDiscRaw((p) => {
                                  const next = { ...p };
                                  delete next[r.productId];
                                  return next;
                                });
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Payment Summary Panel */}
        <div className="xl:col-span-4 card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 space-y-4">
          <h3 className="text-sm font-bold border-b border-slate-200 dark:border-slate-800 pb-2">
            Classic Bill Checkout
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">{t('subtotal')}</span>
              <span className="font-mono font-semibold">{formatPKR(totals.subtotal, settings.currency)}</span>
            </div>
            {totals.itemDiscount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">{t('itemDiscounts')}</span>
                <span className="font-mono text-rose-500">-{formatPKR(totals.itemDiscount, settings.currency)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">{t('cartDiscount')}</span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#090E14] p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => handleToggleBillDiscMode('pkr')}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${
                      billDiscMode === 'pkr' ? 'bg-[#0C3B2E] text-white' : 'text-slate-500'
                    }`}
                  >
                    PKR
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleBillDiscMode('pct')}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${
                      billDiscMode === 'pct' ? 'bg-[#C6A24B] text-[#090E14]' : 'text-slate-500'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              <div className="flex flex-col items-end">
                <input
                  type="text"
                  inputMode="decimal"
                  value={billDiscInput}
                  onChange={(e) => setBillDiscInput(cleanDecStr(e.target.value))}
                  onBlur={() => {
                    const parsed = parseDec(billDiscInput);
                    if (parsed <= 0) {
                      setBillDiscInput('');
                      return;
                    }
                    const clamped =
                      billDiscMode === 'pct'
                        ? Math.min(100, parsed)
                        : totals.netAfterItemDisc > 0
                        ? Math.min(totals.netAfterItemDisc, parsed)
                        : parsed;
                    setBillDiscInput(String(clamped));
                  }}
                  placeholder={billDiscMode === 'pct' ? '0%' : '0'}
                  className="w-24 text-end font-mono px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] text-slate-900 dark:text-white"
                />
                {totals.billDiscountPKR > 0 && billDiscMode === 'pct' && (
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                    -{formatPKR(totals.billDiscountPKR, settings.currency)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('tax')}</span>
              <span className="font-mono">{formatPKR(totals.taxTotal, settings.currency)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm">{t('grandTotal')}</span>
              <span className="font-mono text-2xl font-extrabold text-[#0C3B2E] dark:text-[#E5C158]">
                {formatPKR(totals.grandTotal, settings.currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold">
            {(
              [
                { id: 'cash', label: t('pm_cash'), icon: Banknote },
                { id: 'bank_transfer', label: t('pm_bank'), icon: Building2 },
                { id: 'card', label: t('pm_card'), icon: CreditCard },
                { id: 'credit', label: t('pm_credit'), icon: RotateCcw },
              ] as const
            ).map((pm) => {
              const Icon = pm.icon;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border cursor-pointer ${
                    paymentMethod === pm.id
                      ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>

          {paymentMethod !== 'credit' && (
            <div className="text-xs space-y-1.5">
              <label className="block font-medium">{t('amountPaidTendered')}</label>
              <input
                type="number"
                min="0"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder={String(totals.grandTotal)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono font-bold"
              />
              {changeDue > 0 && (
                <p className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {t('changeReturn')}: {formatPKR(changeDue, settings.currency)}
                </p>
              )}
            </div>
          )}

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('invoiceRemarks')}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={rows.length === 0 || saving}
              onClick={() => void handleCheckout('held')}
              className="rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
            >
              {t('holdF4')}
            </button>
            <button
              type="button"
              disabled={rows.length === 0 || saving}
              onClick={() => void handleCheckout('completed')}
              className="btn-3d inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white py-2.5 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-4 h-4 text-[#E5C158]" />
              {saving ? t('saving') : t('payPrintF8')}
            </button>
          </div>
        </div>
      </div>

      {invoiceSale && <InvoiceModal sale={invoiceSale} settings={settings} onClose={() => setInvoiceSale(null)} />}
    </div>
  );
};
