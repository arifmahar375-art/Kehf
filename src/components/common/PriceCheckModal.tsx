import React, { useMemo, useState } from 'react';
import { Barcode, Package, Search, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR } from '../../utils/formatters.ts';

interface PriceCheckModalProps {
  onClose: () => void;
  onAddToPos?: () => void;
}

export const PriceCheckModal: React.FC<PriceCheckModalProps> = ({ onClose, onAddToPos }) => {
  const { products, settings, can } = useErp();
  const [query, setQuery] = useState('');

  const showCost = can('inventory', 'edit');
  const curr = settings.currency || 'PKR';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.filter((p) => p.active !== false).slice(0, 12);
    return products
      .filter(
        (p) =>
          p.active !== false &&
          (p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q))
      )
      .slice(0, 20);
  }, [products, query]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-5 print:hidden">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
        <div className="px-5 py-4 bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Barcode className="w-5 h-5 text-[#E5C158]" />
            <div>
              <h3 className="font-display text-sm font-bold">Instant Price &amp; Stock Check</h3>
              <p className="text-[11px] text-emerald-100/80">
                Scan barcode or search item name / SKU for instant counter lookup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close Price Check"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Scan barcode or type product name / SKU..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {matches.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No product matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            matches.map((p) => (
              <div
                key={p.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4 text-[#0C3B2E] dark:text-[#E5C158]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.name}</p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {p.sku} · {p.barcode} · {p.categoryName}
                      {p.expiryDate ? ` · Exp ${p.expiryDate}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-right shrink-0">
                  <div>
                    <p className="text-[10px] text-slate-500">In Stock</p>
                    <p
                      className={`text-xs font-mono font-bold tabular-nums ${
                        p.stockQuantity <= 0
                          ? 'text-rose-600'
                          : p.stockQuantity <= p.minStockAlert
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {p.stockQuantity} {p.unit}
                    </p>
                  </div>
                  {showCost && (
                    <div>
                      <p className="text-[10px] text-slate-500">Purchase</p>
                      <p className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatPKR(p.purchasePrice, curr)}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] text-slate-500">Wholesale</p>
                    <p className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {formatPKR(p.wholesalePrice, curr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Retail Price</p>
                    <p className="text-sm font-mono font-extrabold text-[#0C3B2E] dark:text-[#E5C158] tabular-nums">
                      {formatPKR(p.retailPrice, curr)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {onAddToPos && (
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1018] flex items-center justify-between text-xs shrink-0">
            <span className="text-slate-500">
              {showCost ? 'Purchase cost visible (Admin/Inventory access)' : 'Cost price hidden for counter role'}
            </span>
            <button
              type="button"
              onClick={() => {
                onAddToPos();
                onClose();
              }}
              className="rounded-lg bg-[#E5B84B] px-4 py-2 font-bold text-[#0A291F] hover:bg-[#d8ab3e] cursor-pointer"
            >
              + Open New Bill
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
