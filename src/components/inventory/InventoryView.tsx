import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  Camera,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import type { Product, StockMovementType } from '../../types/erp.ts';
import { BarcodeSvg } from '../common/BarcodeSvg.tsx';
import { compressImageFileToDataUrl } from '../../lib/localMedia.ts';
import { CATALOG_PACKS, type CatalogPackId } from '../../lib/catalogPacks.ts';

export const InventoryView: React.FC<{ initialTab?: 'catalog' | 'alerts' | 'expiry' | 'movements' | 'taxonomy' }> = ({
  initialTab = 'catalog',
}) => {
  const {
    products,
    categories,
    brands,
    units,
    stockMovements,
    settings,
    can,
    upsertProduct,
    deleteProduct,
    adjustStock,
    addCategory,
    addBrand,
    addUnit,
    notifyToast,
    mediaMap,
    saveProductPhoto,
    seedPack,
  } = useErp();

  const [tab, setTab] = useState<'catalog' | 'alerts' | 'expiry' | 'movements' | 'taxonomy'>(initialTab);
  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [showProductModal, setShowProductModal] = useState(false);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState<string | null>(null);
  const camInputRef = useRef<HTMLInputElement>(null);
  const galInputRef = useRef<HTMLInputElement>(null);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<StockMovementType>('adjustment');
  const [adjustQty, setAdjustQty] = useState<string>('0');
  const [adjustNotes, setAdjustNotes] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newBrandName, setNewBrandName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitCode, setNewUnitCode] = useState('');

  const canCreate = can('inventory', 'create');
  const canEdit = can('inventory', 'edit');
  const canDelete = can('inventory', 'delete');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (tab === 'alerts' && p.stockQuantity > p.minStockAlert) return false;
      if (tab === 'expiry' && !p.expiryDate) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
    if (tab === 'expiry') {
      return [...list].sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
    }
    return list;
  }, [products, search, catFilter, tab]);

  const totalValuation = useMemo(
    () => products.reduce((a, p) => a + Math.max(0, p.stockQuantity) * p.purchasePrice, 0),
    [products]
  );

  const openNewProduct = () => {
    const cat = categories[0];
    const randCode = String(Math.floor(100000000000 + Math.random() * 899999999999));
    setEditing({
      name: '',
      sku: `KT-${Math.floor(1000 + Math.random() * 9000)}`,
      barcode: randCode,
      categoryId: cat?.id || 'cat_grains',
      categoryName: cat?.name || 'General',
      brandName: '',
      unit: 'Pcs',
      purchasePrice: 0,
      retailPrice: 0,
      wholesalePrice: 0,
      taxRate: settings.defaultTaxRate || 0,
      stockQuantity: 0,
      minStockAlert: 10,
      maxStockLimit: 500,
      variation: '',
      batchNumber: '',
      expiryDate: '',
      active: true,
    });
    setPendingPhotoUrl(null);
    setShowProductModal(true);
  };

  const handleProductPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFileToDataUrl(file, 360, 0.8);
      setPendingPhotoUrl(url);
    } catch {
      notifyToast('error', 'Image Error', 'Could not load selected image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name?.trim() || !editing.sku?.trim()) return;
    const cat = categories.find((c) => c.id === editing.categoryId);
    const saved = await upsertProduct({
      id: editing.id,
      name: editing.name.trim(),
      sku: editing.sku.trim(),
      barcode: editing.barcode?.trim() || editing.sku.trim(),
      categoryId: editing.categoryId || 'cat_grains',
      categoryName: cat?.name || editing.categoryName || 'General',
      brandId: editing.brandId,
      brandName: editing.brandName?.trim() || undefined,
      unit: editing.unit?.trim() || 'Pcs',
      purchasePrice: Number(editing.purchasePrice) || 0,
      retailPrice: Number(editing.retailPrice) || 0,
      wholesalePrice: Number(editing.wholesalePrice) || 0,
      taxRate: Number(editing.taxRate) || 0,
      stockQuantity: Number(editing.stockQuantity) || 0,
      minStockAlert: Number(editing.minStockAlert) || 0,
      maxStockLimit: Number(editing.maxStockLimit) || 500,
      variation: editing.variation?.trim() || undefined,
      batchNumber: editing.batchNumber?.trim() || undefined,
      expiryDate: editing.expiryDate?.trim() || undefined,
      active: editing.active !== false,
    });
    if (pendingPhotoUrl) {
      await saveProductPhoto(saved.id, pendingPhotoUrl);
    }
    setShowProductModal(false);
    setEditing(null);
    setPendingPhotoUrl(null);
    notifyToast('success', 'Product Saved', `${saved.name} updated in catalog.`);
  };

  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const raw = Number(adjustQty) || 0;
    let delta = raw;
    if (adjustType === 'physical_count') {
      delta = raw - adjustTarget.stockQuantity;
    } else if (adjustType === 'damaged' && raw > 0) {
      delta = -raw;
    }
    await adjustStock({
      product: adjustTarget,
      type: adjustType,
      quantityChange: delta,
      notes: adjustNotes.trim() || `${adjustType} recorded`,
    });
    setAdjustTarget(null);
    setAdjustQty('0');
    setAdjustNotes('');
    notifyToast('success', 'Stock Updated', `Inventory adjusted for ${adjustTarget.name}.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#131C28] p-1 overflow-x-auto">
          {(
            [
              { id: 'catalog', label: `All Products (${products.length})` },
              { id: 'alerts', label: `Low Stock (${products.filter((p) => p.stockQuantity <= p.minStockAlert).length})` },
              { id: 'expiry', label: `Expiry Watch (${products.filter((p) => Boolean(p.expiryDate)).length})` },
              { id: 'movements', label: 'Stock History' },
              { id: 'taxonomy', label: 'Categories & Units' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-[#0C3B2E] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-right hidden sm:block">
            <p className="text-[11px] text-slate-500">Inventory Valuation</p>
            <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
              {formatPKR(totalValuation, settings.currency)}
            </p>
          </div>
          {canCreate && (
            <>
              <select
                aria-label="Load starter business catalog pack"
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value as CatalogPackId | '';
                  if (!val) return;
                  e.target.value = '';
                  void seedPack(val);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C28] px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <option value="">+ Load Store Pack...</option>
                {CATALOG_PACKS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125240] transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </button>
            </>
          )}
        </div>
      </div>

      {/* Catalog / Alerts / Expiry View */}
      {(tab === 'catalog' || tab === 'alerts' || tab === 'expiry') && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, SKU, or barcode..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Product / SKU</th>
                  <th className="px-4 py-3 font-medium">Category &amp; Batch</th>
                  {canEdit && <th className="px-4 py-3 font-medium text-right">Purchase</th>}
                  <th className="px-4 py-3 font-medium text-right">Retail</th>
                  <th className="px-4 py-3 font-medium text-right">Wholesale</th>
                  <th className="px-4 py-3 font-medium text-right">Stock</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                      {tab === 'expiry'
                        ? 'No products with expiry dates recorded yet. Edit a product or load the Pharmacy pack to track expiry dates.'
                        : 'No products match the current filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const low = p.stockQuantity <= p.minStockAlert;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {mediaMap[`prod_${p.id}`] && (
                              <img
                                src={mediaMap[`prod_${p.id}`]}
                                alt={p.name}
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            )}
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">{p.name}</p>
                              <p className="font-mono text-[11px] text-slate-400">
                                {p.sku} &middot; {p.barcode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          <p>{p.categoryName}</p>
                          <p className="text-[11px] text-slate-400">
                            {p.brandName || 'Standard'} {p.batchNumber ? `· Batch ${p.batchNumber}` : ''} {p.expiryDate ? `· Exp ${p.expiryDate}` : ''}
                          </p>
                        </td>
                        {canEdit && (
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatPKR(p.purchasePrice, settings.currency)}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatPKR(p.retailPrice, settings.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatPKR(p.wholesalePrice, settings.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              p.stockQuantity <= 0
                                ? 'text-red-600 dark:text-red-400'
                                : low
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {low && <AlertTriangle className="h-3 w-3" />}
                            {p.stockQuantity} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  title="Adjust / Count Stock"
                                  onClick={() => {
                                    setAdjustTarget(p);
                                    setAdjustType('adjustment');
                                    setAdjustQty('0');
                                  }}
                                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                >
                                  <ArrowLeftRight className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Edit Product"
                                  onClick={() => {
                                    setEditing(p);
                                    setPendingPhotoUrl(mediaMap[`prod_${p.id}`] ?? null);
                                    setShowProductModal(true);
                                  }}
                                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                title="Delete Product"
                                onClick={() => void deleteProduct(p.id)}
                                className="rounded p-1.5 text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Movement History */}
      {tab === 'movements' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Change</th>
                  <th className="px-4 py-3 font-medium text-right">New Qty</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {stockMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No stock movements logged yet.
                    </td>
                  </tr>
                ) : (
                  [...stockMovements]
                    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
                    .map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-500">
                          {formatDateTimeKarachi(m.occurredAt, settings.timezone)}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">{m.productName}</td>
                        <td className="px-4 py-2.5 capitalize">{m.type.replace('_', ' ')}</td>
                        <td className={`px-4 py-2.5 text-right font-mono font-bold ${m.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{m.newQty}</td>
                        <td className="px-4 py-2.5 text-slate-500">{m.notes || '—'}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Categories, Brands & Units */}
      {tab === 'taxonomy' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold">Product Categories</h3>
            {canCreate && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCatName.trim()) return;
                  await addCategory(newCatName.trim());
                  setNewCatName('');
                }}
                className="flex gap-2"
              >
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                  Add
                </button>
              </form>
            )}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {categories.map((c) => (
                <li key={c.id} className="py-2.5 flex justify-between">
                  <span className="font-medium">{c.name}</span>
                  <span className="font-mono text-slate-400">
                    {products.filter((p) => p.categoryId === c.id).length} items
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold">Product Brands</h3>
            {canCreate && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newBrandName.trim()) return;
                  await addBrand(newBrandName.trim());
                  setNewBrandName('');
                }}
                className="flex gap-2"
              >
                <input
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="New brand name..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                  Add
                </button>
              </form>
            )}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {brands.length === 0 ? (
                <li className="py-4 text-slate-500">No custom brands created yet.</li>
              ) : (
                brands.map((b) => (
                  <li key={b.id} className="py-2.5 font-medium">
                    {b.name}
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold">Measurement Units</h3>
            {canCreate && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newUnitName.trim()) return;
                  await addUnit(newUnitName.trim(), newUnitCode.trim() || newUnitName.trim());
                  setNewUnitName('');
                  setNewUnitCode('');
                }}
                className="flex gap-2"
              >
                <input
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="Unit (e.g. Carton)"
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 text-xs"
                />
                <input
                  value={newUnitCode}
                  onChange={(e) => setNewUnitCode(e.target.value)}
                  placeholder="Code (Ctn)"
                  className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 text-xs font-mono"
                />
                <button type="submit" className="rounded-lg bg-[#0C3B2E] px-3 py-2 text-xs font-semibold text-white cursor-pointer">
                  Add
                </button>
              </form>
            )}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {units.map((u) => (
                <li key={u.id} className="py-2.5 flex justify-between">
                  <span className="font-medium">{u.name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{u.shortCode}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {showProductModal && editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveProduct(e)}
            className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 shadow-xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editing.id ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button type="button" onClick={() => setShowProductModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name ?? ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">SKU *</label>
                <input
                  required
                  value={editing.sku ?? ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Barcode</label>
                <div className="flex gap-1.5">
                  <input
                    value={editing.barcode ?? ''}
                    onChange={(e) => setEditing({ ...editing, barcode: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        barcode: String(Math.floor(100000000000 + Math.random() * 899999999999)),
                      })
                    }
                    title="Generate Barcode"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Barcode className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Category</label>
                <select
                  value={editing.categoryId ?? ''}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Brand / Manufacturer</label>
                <input
                  value={editing.brandName ?? ''}
                  onChange={(e) => setEditing({ ...editing, brandName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Purchase Price (PKR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editing.purchasePrice ?? 0}
                  onChange={(e) => setEditing({ ...editing, purchasePrice: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Retail Price (PKR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editing.retailPrice ?? 0}
                  onChange={(e) => setEditing({ ...editing, retailPrice: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Wholesale Price (PKR)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editing.wholesalePrice ?? 0}
                  onChange={(e) => setEditing({ ...editing, wholesalePrice: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={editing.taxRate ?? 0}
                  onChange={(e) => setEditing({ ...editing, taxRate: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Current Stock Qty</label>
                <input
                  type="number"
                  step="1"
                  value={editing.stockQuantity ?? 0}
                  onChange={(e) => setEditing({ ...editing, stockQuantity: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Unit (Bag, Kg, Pcs, Box)</label>
                <input
                  value={editing.unit ?? 'Pcs'}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Min Stock Alert</label>
                <input
                  type="number"
                  min="0"
                  value={editing.minStockAlert ?? 10}
                  onChange={(e) => setEditing({ ...editing, minStockAlert: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Max Stock Limit</label>
                <input
                  type="number"
                  min="0"
                  value={editing.maxStockLimit ?? 500}
                  onChange={(e) => setEditing({ ...editing, maxStockLimit: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Variation / Pack Size</label>
                <input
                  value={editing.variation ?? ''}
                  onChange={(e) => setEditing({ ...editing, variation: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Batch &amp; Expiry (DD-MM-YYYY)</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    placeholder="Batch #"
                    value={editing.batchNumber ?? ''}
                    onChange={(e) => setEditing({ ...editing, batchNumber: e.target.value })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 font-mono"
                  />
                  <input
                    placeholder="DD-MM-YYYY"
                    value={editing.expiryDate ?? ''}
                    onChange={(e) => setEditing({ ...editing, expiryDate: e.target.value })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090E14] p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {pendingPhotoUrl ? (
                  <img
                    src={pendingPhotoUrl}
                    alt="Product thumbnail"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-300 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                )}
                <div className="text-xs">
                  <p className="font-semibold">Product Photo (Camera / Gallery)</p>
                  <p className="text-[11px] text-slate-500">Shown on POS product cards</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => camInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#E5C158]" />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => galInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6A24B] px-3 py-1.5 text-xs font-semibold text-[#090E14] cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Gallery
                </button>
                <input
                  ref={camInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleProductPhotoPick(e)}
                  className="hidden"
                />
                <input
                  ref={galInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleProductPhotoPick(e)}
                  className="hidden"
                />
              </div>
            </div>

            {editing.barcode && (
              <div className="rounded-lg bg-slate-50 dark:bg-[#090E14] p-3 flex justify-center border border-slate-200 dark:border-slate-800">
                <BarcodeSvg value={editing.barcode} />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0C3B2E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleStockAdjustment(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Stock Adjustment &mdash; {adjustTarget.name}</h3>
              <button type="button" onClick={() => setAdjustTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Current Stock: <strong className="font-mono">{adjustTarget.stockQuantity} {adjustTarget.unit}</strong>
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Operation Type</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as StockMovementType)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="adjustment">Manual Adjustment (+/-)</option>
                  <option value="physical_count">Physical Stock Count (Set Exact Qty)</option>
                  <option value="damaged">Damaged / Spoiled Stock (Deduct)</option>
                  <option value="transfer">Warehouse Transfer (+/-)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {adjustType === 'physical_count' ? 'Counted Physical Quantity' : 'Quantity Change'}
                </label>
                <input
                  type="number"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Reason / Notes</label>
                <input
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Audit note or transfer destination..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Apply Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
