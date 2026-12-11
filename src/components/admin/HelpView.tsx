import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Keyboard,
  Mail,
  Printer,
  Search,
  ShieldCheck,
  ShoppingCart,
  Users,
  WifiOff,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { playPosBeep } from '../../lib/localMedia.ts';
import type { NavKey } from '../../types/erp.ts';

interface HelpViewProps {
  onNavigate?: (nav: NavKey) => void;
}

const GUIDES = [
  {
    id: 'pos_billing',
    title: 'Fast POS Billing, Barcode Scan & Hold Bills',
    icon: ShoppingCart,
    tags: 'pos billing barcode scan hold cart discount',
    steps: [
      'Open Mart POS (or Classic POS) from the sidebar or click "New bill".',
      'Press F2 to jump straight to barcode search, scan with a USB/Bluetooth gun, or tap Camera.',
      'Select Retail or Wholesale pricing per customer, apply item or total bill discount, and press F8 to Pay & Print.',
      'Use Hold (F4) if a customer steps aside; resume held bills anytime from Bills or the Held drawer.',
    ],
    nav: 'mart_pos' as NavKey,
    cta: 'Open Mart POS',
  },
  {
    id: 'offline_hostinger',
    title: 'Offline Mode & Installing as Mobile/Desktop App',
    icon: WifiOff,
    tags: 'offline internet pwa install hostinger mobile backup',
    steps: [
      'Even without internet, tap "Activate Offline Mode" on the sign-in screen to bill, manage stock, and collect khata immediately.',
      'Every bill and payment is stored inside encrypted browser IndexedDB and queues automatically for cloud sync once online.',
      'Tap the Install button in the top bar for a direct native app icon on Android Chrome, Windows Edge/Chrome, or Safari Add to Home Screen.',
      'Keep periodic JSON backups from Settings as an extra offline safety copy.',
    ],
    nav: 'settings' as NavKey,
    cta: 'Open Settings & Backup',
  },
  {
    id: 'khata_whatsapp',
    title: 'Customer Khata, Due Collection & WhatsApp Reminders',
    icon: Users,
    tags: 'khata credit udhaar customer whatsapp reminder raast',
    steps: [
      'Create credit sales by choosing Credit or Split payment in POS with a registered customer.',
      'Receive partial or full dues later from Customers & khata, or click Remind to launch WhatsApp with their balance and your Raast IBAN pre-filled.',
      'Track every inflow and outflow in Roznamcha and Ledger Book.',
    ],
    nav: 'party' as NavKey,
    cta: 'Open Customers & Khata',
  },
  {
    id: 'printers_hardware',
    title: 'Thermal 58mm/80mm & A4 Printer Setup',
    icon: Printer,
    tags: 'printer thermal 58mm 80mm a4 pdf barcode scanner',
    steps: [
      'Go to Printer & hardware in the sidebar and choose 80mm, 58mm, A5, or A4 paper format.',
      'Tap "Print Test Slip" to check page width and alignment directly with your printer.',
      'Scan a product barcode inside the Hardware test box to verify HID scanner speed and scan beep audio.',
    ],
    nav: 'printer_hardware' as NavKey,
    cta: 'Open Printer & Hardware',
  },
  {
    id: 'pins_staff',
    title: 'Counter Staff Switching, Roles & Terminal Security PIN',
    icon: ShieldCheck,
    tags: 'staff cashier pin security role branch operator',
    steps: [
      'Set your Owner Security PIN so you can lock the counter anytime or unlock offline without internet.',
      'Add Counter Operators under Staff with individual 4-digit PINs and limited roles (Cashier / Manager).',
      'Switch operators instantly from the bottom-left account badge without logging out.',
    ],
    nav: 'hr' as NavKey,
    cta: 'Open Staff & Access',
  },
];

export const HelpView: React.FC<HelpViewProps> = ({ onNavigate }) => {
  const { isOnline, products, sales, customers, syncQueue, notifyToast } = useErp();
  const [query, setQuery] = useState('');
  const [diagResult, setDiagResult] = useState<{
    indexedDb: boolean;
    serviceWorker: boolean;
    printApi: boolean;
    audio: boolean;
  } | null>(null);

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GUIDES;
    return GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.tags.includes(q) ||
        g.steps.some((s) => s.toLowerCase().includes(q))
    );
  }, [query]);

  const handleRunDiagnostics = async () => {
    const indexedDb = typeof window !== 'undefined' && 'indexedDB' in window;
    let serviceWorker = false;
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
      serviceWorker = Boolean(reg?.active || navigator.serviceWorker.controller);
    }
    const printApi = typeof window !== 'undefined' && typeof window.print === 'function';
    let audio = false;
    try {
      playPosBeep();
      audio = true;
    } catch {
      audio = false;
    }
    setDiagResult({ indexedDb, serviceWorker, printApi, audio });
    notifyToast('success', 'System Check Complete', 'Hardware and offline storage checks finished.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#0C3B2E] text-[#E5B84B] flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Help Center, Shortcuts &amp; Quick Diagnostics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step-by-step operating instructions for counter staff, offline billing, printers, and daily closing.
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help topics..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] ps-9 pe-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Guides Accordion / Cards */}
        <div className="lg:col-span-8 space-y-4">
          {filteredGuides.map((guide) => {
            const Icon = guide.icon;
            return (
              <div
                key={guide.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#C6A24B]" />
                    <h3 className="font-display text-sm font-bold">{guide.title}</h3>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(guide.nav)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-[#0C3B2E] dark:hover:border-[#E5B84B] cursor-pointer"
                    >
                      <span>{guide.cta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <ol className="list-decimal ps-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {guide.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>

        {/* Right Column: Keyboard Shortcuts, Diagnostics & Support */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-[#C6A24B]" />
              <h3 className="font-display text-sm font-bold">POS Keyboard Shortcuts</h3>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { key: 'F2', desc: 'Focus Search / Barcode Scanner' },
                { key: 'F4', desc: 'Hold Current Cart' },
                { key: 'F8', desc: 'Complete Sale & Print Bill' },
                { key: 'Enter', desc: 'Add Scanned Barcode Item' },
              ].map((s) => (
                <div key={s.key} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70 pb-1.5 last:border-0 last:pb-0">
                  <span className="text-slate-600 dark:text-slate-300">{s.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[11px] font-bold">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold">Terminal Self-Check</h3>
            <p className="text-slate-500 dark:text-slate-400">
              Current Local Data: {products.length} products · {sales.length} bills · {customers.length} customers · {syncQueue.length} pending sync.
            </p>
            <button
              type="button"
              onClick={() => void handleRunDiagnostics()}
              className="w-full rounded-lg bg-[#0C3B2E] hover:bg-[#125240] py-2 font-bold text-white cursor-pointer"
            >
              Run Offline &amp; Hardware Check
            </button>

            {diagResult && (
              <div className="space-y-1.5 pt-1">
                {(
                  [
                    { label: 'Offline IndexedDB Database', ok: diagResult.indexedDb },
                    { label: 'Offline App Shell Cache (SW)', ok: diagResult.serviceWorker },
                    { label: 'System & Thermal Print Engine', ok: diagResult.printApi },
                    { label: 'POS Scan Audio Beep', ok: diagResult.audio },
                    { label: 'Internet Connection', ok: isOnline },
                  ] as const
                ).map((row) => (
                  <div key={row.label} className="flex items-center justify-between">
                    <span>{row.label}</span>
                    {row.ok ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <AlertTriangle className="w-3.5 h-3.5" /> Attention
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#0C3B2E] dark:text-[#E5B84B]" />
              <h3 className="font-display text-sm font-bold">Support Contact</h3>
            </div>
            <p className="text-slate-500 dark:text-slate-400">
              Kahf Traders Support &amp; Administration:
            </p>
            <a
              href="mailto:kahftraders@gmail.com"
              className="inline-block font-mono font-bold text-[#0C3B2E] dark:text-[#E5B84B] underline"
            >
              kahftraders@gmail.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
