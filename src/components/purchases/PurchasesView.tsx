import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR, generateInvoiceNumber } from '../../utils/formatters.ts';
import type { Purchase } from '../../types/erp.ts';

export const PurchasesView: React.FC = () => {
  const {
    purchases,
    suppliers,
    products,
    settings,
    can,
    createPurchase,
    processReturn,
    notifyToast,
  } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [status, setStatus] = useState<'received' | 'ordered'>('received');
  const [amountPaid, setAmountPaid] = useState('0');
  const [lines, setLines] = useState<{ productId: string; quantity: number; unitCost: number }[]>([]);

  const totalPending = useMemo(
    () => purchases.reduce((a, p) => a + p.remainingBalance, 0),
    [purchases]
  );

  const openNewPurchase = () => {
    const firstSup = suppliers[0];
    const firstProd = products[0];
    setSupplierId(firstSup?.id || '');
    setSupplierInvoiceNo('');
    setStatus('received');
    setAmountPaid('0');
    setLines(
      firstProd ? [{ productId: firstProd.id, quantity: 10, unitCost: firstProd.purchasePrice }] : []
    );
    setShowModal(true);
  };

  const grandTotal = useMemo(
    () => lines.reduce((a, l) => a + l.quantity * l.unitCost, 0),
    [lines]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup || lines.length === 0) {
      notifyToast('warning', 'Missing Details', 'Select a supplier and add at least one product.');
      return;
    }

    const mappedItems = lines.map((l) => {
      const p = products.find((x) => x.id === l.productId)!;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: l.quantity,
        unitCost: l.unitCost,
        taxAmount: 0,
        lineTotal: l.quantity * l.unitCost,
      };
    });

    await createPurchase({
      poNumber: generateInvoiceNumber('PO'),
      supplierId: sup.id,
      supplierName: sup.company ? `${sup.name} (${sup.company})` : sup.name,
      supplierInvoiceNo: supplierInvoiceNo.trim() || undefined,
      items: mappedItems,
      subtotal: grandTotal,
      taxTotal: 0,
      grandTotal,
      amountPaid: Math.min(grandTotal, Math.max(0, Number(amountPaid) || 0)),
      status,
    });
    setShowModal(false);
    notifyToast('success', 'Purchase Recorded', `Inventory and supplier balance updated.`);
  };

  const handlePurchaseReturn = async (po: Purchase) => {
    await processReturn({
      kind: 'purchase_return',
      referenceId: po.id,
      referenceNumber: po.poNumber,
      partyName: po.supplierName,
      items: po.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        quantity: i.quantity,
        amount: i.lineTotal,
      })),
      refundAmount: po.amountPaid,
      reason: 'Purchase return to supplier',
    });
    notifyToast('info', 'Purchase Returned', `Stock deducted for ${po.poNumber}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Total Pending Payables: <strong className="font-mono text-amber-600 dark:text-amber-400">{formatPKR(totalPending, settings.currency)}</strong>
          </p>
        </div>
        {can('purchases', 'create') && (
          <button
            type="button"
            onClick={openNewPurchase}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            New Purchase Order
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">PO Number</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Supplier</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Paid</th>
                <th className="px-4 py-3 font-medium text-right">Pending</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No purchase entries recorded yet.
                  </td>
                </tr>
              ) : (
                [...purchases]
                  .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {p.poNumber}
                        {p.supplierInvoiceNo && (
                          <span className="block text-[10px] text-slate-400">Inv: {p.supplierInvoiceNo}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {formatDateTimeKarachi(p.occurredAt, settings.timezone)}
                      </td>
                      <td className="px-4 py-3 font-medium">{p.supplierName}</td>
                      <td className="px-4 py-3 capitalize">
                        {p.status} &middot; {p.paymentStatus}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatPKR(p.grandTotal, settings.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-600">
                        {formatPKR(p.amountPaid, settings.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-600">
                        {formatPKR(p.remainingBalance, settings.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.status === 'received' && (
                          <button
                            type="button"
                            title="Purchase Return"
                            onClick={() => void handlePurchaseReturn(p)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold">New Supplier Purchase Entry</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Supplier *</label>
                <select
                  required
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="">Select supplier...</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.company ? `(${s.company})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Supplier Invoice #</label>
                <input
                  value={supplierInvoiceNo}
                  onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'received' | 'ordered')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="received">Received (Update Stock Now)</option>
                  <option value="ordered">Ordered (Pending Delivery)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Purchase Items</span>
                <button
                  type="button"
                  onClick={() => {
                    const p = products[0];
                    if (p) setLines([...lines, { productId: p.id, quantity: 1, unitCost: p.purchasePrice }]);
                  }}
                  className="text-xs font-semibold text-[#0C3B2E] dark:text-[#E2C275] hover:underline cursor-pointer"
                >
                  + Add Line
                </button>
              </div>
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={l.productId}
                    onChange={(e) => {
                      const p = products.find((x) => x.id === e.target.value);
                      const next = [...lines];
                      next[idx] = { ...l, productId: e.target.value, unitCost: p?.purchasePrice ?? l.unitCost };
                      setLines(next);
                    }}
                    className="col-span-6 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={l.quantity}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].quantity = Math.max(1, Number(e.target.value));
                      setLines(next);
                    }}
                    className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2 py-2 font-mono text-right"
                  />
                  <input
                    type="number"
                    min="0"
                    value={l.unitCost}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx].unitCost = Math.max(0, Number(e.target.value));
                      setLines(next);
                    }}
                    className="col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2 py-2 font-mono text-right"
                  />
                  <button
                    type="button"
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    className="col-span-1 text-red-500 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
              <div className="flex items-center gap-2">
                <span>Amount Paid Now:</span>
                <input
                  type="number"
                  min="0"
                  max={grandTotal}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1.5 font-mono text-right"
                />
              </div>
              <div className="text-right">
                <span className="text-slate-500 mr-2">Grand Total:</span>
                <span className="font-mono text-base font-bold">{formatPKR(grandTotal, settings.currency)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-5 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Purchase
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
