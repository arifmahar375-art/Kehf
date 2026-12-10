import React, { useMemo, useState } from 'react';
import { Bell, Check, Megaphone } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR } from '../../utils/formatters.ts';

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    products,
    customers,
    suppliers,
    settings,
    currentUser,
    markNotificationRead,
    postAnnouncement,
    notifyToast,
  } = useErp();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const liveReminders = useMemo(() => {
    const list: { id: string; title: string; message: string; category: string }[] = [];
    for (const p of products.filter((x) => x.stockQuantity <= x.minStockAlert)) {
      list.push({
        id: `low_${p.id}`,
        category: 'Low Stock Alert',
        title: `${p.name} (${p.sku})`,
        message: `Current stock is ${p.stockQuantity} ${p.unit} (Minimum threshold: ${p.minStockAlert}).`,
      });
    }
    for (const c of customers.filter((x) => x.outstandingBalance > 0)) {
      list.push({
        id: `cust_${c.id}`,
        category: 'Customer Payment Reminder',
        title: `${c.name} (${c.phone})`,
        message: `Outstanding balance due: ${formatPKR(c.outstandingBalance, settings.currency)}.`,
      });
    }
    for (const s of suppliers.filter((x) => x.outstandingBalance > 0)) {
      list.push({
        id: `sup_${s.id}`,
        category: 'Supplier Payable Reminder',
        title: `${s.name} ${s.company ? `(${s.company})` : ''}`,
        message: `Payable balance due: ${formatPKR(s.outstandingBalance, settings.currency)}.`,
      });
    }
    return list;
  }, [products, customers, suppliers, settings.currency]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    await postAnnouncement(title.trim(), message.trim());
    setTitle('');
    setMessage('');
    notifyToast('success', 'Announcement Posted', 'Team notification sent.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#B59449]" />
            <h3 className="font-display text-sm font-bold">Live Operational Reminders ({liveReminders.length})</h3>
          </div>
          {liveReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No low-stock or overdue payment reminders right now.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {liveReminders.map((r) => (
                <div key={r.id} className="py-3">
                  <p className="text-[11px] font-semibold text-[#B59449]">{r.category}</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{r.title}</p>
                  <p className="text-slate-500 mt-0.5">{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <h3 className="font-display text-sm font-bold">Announcements &amp; System Alerts</h3>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">No posted announcements yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className={`font-semibold ${n.read ? 'text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                      {n.title}
                    </p>
                    <p className="text-slate-500 mt-0.5">{n.message}</p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] cursor-pointer shrink-0"
                    >
                      <Check className="h-3 w-3" />
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {currentUser?.roleId === 'admin' && (
        <form
          onSubmit={(e) => void handlePost(e)}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#0C3B2E] dark:text-[#E2C275]" />
            <h3 className="font-display text-sm font-bold">Post Admin Announcement</h3>
          </div>
          <div className="space-y-3 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement title..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Message for cashiers, managers, and warehouse staff..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#0C3B2E] py-2.5 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer"
          >
            Broadcast to Staff
          </button>
        </form>
      )}
    </div>
  );
};
