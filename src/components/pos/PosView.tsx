import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  Clock,
  CreditCard,
  Image as ImageIcon,
  Minus,
  Pause,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Banknote,
  Building2,
  Split,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi, formatPKR, generateInvoiceNumber } from '../../utils/formatters.ts';
import type { PaymentBreakdown, PaymentMethod, Product, Sale, SaleItem } from '../../types/erp.ts';
import { InvoiceModal } from '../invoice/InvoiceModal.tsx';
import { CameraGalleryModal } from './CameraGalleryModal.tsx';
import { playPosBeep } from '../../lib/localMedia.ts';
import { getHardwareConfig } from '../../lib/hardwareConfig.ts';

interface PosViewProps {
  resumedSale: Sale | null;
  onClearResumed: () => void;
}

export const PosView: React.FC<PosViewProps> = ({ resumedSale, onClearResumed }) => {
  const {
    products,
    categories,
    customers,
    sales,
    settings,
    can,
    completeSale,
    upsertCustomer,
    notifyToast,
    mediaMap,
    saveProductPhoto,
    saveSaleAttachment,
    t,
  } = useErp();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [priceTier, setPriceTier] = useState<'retail' | 'wholesale'>('retail');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('walkin');
  const [cartDiscMode, setCartDiscMode] = useState<'pkr' | 'pct'>('pkr');
  const [cartDiscInput, setCartDiscInput] = useState<string>('');
  const [itemDiscModes, setItemDiscModes] = useState<Record<string, 'pkr' | 'pct'>>({});
  const [itemDiscRaw, setItemDiscRaw] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountTendered, setAmountTendered] = useState<string>('');
  const [splitCash, setSplitCash] = useState<string>('');
  const [splitBank, setSplitBank] = useState<string>('');
  const [splitCard, setSplitCard] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const [showHeldDrawer, setShowHeldDrawer] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [invoiceSale, setInvoiceSale] = useState<Sale | null>(null);
  const [activeHeldId, setActiveHeldId] = useState<string | undefined>(undefined);
  const [mediaModalTab, setMediaModalTab] = useState<'camera' | 'gallery' | null>(null);
  const [attachedPhotoUrl, setAttachedPhotoUrl] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getHardwareConfig().scannerBeepEnabled);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const canEditPrice = can('pos', 'edit');

  const round2 = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
  const parseDec = (raw: string | undefined): number => {
    const n = parseFloat(raw || '');
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const cleanDecStr = (val: string): string =>
    val.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

  useEffect(() => {
    if (resumedSale) {
      setCart(resumedSale.items);
      setSelectedCustomerId(resumedSale.customerId || 'walkin');
      const itemDiscs = resumedSale.items.reduce((acc, i) => acc + i.discountAmount, 0);
      setCartDiscMode('pkr');
      const remBillDisc = Math.max(0, round2((resumedSale.discountTotal || 0) - itemDiscs));
      setCartDiscInput(remBillDisc > 0 ? String(remBillDisc) : '');
      const modes: Record<string, 'pkr' | 'pct'> = {};
      const raws: Record<string, string> = {};
      for (const it of resumedSale.items) {
        modes[it.productId] = 'pkr';
        raws[it.productId] = it.discountAmount > 0 ? String(it.discountAmount) : '';
      }
      setItemDiscModes(modes);
      setItemDiscRaw(raws);
      setNotes(resumedSale.notes || '');
      setActiveHeldId(resumedSale.id);
      if (mediaMap[`sale_${resumedSale.id}`]) {
        setAttachedPhotoUrl(mediaMap[`sale_${resumedSale.id}`]);
      }
      onClearResumed();
    }
  }, [resumedSale, onClearResumed, mediaMap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0) void handleCheckout('held');
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (cart.length > 0) void handleCheckout('completed');
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearch('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const heldOrders = useMemo(
    () => sales.filter((s) => s.status === 'held').sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [sales]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedCategory]);

  const addToCart = (product: Product) => {
    if (soundEnabled) playPosBeep(true);
    const basePrice = priceTier === 'wholesale' ? product.wholesalePrice : product.retailPrice;
    const taxRate = product.taxRate ?? settings.defaultTaxRate ?? 0;

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const cur = next[idx];
        const qty = cur.quantity + 1;
        const gross = round2(qty * cur.unitPrice);
        const mode = itemDiscModes[product.id] ?? 'pkr';
        const rawDisc = itemDiscRaw[product.id] !== undefined ? parseDec(itemDiscRaw[product.id]) : cur.discountAmount;
        const discountAmount =
          mode === 'pct'
            ? round2((gross * Math.min(100, Math.max(0, rawDisc))) / 100)
            : Math.min(gross, Math.max(0, round2(cur.discountAmount)));
        const net = Math.max(0, round2(gross - discountAmount));
        const taxAmount = round2((net * taxRate) / 100);
        next[idx] = {
          ...cur,
          quantity: qty,
          discountAmount,
          taxAmount,
          lineTotal: round2(net + taxAmount),
        };
        return next;
      }
      const taxAmount = round2((basePrice * taxRate) / 100);
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          unit: product.unit,
          quantity: 1,
          unitPrice: basePrice,
          purchasePrice: product.purchasePrice,
          discountAmount: 0,
          taxRate,
          taxAmount,
          lineTotal: round2(basePrice + taxAmount),
        },
      ];
    });
  };

  const handleBarcodeMatch = (code: string): boolean => {
    const q = code.trim().toLowerCase();
    const exact = products.find(
      (p) => p.active && (p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q)
    );
    if (exact) {
      addToCart(exact);
      notifyToast('success', 'Barcode Matched', `Added ${exact.name} to cart.`);
      return true;
    }
    return false;
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      const q = search.trim().toLowerCase();
      const exact = products.find(
        (p) => p.active && (p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q)
      );
      if (exact) {
        e.preventDefault();
        addToCart(exact);
        setSearch('');
      } else if (filteredProducts.length === 1) {
        e.preventDefault();
        addToCart(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const updateCartItem = (idx: number, patch: Partial<SaleItem>, overrideMode?: 'pkr' | 'pct', overrideRaw?: number) => {
    setCart((prev) => {
      const next = [...prev];
      const existing = next[idx];
      if (!existing) return prev;
      const item = { ...existing, ...patch };
      if (item.quantity <= 0) {
        next.splice(idx, 1);
        return next;
      }
      const gross = round2(item.quantity * item.unitPrice);
      const mode = overrideMode ?? itemDiscModes[item.productId] ?? 'pkr';
      const rawVal =
        overrideRaw !== undefined
          ? overrideRaw
          : patch.discountAmount !== undefined
          ? patch.discountAmount
          : itemDiscRaw[item.productId] !== undefined
          ? parseDec(itemDiscRaw[item.productId])
          : item.discountAmount;
      const discountAmount =
        mode === 'pct'
          ? round2((gross * Math.min(100, Math.max(0, rawVal))) / 100)
          : Math.min(gross, Math.max(0, round2(rawVal)));
      item.discountAmount = discountAmount;
      const net = Math.max(0, round2(gross - discountAmount));
      const taxAmount = round2((net * (item.taxRate || 0)) / 100);
      item.taxAmount = taxAmount;
      item.lineTotal = round2(net + taxAmount);
      next[idx] = item;
      return next;
    });
  };

  const handleToggleItemDiscMode = (idx: number, item: SaleItem, nextMode: 'pkr' | 'pct') => {
    const gross = round2(item.quantity * item.unitPrice);
    const curMode = itemDiscModes[item.productId] ?? 'pkr';
    if (curMode === nextMode) return;
    const nextNum =
      nextMode === 'pct'
        ? gross > 0
          ? round2((item.discountAmount / gross) * 100)
          : 0
        : item.discountAmount;
    setItemDiscModes((p) => ({ ...p, [item.productId]: nextMode }));
    setItemDiscRaw((p) => ({ ...p, [item.productId]: nextNum > 0 ? String(nextNum) : '' }));
    updateCartItem(idx, {}, nextMode, nextNum);
  };

  const handleItemDiscInputChange = (idx: number, item: SaleItem, rawStr: string) => {
    const cleaned = cleanDecStr(rawStr);
    const mode = itemDiscModes[item.productId] ?? 'pkr';
    const gross = round2(item.quantity * item.unitPrice);
    const parsed = parseDec(cleaned);
    const clamped = mode === 'pct' ? Math.min(100, parsed) : Math.min(gross, parsed);
    setItemDiscRaw((p) => ({ ...p, [item.productId]: cleaned }));
    updateCartItem(idx, {}, mode, clamped);
  };

  const totals = useMemo(() => {
    const subtotal = round2(cart.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0));
    const itemDiscounts = round2(cart.reduce((acc, i) => acc + i.discountAmount, 0));
    const netAfterItemDisc = Math.max(0, round2(subtotal - itemDiscounts));
    const rawTaxTotal = round2(cart.reduce((acc, i) => acc + i.taxAmount, 0));

    const parsedBillInput = parseDec(cartDiscInput);
    const billDiscountPKR =
      cartDiscMode === 'pct'
        ? round2((netAfterItemDisc * Math.min(100, Math.max(0, parsedBillInput))) / 100)
        : Math.min(netAfterItemDisc, Math.max(0, round2(parsedBillInput)));

    const taxFactor = netAfterItemDisc > 0 ? Math.max(0, netAfterItemDisc - billDiscountPKR) / netAfterItemDisc : 1;
    const taxTotal = round2(rawTaxTotal * taxFactor);
    const discountTotal = round2(itemDiscounts + billDiscountPKR);
    const grandTotal = Math.max(0, round2(subtotal - discountTotal + taxTotal));
    return { subtotal, itemDiscounts, billDiscountPKR, netAfterItemDisc, discountTotal, taxTotal, grandTotal };
  }, [cart, cartDiscMode, cartDiscInput]);

  const handleToggleCartDiscMode = (nextMode: 'pkr' | 'pct') => {
    if (nextMode === cartDiscMode) return;
    if (nextMode === 'pct') {
      const pct = totals.netAfterItemDisc > 0 ? round2((totals.billDiscountPKR / totals.netAfterItemDisc) * 100) : 0;
      const clampedPct = Math.min(100, Math.max(0, pct));
      setCartDiscInput(clampedPct > 0 ? String(clampedPct) : '');
    } else {
      setCartDiscInput(totals.billDiscountPKR > 0 ? String(totals.billDiscountPKR) : '');
    }
    setCartDiscMode(nextMode);
  };

  const effectiveAmountPaid = useMemo(() => {
    if (paymentMethod === 'credit') return 0;
    if (paymentMethod === 'split') {
      const splitSum = (Number(splitCash) || 0) + (Number(splitBank) || 0) + (Number(splitCard) || 0);
      return Math.min(totals.grandTotal, Math.max(0, round2(splitSum)));
    }
    if (amountTendered.trim() === '') return totals.grandTotal;
    return Math.min(totals.grandTotal, Math.max(0, round2(Number(amountTendered) || 0)));
  }, [paymentMethod, splitCash, splitBank, splitCard, amountTendered, totals.grandTotal]);

  const changeDue = useMemo(() => {
    if (paymentMethod !== 'cash' || amountTendered.trim() === '') return 0;
    return Math.max(0, round2((Number(amountTendered) || 0) - totals.grandTotal));
  }, [paymentMethod, amountTendered, totals.grandTotal]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId),
    [customers, selectedCustomerId]
  );

  const handleCheckout = async (status: 'completed' | 'held') => {
    if (cart.length === 0) {
      notifyToast('warning', 'Empty Cart', 'Add at least one product before checking out.');
      return;
    }
    if (status === 'completed' && (paymentMethod === 'credit' || effectiveAmountPaid < totals.grandTotal)) {
      if (selectedCustomerId === 'walkin') {
        notifyToast('warning', 'Customer Required', 'Select or add a customer for credit or partial-payment sales.');
        return;
      }
      if (selectedCustomer) {
        const projected = selectedCustomer.outstandingBalance + (totals.grandTotal - effectiveAmountPaid);
        if (selectedCustomer.creditLimit > 0 && projected > selectedCustomer.creditLimit) {
          notifyToast(
            'warning',
            'Credit Limit Exceeded',
            `${selectedCustomer.name} credit limit is ${formatPKR(selectedCustomer.creditLimit)}.`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const breakdown: PaymentBreakdown | undefined =
        paymentMethod === 'split'
          ? {
              cash: Number(splitCash) || 0,
              bank_transfer: Number(splitBank) || 0,
              card: Number(splitCard) || 0,
              credit: Math.max(0, totals.grandTotal - effectiveAmountPaid),
            }
          : undefined;

      const sale = await completeSale({
        id: activeHeldId,
        invoiceNumber: generateInvoiceNumber('KT'),
        customerId: selectedCustomer?.id ?? 'walkin',
        customerName: selectedCustomer?.name ?? 'Walk-in Customer',
        items: cart,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        amountPaid: status === 'held' ? 0 : effectiveAmountPaid,
        paymentMethod,
        paymentBreakdown: breakdown,
        status,
        notes: notes.trim() || undefined,
      });

      if (attachedPhotoUrl) {
        await saveSaleAttachment(sale.id, attachedPhotoUrl);
      }

      setCart([]);
      setCartDiscMode('pkr');
      setCartDiscInput('');
      setItemDiscModes({});
      setItemDiscRaw({});
      setAmountTendered('');
      setSplitCash('');
      setSplitBank('');
      setSplitCard('');
      setNotes('');
      setAttachedPhotoUrl(null);
      setActiveHeldId(undefined);
      setSelectedCustomerId('walkin');

      if (status === 'held') {
        notifyToast('info', 'Order Held', `Order ${sale.invoiceNumber} saved to Held Orders.`);
      } else {
        setInvoiceSale(sale);
        notifyToast('success', 'Sale Completed', `Invoice ${sale.invoiceNumber} generated (${formatPKR(sale.grandTotal)}).`);
        if (getHardwareConfig().autoPrintAfterSale) {
          setTimeout(() => {
            window.print();
          }, 260);
        }
      }
    } catch (err) {
      notifyToast('error', 'Checkout Failed', err instanceof Error ? err.message : 'Unable to save sale.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const created = await upsertCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim() || 'N/A',
      address: newCustAddress.trim() || undefined,
      creditLimit: 50000,
    });
    setSelectedCustomerId(created.id);
    setNewCustName('');
    setNewCustPhone('');
    setNewCustAddress('');
    setShowAddCustomer(false);
    notifyToast('success', 'Customer Added', `${created.name} saved and selected.`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 7 Cols: Product Catalog */}
      <div className="lg:col-span-7 space-y-4">
        {/* Search + Camera + Gallery + Price Tier */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4 space-y-3 card-3d-surface">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t('searchPlaceholder')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] pl-9 pr-9 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0C3B2E]"
              />
              <Barcode className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            </div>

            {/* Camera & Gallery Buttons */}
            <button
              type="button"
              onClick={() => setMediaModalTab('camera')}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#16604b] px-3 py-2.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              title="Open POS Camera & Barcode Scanner"
            >
              <Camera className="h-4 w-4 text-[#E5C158]" />
              <span>{t('cameraBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMediaModalTab('gallery')}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C6A24B] to-[#dfba61] px-3 py-2.5 text-xs font-bold text-[#090E14] cursor-pointer whitespace-nowrap"
              title="Open Device Gallery"
            >
              <ImageIcon className="h-4 w-4" />
              <span>{t('galleryBtn')}</span>
            </button>

            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-[#090E14] p-1">
              <button
                type="button"
                onClick={() => setPriceTier('retail')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  priceTier === 'retail'
                    ? 'bg-[#0C3B2E] text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('retail')}
              </button>
              <button
                type="button"
                onClick={() => setPriceTier('wholesale')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  priceTier === 'wholesale'
                    ? 'bg-[#C6A24B] text-[#090E14]'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t('wholesale')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHeldDrawer(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5 text-[#C6A24B]" />
              {t('held')} ({heldOrders.length})
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              title={t('soundBeep')}
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-emerald-500" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          {/* Category Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {t('allItems')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* 3D Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-10 text-center text-xs text-slate-500 dark:text-slate-400 card-3d-surface">
            No matching products found. Add products in Inventory or clear your search filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {filteredProducts.map((p) => {
              const displayPrice = priceTier === 'wholesale' ? p.wholesalePrice : p.retailPrice;
              const outOfStock = p.stockQuantity <= 0;
              const photo = mediaMap[`prod_${p.id}`];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-3.5 hover:-translate-y-1 hover:border-[#C6A24B]/70 transition-all card-3d-surface flex flex-col justify-between min-h-[146px] cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] text-slate-400">{p.sku}</span>
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          outOfStock
                            ? 'text-rose-600 dark:text-rose-400'
                            : p.stockQuantity <= p.minStockAlert
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {p.stockQuantity} {p.unit}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-2.5">
                      {photo && (
                        <img
                          src={photo}
                          alt={p.name}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
                        />
                      )}
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-[#0C3B2E] dark:group-hover:text-[#E5C158]">
                          {p.name}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {p.categoryName} {p.variation ? `· ${p.variation}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-mono text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {formatPKR(displayPrice, settings.currency)}
                    </span>
                    <span className="rounded-lg bg-gradient-to-br from-[#0C3B2E] to-[#145945] p-1.5 text-white shadow-sm group-hover:scale-110 transition">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right 5 Cols: 3D Cart & Checkout Terminal */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4 sm:p-5 space-y-4 lg:sticky lg:top-20 card-3d-surface">
        {/* Customer Selector */}
        <div className="flex items-center gap-2">
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0C3B2E]"
          >
            <option value="walkin">{t('walkinCustomer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone}) · Bal: {formatPKR(c.outstandingBalance, settings.currency)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAddCustomer(true)}
            title="Add New Customer"
            className="rounded-xl border border-slate-300 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
          </button>
        </div>

        {/* Attached Photo Preview (Camera / Gallery) */}
        {attachedPhotoUrl && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C6A24B]/40 bg-amber-500/10 px-3 py-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={attachedPhotoUrl}
                alt="Sale slip"
                className="w-10 h-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
              />
              <div className="min-w-0">
                <p className="font-bold truncate">{t('attachedSlip')}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Saved locally with invoice</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedPhotoUrl(null)}
              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Cart Items */}
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <ShoppingCart className="h-6 w-6 mx-auto mb-2 opacity-50" />
              {t('emptyCartHint')}
            </div>
          ) : (
            cart.map((item, idx) => (
              <div key={item.productId} className="py-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {item.productName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {item.sku} &middot; {formatPKR(item.unitPrice, settings.currency)}/{item.unit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCartItem(idx, { quantity: 0 })}
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartItem(idx, { quantity: item.quantity - 1 })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity}
                      onChange={(e) => updateCartItem(idx, { quantity: Math.max(0, Number(e.target.value)) })}
                      className="w-12 text-center font-mono text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent py-1"
                    />
                    <button
                      type="button"
                      onClick={() => updateCartItem(idx, { quantity: item.quantity + 1 })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    {canEditPrice && (
                      <label className="flex items-center gap-1 text-slate-500">
                        Rate:
                        <input
                          type="number"
                          min="0"
                          value={item.unitPrice}
                          onChange={(e) => updateCartItem(idx, { unitPrice: Math.max(0, Number(e.target.value)) })}
                          className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-transparent px-1.5 py-0.5 font-mono text-right"
                        />
                      </label>
                    )}
                    <div className="flex items-center gap-1 text-slate-500">
                      <span>Disc:</span>
                      <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-[#090E14]">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={
                            itemDiscRaw[item.productId] !== undefined
                              ? itemDiscRaw[item.productId]
                              : item.discountAmount > 0
                              ? String(item.discountAmount)
                              : ''
                          }
                          onChange={(e) => handleItemDiscInputChange(idx, item, e.target.value)}
                          onBlur={() => {
                            const mode = itemDiscModes[item.productId] ?? 'pkr';
                            const gross = round2(item.quantity * item.unitPrice);
                            const v = parseDec(itemDiscRaw[item.productId]);
                            const clamped = mode === 'pct' ? Math.min(100, v) : Math.min(gross, v);
                            setItemDiscRaw((p) => ({
                              ...p,
                              [item.productId]: clamped > 0 ? String(clamped) : '',
                            }));
                          }}
                          placeholder="0"
                          className="w-16 bg-transparent px-1.5 py-0.5 font-mono text-right text-slate-900 dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleToggleItemDiscMode(idx, item, 'pkr')}
                          className={`px-1.5 py-0.5 text-[9px] font-bold cursor-pointer ${
                            (itemDiscModes[item.productId] ?? 'pkr') === 'pkr'
                              ? 'bg-[#0C3B2E] text-white'
                              : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          PKR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleItemDiscMode(idx, item, 'pct')}
                          className={`px-1.5 py-0.5 text-[9px] font-bold cursor-pointer ${
                            (itemDiscModes[item.productId] ?? 'pkr') === 'pct'
                              ? 'bg-[#C6A24B] text-[#090E14]'
                              : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          %
                        </button>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white min-w-[70px] text-right">
                      {formatPKR(item.lineTotal, settings.currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Cart Discount (% or PKR) & Summary */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">
              {cartDiscMode === 'pct'
                ? `Discount (% · -${formatPKR(totals.billDiscountPKR, settings.currency)})`
                : t('cartDiscount')}
            </span>
            <div className="flex items-center gap-1">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#090E14] p-0.5 border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleToggleCartDiscMode('pkr')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-lg cursor-pointer transition ${
                    cartDiscMode === 'pkr'
                      ? 'bg-[#0C3B2E] text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {settings.currency}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleCartDiscMode('pct')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-lg cursor-pointer transition ${
                    cartDiscMode === 'pct'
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
                value={cartDiscInput}
                onChange={(e) => setCartDiscInput(cleanDecStr(e.target.value))}
                onBlur={() => {
                  const parsed = parseDec(cartDiscInput);
                  if (parsed <= 0) {
                    setCartDiscInput('');
                    return;
                  }
                  const clamped =
                    cartDiscMode === 'pct'
                      ? Math.min(100, parsed)
                      : totals.netAfterItemDisc > 0
                      ? Math.min(totals.netAfterItemDisc, parsed)
                      : parsed;
                  setCartDiscInput(String(clamped));
                }}
                placeholder={cartDiscMode === 'pct' ? '0%' : '0'}
                className="w-24 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1 text-right font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>{t('subtotal')}</span>
            <span className="font-mono tabular-nums">{formatPKR(totals.subtotal, settings.currency)}</span>
          </div>
          {totals.discountTotal > 0 && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400">
              <span>{t('totalDiscount')}</span>
              <span className="font-mono tabular-nums">-{formatPKR(totals.discountTotal, settings.currency)}</span>
            </div>
          )}
          {totals.taxTotal > 0 && (
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{t('tax')}</span>
              <span className="font-mono tabular-nums">{formatPKR(totals.taxTotal, settings.currency)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline border-t border-slate-200 dark:border-slate-800 pt-2">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">{t('grandTotal')}</span>
            <span className="font-mono text-xl font-extrabold tabular-nums text-[#0C3B2E] dark:text-[#E5C158]">
              {formatPKR(totals.grandTotal, settings.currency)}
            </span>
          </div>
        </div>

        {/* Payment Method Tabs */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100 dark:bg-[#090E14] p-1">
            {(
              [
                { id: 'cash', label: t('pm_cash'), icon: Banknote },
                { id: 'bank_transfer', label: t('pm_bank'), icon: Building2 },
                { id: 'card', label: t('pm_card'), icon: CreditCard },
                { id: 'credit', label: t('pm_credit'), icon: Clock },
                { id: 'split', label: t('pm_split'), icon: Split },
              ] as const
            ).map((pm) => {
              const Icon = pm.icon;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    paymentMethod === pm.id
                      ? 'bg-gradient-to-br from-[#0C3B2E] to-[#145945] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>

          {paymentMethod === 'split' ? (
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{t('pm_cash')}</label>
                <input
                  type="number"
                  min="0"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{t('pm_bank')}</label>
                <input
                  type="number"
                  min="0"
                  value={splitBank}
                  onChange={(e) => setSplitBank(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{t('pm_card')}</label>
                <input
                  type="number"
                  min="0"
                  value={splitCard}
                  onChange={(e) => setSplitCard(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
          ) : paymentMethod !== 'credit' ? (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">{t('amountPaidTendered')}</span>
                <input
                  type="number"
                  min="0"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  placeholder={String(totals.grandTotal)}
                  className="w-32 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-1.5 text-right font-mono"
                />
              </div>
              {paymentMethod === 'cash' && totals.grandTotal > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAmountTendered(String(totals.grandTotal))}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-mono font-semibold cursor-pointer"
                  >
                    Exact
                  </button>
                  {[500, 1000, 5000, 10000].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => setAmountTendered(String(note))}
                      className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-[10px] font-mono font-semibold cursor-pointer"
                    >
                      +{note.toLocaleString()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {changeDue > 0 && (
            <div className="flex justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <span>{t('changeReturn')}</span>
              <span className="font-mono tabular-nums">{formatPKR(changeDue, settings.currency)}</span>
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('invoiceRemarks')}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-1.5 text-xs"
          />
        </div>

        {/* 3D Action Buttons */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => void handleCheckout('held')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Pause className="h-3.5 w-3.5" />
            {t('holdF4')}
          </button>
          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => {
              setCart([]);
              setCartDiscMode('pkr');
              setCartDiscInput('');
              setItemDiscModes({});
              setItemDiscRaw({});
              setAttachedPhotoUrl(null);
              setActiveHeldId(undefined);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            {t('clear')}
          </button>
          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={() => void handleCheckout('completed')}
            className="btn-3d inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {submitting ? t('saving') : t('payPrintF8')}
          </button>
        </div>
      </div>

      {/* Camera & Gallery Modal */}
      {mediaModalTab && (
        <CameraGalleryModal
          initialTab={mediaModalTab}
          products={products}
          onClose={() => setMediaModalTab(null)}
          onBarcodeDetected={handleBarcodeMatch}
          onAttachSalePhoto={(dataUrl) => {
            setAttachedPhotoUrl(dataUrl);
            notifyToast('success', 'Photo Attached', 'Receipt / order image attached to current POS sale.');
          }}
          onAssignProductPhoto={async (productId, dataUrl) => {
            await saveProductPhoto(productId, dataUrl);
            notifyToast('success', 'Product Photo Saved', 'Product thumbnail updated in POS & Inventory.');
          }}
        />
      )}

      {/* Held Orders Modal */}
      {showHeldDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 shadow-xl card-3d-surface">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {t('held')} ({heldOrders.length})
              </h3>
              <button type="button" onClick={() => setShowHeldDrawer(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-80 overflow-y-auto space-y-2.5">
              {heldOrders.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">No held orders at the moment.</p>
              ) : (
                heldOrders.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-slate-900 dark:text-white">{h.invoiceNumber}</p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {h.customerName} &middot; {h.items.length} items &middot; {formatDateTimeKarachi(h.occurredAt, settings.timezone)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold">{formatPKR(h.grandTotal, settings.currency)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCart(h.items);
                          setSelectedCustomerId(h.customerId || 'walkin');
                          const itemDiscs = h.items.reduce((acc, it) => acc + it.discountAmount, 0);
                          setCartDiscMode('pkr');
                          const remBillDisc = Math.max(0, round2((h.discountTotal || 0) - itemDiscs));
                          setCartDiscInput(remBillDisc > 0 ? String(remBillDisc) : '');
                          const modes: Record<string, 'pkr' | 'pct'> = {};
                          const raws: Record<string, string> = {};
                          for (const it of h.items) {
                            modes[it.productId] = 'pkr';
                            raws[it.productId] = it.discountAmount > 0 ? String(it.discountAmount) : '';
                          }
                          setItemDiscModes(modes);
                          setItemDiscRaw(raws);
                          setNotes(h.notes || '');
                          setActiveHeldId(h.id);
                          setShowHeldDrawer(false);
                        }}
                        className="rounded-xl bg-[#0C3B2E] px-3 py-1.5 font-semibold text-white hover:bg-[#125240] cursor-pointer"
                      >
                        Resume
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Customer Modal */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleQuickAddCustomer(e)}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 shadow-xl space-y-4 card-3d-surface"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Quick Register Customer</h3>
              <button type="button" onClick={() => setShowAddCustomer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Full Name *</label>
                <input
                  required
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Phone Number</label>
                <input
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="+92 300 ..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Address</label>
                <input
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  placeholder="Jampur..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddCustomer(false)} className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="btn-3d rounded-xl bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {invoiceSale && (
        <InvoiceModal sale={invoiceSale} settings={settings} onClose={() => setInvoiceSale(null)} />
      )}
    </div>
  );
};
