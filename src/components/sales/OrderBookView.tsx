import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ClipboardList, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR, generateInvoiceNumber } from '../../utils/formatters.ts';
import type { OrderBookEntry, Sale, SaleItem } from '../../types/erp.ts';
import { InvoiceModal } from '../invoice/InvoiceModal.tsx';

export const OrderBookView: React.FC = () => {
  const {
    orderBook,
    products,
    customers,
    sales,
    settings,
    upsertOrderBook,
    updateOrderBookStatus,
    completeSale,
    notifyToast,
  } = useErp();

  const [filterStatus, setFilterStatus] = useState<'all' | OrderBookEntry['status']>('all');
  const [showModal, setShowModal] = useState(false);
  const [customerId, setCustomerId] = useState('walkin');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [phone, setPhone] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().slice(0, 10));
  const [advancePaid, setAdvancePaid] = useState('0');
  const [notes, setNotes] = useState('');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || '');
  const [prodQty, setProdQty] = useState('1');
  const [items, setItems] = useState<SaleItem[]>([]);
  const [invoiceSale, setInvoiceSale] = useState<Sale | null>(null);

  const filtered = useMemo(
    () =>
      [...orderBook]
        .filter((o) => (filterStatus === 'all' ? true : o.status === filterStatus))
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [orderBook, filterStatus]
  );

  const totalOrderAmount = useMemo(() => items.reduce((s, i) => s + i.lineTotal, 0), [items]);

  const handleAddItem = () => {
    const p = products.find((x) => x.id === selectedProdId);
    if (!p) return;
    const qty = Math.max(1, Number(prodQty) || 1);
    const lineTotal = Number((qty * p.retailPrice).toFixed(2));
    setItems((prev) => [
      ...prev,
      {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        unit: p.unit,
        quantity: qty,
        unitPrice: p.retailPrice,
        purchasePrice: p.purchasePrice,
        discountAmount: 0,
        taxRate: 0,
        taxAmount: 0,
        lineTotal,
      },
    ]);
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    await upsertOrderBook({
      orderNumber: `OB-${String(orderBook.length + 101).padStart(4, '0')}`,
      customerId,
      customerName: customerName.trim() || 'Customer',
      phone: phone.trim(),
      deliveryDate,
      items,
      totalAmount: totalOrderAmount,
      advancePaid: Number(advancePaid) || 0,
      status: 'confirmed',
      notes: notes.trim() || undefined,
    });
    setShowModal(false);
    setItems([]);
    setNotes('');
    setAdvancePaid('0');
    notifyToast('success', 'Booking Saved', 'Customer order added to Order Book.');
  };

  const handleConvertToInvoice = async (order: OrderBookEntry) => {
    const sale = await completeSale({
      invoiceNumber: generateInvoiceNumber('KT'),
      customerId: order.customerId,
      customerName: order.customerName,
      items: order.items,
      subtotal: order.totalAmount,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: order.totalAmount,
      amountPaid: order.totalAmount,
      paymentMethod: 'cash',
      status: 'completed',
      notes: `Converted from Order Book ${order.orderNumber} (Advance PKR ${order.advancePaid})`,
    });
    await updateOrderBookStatus(order, 'delivered');
    setInvoiceSale(sale);
    notifyToast('success', 'Order Delivered & Billed', `${order.orderNumber} converted into Invoice ${sale.invoiceNumber}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-1">
          {(['all', 'pending', 'confirmed', 'delivered', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                filterStatus === st ? 'bg-[#0C3B2E] text-white' : 'text-slate-500'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedProdId(products[0]?.id || '');
            setShowModal(true);
          }}
          className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#E5C158]" />
          New Order Booking
        </button>
      </div>

      <div className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-[#0B111A] border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Order #</th>
                <th className="px-4 py-3 font-semibold">Customer &amp; Phone</th>
                <th className="px-4 py-3 font-semibold">Delivery Date</th>
                <th className="px-4 py-3 font-semibold text-end">Total</th>
                <th className="px-4 py-3 font-semibold text-end">Advance</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No advance orders booked yet. Click &quot;New Order Booking&quot; to reserve stock &amp; schedule delivery.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-[#0C3B2E] dark:text-[#E5C158]">
                      {o.orderNumber}
                      <p className="text-[10px] font-sans font-normal text-slate-400">{o.items.length} item(s)</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{o.customerName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{o.phone || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-sky-500" />
                        {o.deliveryDate}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-bold">
                      {formatPKR(o.totalAmount, settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono text-emerald-600 dark:text-emerald-400">
                      {formatPKR(o.advancePaid, settings.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          o.status === 'delivered'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : o.status === 'cancelled'
                            ? 'bg-rose-500/15 text-rose-600'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end space-x-1.5">
                      {(o.status === 'pending' || o.status === 'confirmed') && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleConvertToInvoice(o)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer hover:bg-emerald-700"
                          >
                            <ShoppingCart className="w-3 h-3" />
                            Convert to Bill
                          </button>
                          <button
                            type="button"
                            onClick={() => void updateOrderBookStatus(o, 'cancelled')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-500/30 text-rose-500 text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {o.status === 'delivered' && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Billed
                        </span>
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
            onSubmit={(e) => void handleCreateOrder(e)}
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold">New Customer Order Booking</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Select Party / Customer</label>
                <select
                  value={customerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setCustomerId(id);
                    const c = customers.find((x) => x.id === id);
                    if (c) {
                      setCustomerName(c.name);
                      setPhone(c.phone);
                    } else {
                      setCustomerName('Walk-in Customer');
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  <option value="walkin">Custom / Walk-in Customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Customer Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 ..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Delivery Date</label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
            </div>

            {/* Add items */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#090E14] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-semibold">Booked Items</p>
              <div className="flex gap-2">
                <select
                  value={selectedProdId}
                  onChange={(e) => setSelectedProdId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101720] px-2.5 py-2"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatPKR(p.retailPrice, settings.currency)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={prodQty}
                  onChange={(e) => setProdQty(e.target.value)}
                  className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101720] px-2.5 py-2 font-mono text-center"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-3 py-2 rounded-lg bg-[#0C3B2E] text-white font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>

              {items.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 pt-1">
                  {items.map((it, idx) => (
                    <div key={`${it.productId}_${idx}`} className="py-1.5 flex items-center justify-between">
                      <span>
                        {it.productName} &times; {it.quantity}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">{formatPKR(it.lineTotal, settings.currency)}</span>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Advance Received (PKR)</label>
                <input
                  type="number"
                  min="0"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Delivery / Order Notes</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional instructions..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs">
                Order Total: <strong className="font-mono text-sm">{formatPKR(totalOrderAmount, settings.currency)}</strong>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={items.length === 0}
                  className="rounded-xl bg-[#0C3B2E] px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
                >
                  Save Booking
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {invoiceSale && <InvoiceModal sale={invoiceSale} settings={settings} onClose={() => setInvoiceSale(null)} />}
    </div>
  );
};
