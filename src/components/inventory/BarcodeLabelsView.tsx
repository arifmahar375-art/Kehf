import React, { useMemo, useState } from 'react';
import { Barcode, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR } from '../../utils/formatters.ts';
import { BarcodeSvg } from '../common/BarcodeSvg.tsx';

export const BarcodeLabelsView: React.FC = () => {
  const { products, settings } = useErp();
  const [search, setSearch] = useState('');
  const [showPrice, setShowPrice] = useState(true);
  const [showSku, setShowSku] = useState(true);
  const [labelMode, setLabelMode] = useState<'a4_grid' | 'thermal'>('a4_grid');
  const [queue, setQueue] = useState<{ productId: string; count: number }[]>(() =>
    products.slice(0, 4).map((p) => ({ productId: p.id, count: 4 }))
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
    );
  }, [products, search]);

  const addToPrintQueue = (productId: string) => {
    setQueue((prev) => {
      const existing = prev.find((q) => q.productId === productId);
      if (existing) {
        return prev.map((q) => (q.productId === productId ? { ...q, count: q.count + 4 } : q));
      }
      return [...prev, { productId, count: 4 }];
    });
  };

  const expandedLabels = useMemo(() => {
    const list: { key: string; product: (typeof products)[number] }[] = [];
    for (const item of queue) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) continue;
      for (let i = 0; i < Math.min(120, Math.max(1, item.count)); i++) {
        list.push({ key: `${prod.id}_${i}`, product: prod });
      }
    }
    return list;
  }, [queue, products]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Selection & Options */}
      <div className="xl:col-span-5 space-y-4 print:hidden">
        <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Barcode className="w-5 h-5 text-emerald-500" />
              <h3 className="text-sm font-bold">Barcode Label Generator</h3>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={expandedLabels.length === 0}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-[#0C3B2E] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5 text-[#E5C158]" />
              Print ({expandedLabels.length})
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setLabelMode('a4_grid')}
              className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                labelMode === 'a4_grid' ? 'bg-[#0C3B2E] text-white border-[#C6A24B]' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              A4 Multi-Sticker Grid
            </button>
            <button
              type="button"
              onClick={() => setLabelMode('thermal')}
              className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                labelMode === 'thermal' ? 'bg-[#0C3B2E] text-white border-[#C6A24B]' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              Thermal Roll (50&times;25mm)
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
              Show Retail Price
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showSku} onChange={(e) => setShowSku(e.target.checked)} />
              Show SKU &amp; Unit
            </label>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products to add labels..."
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] text-xs"
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {filteredProducts.map((p) => (
              <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{p.name}</p>
                  <p className="font-mono text-[10px] text-slate-400">{p.sku} · {p.barcode}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addToPrintQueue(p.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold hover:bg-[#0C3B2E] hover:text-white cursor-pointer shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
            ))}
          </div>

          {queue.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <p className="font-bold">Label Quantities</p>
              {queue.map((qItem) => {
                const p = products.find((x) => x.id === qItem.productId);
                if (!p) return null;
                return (
                  <div key={qItem.productId} className="flex items-center justify-between gap-2">
                    <span className="truncate flex-1">{p.name}</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={qItem.count}
                      onChange={(e) =>
                        setQueue((prev) =>
                          prev.map((x) =>
                            x.productId === qItem.productId ? { ...x, count: Math.max(1, Number(e.target.value)) } : x
                          )
                        )
                      }
                      className="w-16 text-center font-mono px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14]"
                    />
                    <button
                      type="button"
                      onClick={() => setQueue((prev) => prev.filter((x) => x.productId !== qItem.productId))}
                      className="text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Printable Sheet Preview */}
      <div className="xl:col-span-7">
        <div
          className={`rounded-2xl bg-white text-slate-900 border border-slate-200 p-5 shadow-md ${
            labelMode === 'thermal' ? 'max-w-xs mx-auto grid grid-cols-1 gap-3' : 'grid grid-cols-2 sm:grid-cols-3 gap-3'
          }`}
        >
          {expandedLabels.length === 0 ? (
            <div className="col-span-full py-16 text-center text-slate-400 text-xs">
              Add products from the left panel to preview printable barcode stickers.
            </div>
          ) : (
            expandedLabels.map(({ key, product }) => (
              <div
                key={key}
                className="border border-dashed border-slate-300 rounded-lg p-2.5 flex flex-col items-center text-center bg-white"
              >
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{settings.businessName}</p>
                <p className="text-[11px] font-bold leading-tight line-clamp-1 mt-0.5">{product.name}</p>
                <div className="my-1 max-w-full overflow-hidden">
                  <BarcodeSvg value={product.barcode || product.sku} />
                </div>
                <div className="flex items-center justify-between w-full text-[10px] px-1">
                  {showSku ? <span className="font-mono text-slate-500">{product.sku}</span> : <span />}
                  {showPrice && (
                    <span className="font-mono font-extrabold text-slate-900">
                      {formatPKR(product.retailPrice, settings.currency)}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
