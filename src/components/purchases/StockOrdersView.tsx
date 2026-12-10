import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Plus, RefreshCw, Truck } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import type { PurchaseItem } from '../../types/erp.ts';

interface StockOrdersViewProps {
  mode: 'order_stock' | 'reorder_stock';
}

export const StockOrdersView: React.FC<StockOrdersViewProps> = ({ mode }) => {
  const {
    products,
    suppliers,
    purchases,
    settings,
    createPurchase,
    receivePurchaseOrder,
    notifyToast,
  } = useErp();

  const [selectedSupplierId, setSelectedSupplierId] = useState(suppliers[0]?.id || '');
  const [reorderQtys, setReorderQtys] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const orderedPurchases = useMemo(
    () =>
      [...purchases]
        .filter((p) => p.status === 'ordered')
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [purchases]
  );

  const lowStockItems = useMemo(
    () =>
      products
        .filter((p) => p.stockQuantity <= p.minStockAlert)
        .sort((a, b) => a.stockQuantity - b.stockQuantity),
    [products]
  );

  const getSuggestedQty = (p: (typeof products)[number]) =>
    reorderQtys[p.id] ?? Math.max(10, Math.max(p.minStockAlert * 2, p.maxStockLimit) - Math.max(0, p.stockQuantity));

  const handleGenerateReorderPo = async () => {
    const sup = suppliers.find((s) => s.id === selectedSupplierId) ?? suppliers[0];
    if (!sup) {
      notifyToast('warning', 'Supplier Required', 'Add at least one supplier in Party / Suppliers before ordering stock.');
      return;
    }
    const chosen = lowStockItems.filter((p) => selectedIds[p.id] !== false);
    if (chosen.length === 0) return;
    setSubmitting(true);
    try {
      const items: PurchaseItem[] = chosen.map((p) => {
        const qty = getSuggestedQty(p);
        return {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          quantity: qty,
          unitCost: p.purchasePrice,
          taxAmount: 0,
          lineTotal: Number((qty * p.purchasePrice).toFixed(2)),
        };
      });
      const grandTotal = items.reduce((s, i) => s + i.lineTotal, 0);
      await createPurchase({
        poNumber: `PO-${String(purchases.length + 101).padStart(4, '0')}`,
        supplierId: sup.id,
        supplierName: sup.company || sup.name,
        items,
        subtotal: grandTotal,
        taxTotal: 0,
        grandTotal,
        amountPaid: 0,
        status: 'ordered',
      });
      notifyToast('success', 'Reorder Stock PO Created', `Created stock order for ${items.length} low-stock products.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'reorder_stock') {
    return (
      <div className="space-y-5">
        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-md">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Auto Reorder Stock Suggestions</h3>
              <p className="text-xs text-slate-500">
                {lowStockItems.length} item(s) at or below minimum stock alert threshold
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSupplierId || suppliers[0]?.id || ''}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
            >
              {suppliers.length === 0 ? (
                <option value="">No suppliers available</option>
              ) : (
                suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company || s.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              disabled={lowStockItems.length === 0 || submitting || suppliers.length === 0}
              onClick={() => void handleGenerateReorderPo()}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-4 h-4 text-[#E5C158]" />
              Generate Stock Order
            </button>
          </div>
        </div>

        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="px-4 py-3">Include</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold text-end">Current Stock</th>
                  <th className="px-4 py-3 font-semibold text-end">Min Alert</th>
                  <th className="px-4 py-3 font-semibold text-end">Reorder Qty</th>
                  <th className="px-4 py-3 font-semibold text-end">Est. Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {lowStockItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-emerald-600 font-semibold">
                      All products are currently stocked above alert thresholds.
                    </td>
                  </tr>
                ) : (
                  lowStockItems.map((p) => {
                    const qty = getSuggestedQty(p);
                    const checked = selectedIds[p.id] !== false;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => setSelectedIds((prev) => ({ ...prev, [p.id]: e.target.checked }))}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{p.name}</p>
                          <p className="font-mono text-[10px] text-slate-400">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-end font-mono font-bold text-rose-600">
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {p.stockQuantity} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end font-mono">{p.minStockAlert}</td>
                        <td className="px-4 py-3 text-end">
                          <input
                            type="number"
                            min="1"
                            value={qty}
                            onChange={(e) =>
                              setReorderQtys((prev) => ({ ...prev, [p.id]: Math.max(1, Number(e.target.value)) }))
                            }
                            className="w-20 text-end font-mono px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14]"
                          />
                        </td>
                        <td className="px-4 py-3 text-end font-mono font-bold">
                          {formatPKR(qty * p.purchasePrice, settings.currency)}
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
    );
  }

  return (
    <div className="space-y-5">
      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center shadow-md">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">Pending Stock Orders (PO Queue)</h3>
            <p className="text-xs text-slate-500">
              Ordered shipments awaiting delivery. Mark received to add items directly into inventory.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          {orderedPurchases.length} Pending Order(s)
        </span>
      </div>

      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">PO #</th>
                <th className="px-4 py-3 font-semibold">Supplier</th>
                <th className="px-4 py-3 font-semibold">Ordered Date</th>
                <th className="px-4 py-3 font-semibold text-end">Items</th>
                <th className="px-4 py-3 font-semibold text-end">Total Value</th>
                <th className="px-4 py-3 font-semibold text-end">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {orderedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    <Truck className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No open stock orders pending delivery. Generate one from Reorder Stock or Purchases.
                  </td>
                </tr>
              ) : (
                orderedPurchases.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold">{po.poNumber}</td>
                    <td className="px-4 py-3 font-semibold">{po.supplierName}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {formatDateTimeKarachi(po.occurredAt, settings.timezone)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono">{po.items.length}</td>
                    <td className="px-4 py-3 text-end font-mono font-bold">
                      {formatPKR(po.grandTotal, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => void receivePurchaseOrder(po, 0)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Receive Stock Into Inventory
                      </button>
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
