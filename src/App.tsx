import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookMarked,
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  Grid2x2,
  Landmark,
  Languages,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  PackagePlus,
  PieChart,
  Printer,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingCart,
  Sun,
  Tag,
  TrendingUp,
  Users,
  Wifi,
  WifiOff,
  X,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useErp } from './context/ErpContext.tsx';
import type { ModuleKey, NavKey, Sale } from './types/erp.ts';
import type { TranslationKey } from './lib/i18n.ts';
import { formatDateDDMMYYYY, formatDateTimeKarachi } from './utils/formatters.ts';
import { LoginScreen } from './components/auth/LoginScreen.tsx';
import { PWAInstallButton } from './components/common/PWAInstallButton.tsx';
import { PosView } from './components/pos/PosView.tsx';
import { ClassicPosView } from './components/pos/ClassicPosView.tsx';
import { InventoryView } from './components/inventory/InventoryView.tsx';
import { BarcodeLabelsView } from './components/inventory/BarcodeLabelsView.tsx';
import { SalesView } from './components/sales/SalesView.tsx';
import { OrderBookView } from './components/sales/OrderBookView.tsx';
import { PurchasesView } from './components/purchases/PurchasesView.tsx';
import { StockOrdersView } from './components/purchases/StockOrdersView.tsx';
import { PartyView } from './components/parties/PartyView.tsx';
import { AccountingView } from './components/finance/AccountingView.tsx';
import { ExpensesView } from './components/finance/ExpensesView.tsx';
import { InvestmentView } from './components/finance/InvestmentView.tsx';
import { RoznamchaView } from './components/finance/RoznamchaView.tsx';
import { LedgerBookView } from './components/finance/LedgerBookView.tsx';
import { ReportsView } from './components/reports/ReportsView.tsx';
import { AdminPanelView } from './components/admin/AdminPanelView.tsx';
import { HrView } from './components/admin/HrView.tsx';
import { SecurityPinView } from './components/admin/SecurityPinView.tsx';
import { SettingsView } from './components/admin/SettingsView.tsx';

interface NavItem {
  key: NavKey;
  permissionModule: ModuleKey;
  labelKey: TranslationKey;
  groupKey: 'grpMain' | 'grpSelling' | 'grpStockPurchases' | 'grpMoney' | 'grpTeamSettings';
  icon: React.FC<{ className?: string }>;
  iconColor: string;
}

const NAV_ITEMS: NavItem[] = [
  // OVERVIEW (Top)
  { key: 'admin_panel', permissionModule: 'dashboard', labelKey: 'nav_dashboard', groupKey: 'grpMain', icon: LayoutDashboard, iconColor: 'text-orange-500 dark:text-orange-400' },

  // SELLING
  { key: 'mart_pos', permissionModule: 'pos', labelKey: 'nav_mart_pos', groupKey: 'grpSelling', icon: ShoppingCart, iconColor: 'text-sky-600 dark:text-sky-400' },
  { key: 'classic_pos', permissionModule: 'pos', labelKey: 'nav_classic_pos', groupKey: 'grpSelling', icon: Grid2x2, iconColor: 'text-blue-600 dark:text-blue-400' },
  { key: 'sales', permissionModule: 'sales', labelKey: 'nav_sales', groupKey: 'grpSelling', icon: Receipt, iconColor: 'text-cyan-600 dark:text-cyan-400' },
  { key: 'party', permissionModule: 'customers', labelKey: 'nav_party', groupKey: 'grpSelling', icon: Users, iconColor: 'text-indigo-600 dark:text-indigo-400' },
  { key: 'order_book', permissionModule: 'sales', labelKey: 'nav_order_book', groupKey: 'grpSelling', icon: ClipboardList, iconColor: 'text-sky-500 dark:text-sky-300' },

  // STOCK & PURCHASES
  { key: 'products', permissionModule: 'inventory', labelKey: 'nav_products', groupKey: 'grpStockPurchases', icon: Tag, iconColor: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'stock', permissionModule: 'inventory', labelKey: 'nav_stock', groupKey: 'grpStockPurchases', icon: Box, iconColor: 'text-teal-600 dark:text-teal-400' },
  { key: 'order_stock', permissionModule: 'purchases', labelKey: 'nav_order_stock', groupKey: 'grpStockPurchases', icon: ClipboardCheck, iconColor: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'reorder_stock', permissionModule: 'purchases', labelKey: 'nav_reorder_stock', groupKey: 'grpStockPurchases', icon: RefreshCw, iconColor: 'text-green-600 dark:text-green-400' },
  { key: 'barcode_labels', permissionModule: 'inventory', labelKey: 'nav_barcode_labels', groupKey: 'grpStockPurchases', icon: Printer, iconColor: 'text-teal-600 dark:text-teal-400' },
  { key: 'taxonomy', permissionModule: 'inventory', labelKey: 'nav_taxonomy', groupKey: 'grpStockPurchases', icon: Layers, iconColor: 'text-orange-500 dark:text-orange-400' },
  { key: 'purchases', permissionModule: 'purchases', labelKey: 'nav_purchases', groupKey: 'grpStockPurchases', icon: PackagePlus, iconColor: 'text-emerald-600 dark:text-emerald-400' },

  // MONEY
  { key: 'accounts', permissionModule: 'accounting', labelKey: 'nav_accounts', groupKey: 'grpMoney', icon: Landmark, iconColor: 'text-indigo-600 dark:text-indigo-400' },
  { key: 'expenses', permissionModule: 'expenses', labelKey: 'nav_expenses', groupKey: 'grpMoney', icon: PieChart, iconColor: 'text-rose-500 dark:text-rose-400' },
  { key: 'investment', permissionModule: 'accounting', labelKey: 'nav_investment', groupKey: 'grpMoney', icon: TrendingUp, iconColor: 'text-violet-600 dark:text-violet-400' },
  { key: 'roznamcha', permissionModule: 'accounting', labelKey: 'nav_roznamcha', groupKey: 'grpMoney', icon: BookOpen, iconColor: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'ledger_book', permissionModule: 'accounting', labelKey: 'nav_ledger_book', groupKey: 'grpMoney', icon: BookMarked, iconColor: 'text-green-600 dark:text-green-400' },
  { key: 'reports', permissionModule: 'reports', labelKey: 'nav_reports', groupKey: 'grpMoney', icon: FileBarChart2, iconColor: 'text-amber-600 dark:text-amber-400' },

  // TEAM & SETTINGS
  { key: 'hr', permissionModule: 'employees', labelKey: 'nav_hr', groupKey: 'grpTeamSettings', icon: Users, iconColor: 'text-slate-600 dark:text-slate-300' },
  { key: 'security_pin', permissionModule: 'pos', labelKey: 'nav_security_pin', groupKey: 'grpTeamSettings', icon: Lock, iconColor: 'text-slate-600 dark:text-slate-300' },
  { key: 'settings', permissionModule: 'settings', labelKey: 'nav_settings', groupKey: 'grpTeamSettings', icon: Settings, iconColor: 'text-slate-500 dark:text-slate-400' },
];

export default function App() {
  const {
    authReady,
    isAuthenticated,
    isOfflineSession,
    currentUser,
    isOnline,
    isSyncing,
    syncProgress,
    lastSyncAt,
    lastSyncError,
    syncQueue,
    syncConflicts,
    notifications,
    settings,
    theme,
    toggleTheme,
    lang,
    toggleLang,
    t,
    toasts,
    dismissToast,
    logout,
    syncNow,
    can,
    isLocked,
    lockTerminal,
    unlockTerminalLock,
    offlineHint,
    notifyToast,
  } = useErp();

  const [activeNav, setActiveNav] = useState<NavKey>('admin_panel');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resumedSale, setResumedSale] = useState<Sale | null>(null);
  const [unlockPinInput, setUnlockPinInput] = useState('');

  const permittedNav = useMemo(
    () => NAV_ITEMS.filter((item) => can(item.permissionModule, 'view')),
    [can]
  );

  useEffect(() => {
    if (!isAuthenticated || permittedNav.length === 0) return;
    if (!permittedNav.some((n) => n.key === activeNav)) {
      setActiveNav(permittedNav[0].key);
    }
  }, [isAuthenticated, permittedNav, activeNav]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const unresolvedConflicts = useMemo(
    () => syncConflicts.filter((c) => !c.resolved).length,
    [syncConflicts]
  );

  const pendingSyncCount = syncQueue.length;

  const activeNavMeta = useMemo(
    () => NAV_ITEMS.find((n) => n.key === activeNav) ?? NAV_ITEMS[0],
    [activeNav]
  );

  const handleNavigate = (nav: NavKey) => {
    const meta = NAV_ITEMS.find((n) => n.key === nav);
    if (meta && can(meta.permissionModule, 'view')) {
      setActiveNav(nav);
      setMobileMenuOpen(false);
    }
  };

  const handleResumeHeld = (sale: Sale) => {
    setResumedSale(sale);
    setActiveNav('mart_pos');
    setMobileMenuOpen(false);
  };

  const handleUnlockPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await unlockTerminalLock(unlockPinInput.trim());
    if (ok) {
      setUnlockPinInput('');
    } else {
      notifyToast('error', 'Incorrect PIN', 'The terminal PIN entered is invalid.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090E14] text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-2xl bg-[#0C3B2E] border border-[#C6A24B]/40 p-1.5 shadow-xl mb-4">
          <img
            src="/assets/aistudio/image_2a30d315.png"
            alt="Kahf Traders"
            className="w-full h-full object-contain rounded-xl bg-white"
          />
        </div>
        <p className="text-lg font-bold tracking-tight text-white">{t('brandName')} POS &amp; ERP</p>
        <p className="text-xs text-slate-400 mt-1">Initializing encrypted offline store &amp; session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (isLocked) {
    return (
      <div className="min-h-screen bg-[#090E14] text-white flex items-center justify-center p-6">
        <form
          onSubmit={(e) => void handleUnlockPinSubmit(e)}
          className="w-full max-w-sm rounded-3xl bg-[#101720] border border-[#C6A24B]/40 p-7 shadow-2xl space-y-5 text-center"
        >
          <img
            src="/assets/aistudio/image_2a30d315.png"
            alt="Kahf Traders"
            className="w-16 h-16 mx-auto rounded-2xl bg-white object-contain p-1"
          />
          <div>
            <h2 className="text-lg font-bold">Terminal Locked</h2>
            <p className="text-xs text-slate-400 mt-1">
              {currentUser?.name} ({currentUser?.roleName}) · Enter Security PIN to resume
            </p>
          </div>
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            required
            value={unlockPinInput}
            onChange={(e) => setUnlockPinInput(e.target.value)}
            placeholder={t('enterPinPlaceholder')}
            className="w-full rounded-xl border border-slate-700 bg-[#090E14] px-4 py-3 text-center font-mono text-lg tracking-widest"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 rounded-xl border border-slate-700 py-2.5 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              {t('signOut')}
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {t('unlockBtn')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const groups: ('grpMain' | 'grpSelling' | 'grpStockPurchases' | 'grpMoney' | 'grpTeamSettings')[] = [
    'grpMain',
    'grpSelling',
    'grpStockPurchases',
    'grpMoney',
    'grpTeamSettings',
  ];

  const renderModule = () => {
    switch (activeNav) {
      case 'mart_pos':
        return <PosView resumedSale={resumedSale} onClearResumed={() => setResumedSale(null)} />;
      case 'classic_pos':
        return <ClassicPosView />;
      case 'sales':
        return <SalesView onResumeHeld={handleResumeHeld} />;
      case 'party':
        return <PartyView />;
      case 'order_book':
        return <OrderBookView />;
      case 'products':
        return <InventoryView initialTab="catalog" />;
      case 'stock':
        return <InventoryView initialTab="movements" />;
      case 'order_stock':
        return <StockOrdersView mode="order_stock" />;
      case 'reorder_stock':
        return <StockOrdersView mode="reorder_stock" />;
      case 'barcode_labels':
        return <BarcodeLabelsView />;
      case 'taxonomy':
        return <InventoryView initialTab="taxonomy" />;
      case 'purchases':
        return <PurchasesView />;
      case 'accounts':
        return <AccountingView />;
      case 'expenses':
        return <ExpensesView />;
      case 'investment':
        return <InvestmentView />;
      case 'roznamcha':
        return <RoznamchaView />;
      case 'ledger_book':
        return <LedgerBookView />;
      case 'reports':
        return <ReportsView />;
      case 'admin_panel':
        return <AdminPanelView onNavigate={handleNavigate} />;
      case 'hr':
        return <HrView />;
      case 'security_pin':
        return <SecurityPinView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <AdminPanelView onNavigate={handleNavigate} />;
    }
  };

  const renderSidebarLinks = (compact: boolean) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {groups.map((grpKey) => {
        const items = permittedNav.filter((item) => item.groupKey === grpKey);
        if (items.length === 0) return null;
        return (
          <div key={grpKey} className="space-y-1">
            {!compact && (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                {t(grpKey)}
              </p>
            )}
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              const label = t(item.labelKey);
              const badge =
                item.key === 'admin_panel' && (pendingSyncCount + unresolvedConflicts + unreadCount > 0)
                  ? pendingSyncCount + unresolvedConflicts + unreadCount
                  : 0;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavigate(item.key)}
                  title={compact ? label : undefined}
                  className={`w-full flex items-center ${
                    compact ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#EA580C] to-[#F97316] text-white shadow-md'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.iconColor}`} />
                    {!compact && <span className="truncate">{label}</span>}
                  </span>
                  {!compact && badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        unresolvedConflicts > 0
                          ? 'bg-rose-500 text-white'
                          : isActive
                          ? 'bg-white text-orange-600'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F5F7F6] dark:bg-[#090E14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#101720] border-e border-slate-200 dark:border-slate-800/80 transition-all duration-200 shadow-lg print:hidden ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('admin_panel')}
            className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer hover:opacity-85 transition"
            title="Open Executive Dashboard"
          >
            <img
              src="/assets/aistudio/image_2a30d315.png"
              alt="Kahf Traders Logo"
              className="w-9 h-9 rounded-xl bg-white object-contain border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight truncate">
                  {lang === 'ur' ? t('brandName') : settings.businessName}
                </p>
                <p className="text-[11px] text-[#B38E39] dark:text-[#E5C158] font-medium truncate">
                  {lang === 'ur' ? t('location') : settings.location}
                </p>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderSidebarLinks(sidebarCollapsed)}

        {!sidebarCollapsed && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
            <div className="flex items-center justify-between">
              <span>{t('lastSync')}</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {lastSyncAt ? formatDateTimeKarachi(lastSyncAt).split(' ')[1] || t('synced') : t('never')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{t('currencyAndZone')}</span>
              <span className="font-mono">{settings.currency} · PKT</span>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#101720] h-full flex flex-col border-e border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/image_2a30d315.png"
                  alt="Kahf Traders"
                  className="w-9 h-9 rounded-xl bg-white object-contain border border-slate-200 dark:border-slate-700"
                />
                <div>
                  <p className="text-sm font-bold">{lang === 'ur' ? t('brandName') : settings.businessName}</p>
                  <p className="text-[11px] text-[#C6A24B]">{settings.ownerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarLinks(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Bar */}
        <header className="h-16 bg-white/95 dark:bg-[#101720]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 shadow-xs print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                {t(activeNavMeta.labelKey)}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {formatDateDDMMYYYY(new Date())} · {lang === 'ur' ? t('location') : settings.location} ·{' '}
                {isOfflineSession ? t('offlinePinTitle') : t('synced')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeNav !== 'admin_panel' && (
              <button
                type="button"
                onClick={() => handleNavigate('admin_panel')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#C6A24B] cursor-pointer whitespace-nowrap"
                title="Back to Executive Dashboard"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#0C3B2E] dark:text-[#E5C158]" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
                isOnline
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
              }`}
              title={lastSyncAt ? `${t('lastSync')}: ${formatDateTimeKarachi(lastSyncAt)}` : t('never')}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? t('online') : t('offline')}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (isOnline && !isSyncing && pendingSyncCount > 0) {
                  void syncNow();
                } else {
                  handleNavigate('admin_panel');
                }
              }}
              title="Synchronization status and pending queue"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                unresolvedConflicts > 0
                  ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                  : pendingSyncCount > 0
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline tabular-nums">
                {isSyncing && syncProgress
                  ? `${syncProgress.done}/${syncProgress.total}`
                  : unresolvedConflicts > 0
                  ? `${unresolvedConflicts} ${t('conflict')}`
                  : pendingSyncCount > 0
                  ? `${pendingSyncCount} ${t('pending')}`
                  : t('synced')}
              </span>
              {(pendingSyncCount > 0 || unresolvedConflicts > 0) && (
                <span className="sm:hidden tabular-nums">{pendingSyncCount + unresolvedConflicts}</span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              title="Switch English / Urdu"
              className="btn-3d inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-[#E5C158]" />
              <span>{t('switchLangLabel')}</span>
            </button>

            <div className="hidden md:block">
              <PWAInstallButton compact />
            </div>

            {offlineHint && (
              <button
                type="button"
                onClick={lockTerminal}
                title="Lock Terminal with Security PIN"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Lock Terminal"
              >
                <Lock className="w-4 h-4 text-[#C6A24B]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavigate('admin_panel')}
              className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle light or dark theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E5C158]" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 ps-2 border-s border-slate-200 dark:border-slate-800">
              <div className="text-end leading-tight">
                <p className="text-xs font-semibold truncate max-w-[120px]">{currentUser?.name}</p>
                <p className="text-[10px] text-[#B38E39] dark:text-[#E5C158] font-medium">
                  {currentUser?.roleName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                title={t('signOut')}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors"
                aria-label={t('signOut')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Sync Conflict / Error Alert Bar */}
        {(unresolvedConflicts > 0 || lastSyncError) && (
          <div className="mx-4 lg:mx-6 mt-4 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300 print:hidden">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {unresolvedConflicts > 0
                  ? `${unresolvedConflicts} stock sync conflict(s) detected across terminals. Review safely before overwriting inventory.`
                  : `Synchronization error: ${lastSyncError}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isOnline && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                >
                  Retry Sync
                </button>
              )}
              <button
                type="button"
                onClick={() => handleNavigate('admin_panel')}
                className="px-2.5 py-1 rounded-lg border border-rose-500/40 font-semibold hover:bg-rose-500/10 cursor-pointer"
              >
                Inspect Sync Log
              </button>
            </div>
          </div>
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{renderModule()}</main>
      </div>

      {/* Compact Mobile Quick Nav Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white/95 dark:bg-[#101720]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 z-30 flex items-center justify-around px-2 print:hidden">
        {(
          [
            { key: 'admin_panel' as NavKey, shortKey: 'short_dashboard' as TranslationKey },
            { key: 'mart_pos' as NavKey, shortKey: 'short_mart_pos' as TranslationKey },
            { key: 'stock' as NavKey, shortKey: 'short_stock' as TranslationKey },
            { key: 'roznamcha' as NavKey, shortKey: 'short_roznamcha' as TranslationKey },
          ] as const
        ).map(({ key, shortKey }) => {
          const item = NAV_ITEMS.find((n) => n.key === key);
          if (!item || !can(item.permissionModule, 'view')) return null;
          const Icon = item.icon;
          const isActive = activeNav === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleNavigate(key)}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                isActive ? 'text-[#EA580C] dark:text-[#E5C158]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t(shortKey)}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>{t('more')}</span>
        </button>
      </nav>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-16 lg:bottom-4 end-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 print:hidden">
          {toasts.map((tItem) => (
            <div
              key={tItem.id}
              className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 shadow-xl card-3d-surface"
            >
              {tItem.type === 'success' && <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0 mt-0.5" />}
              {tItem.type === 'warning' && <AlertTriangle className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5" />}
              {tItem.type === 'error' && <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0 mt-0.5" />}
              {tItem.type === 'info' && <Info className="w-4.5 h-4.5 text-sky-500 shrink-0 mt-0.5" />}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold">{tItem.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{tItem.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(tItem.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
