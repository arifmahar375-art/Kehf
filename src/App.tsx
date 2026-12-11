import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Box,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  GitBranch,
  Grid2x2,
  HelpCircle,
  Info,
  KeyRound,
  Landmark,
  Languages,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  PackagePlus,
  Palette,
  PieChart,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  Tag,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useErp } from './context/ErpContext.tsx';
import type { CounterOperator, ModuleKey, NavKey, Sale } from './types/erp.ts';
import type { TranslationKey } from './lib/i18n.ts';
import { formatDateDDMMYYYY, formatDateTimeKarachi } from './utils/formatters.ts';
import { LoginScreen } from './components/auth/LoginScreen.tsx';
import { PWAInstallButton } from './components/common/PWAInstallButton.tsx';
import { MunshiDrawer } from './components/common/MunshiDrawer.tsx';
import { PriceCheckModal } from './components/common/PriceCheckModal.tsx';
import { ShiftDrawerModal } from './components/finance/ShiftDrawerModal.tsx';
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
import { DevicesSyncView } from './components/admin/DevicesSyncView.tsx';
import { HrView } from './components/admin/HrView.tsx';
import { SecurityPinView } from './components/admin/SecurityPinView.tsx';
import { SettingsView } from './components/admin/SettingsView.tsx';
import { ParallelRunView } from './components/admin/ParallelRunView.tsx';
import { AppearanceView } from './components/admin/AppearanceView.tsx';
import { PrinterHardwareView } from './components/admin/PrinterHardwareView.tsx';
import { HelpView } from './components/admin/HelpView.tsx';
import { applyAppearanceConfig, getAppearanceConfig } from './lib/hardwareConfig.ts';

type SidebarSectionKey = 'SELLING' | 'PRODUCTS & STOCK' | 'BUYING' | 'SHOP & MONEY' | 'ACCOUNT';

interface NavItem {
  key: NavKey;
  permissionModule: ModuleKey;
  labelKey?: TranslationKey;
  fallbackLabel: string;
  section: SidebarSectionKey;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  // SELLING
  { key: 'admin_panel', permissionModule: 'dashboard', fallbackLabel: 'Dashboard', section: 'SELLING', icon: LayoutDashboard },
  { key: 'sales', permissionModule: 'sales', fallbackLabel: 'Bills', section: 'SELLING', icon: Receipt },
  { key: 'mart_pos', permissionModule: 'pos', fallbackLabel: 'Mart POS', section: 'SELLING', icon: ShoppingCart },
  { key: 'classic_pos', permissionModule: 'pos', fallbackLabel: 'Classic POS', section: 'SELLING', icon: Grid2x2 },
  { key: 'party', permissionModule: 'customers', fallbackLabel: 'Customers & khata', section: 'SELLING', icon: Users },
  { key: 'order_book', permissionModule: 'sales', fallbackLabel: 'Order book', section: 'SELLING', icon: ClipboardList },
  { key: 'accounts', permissionModule: 'accounting', fallbackLabel: 'Raast payments', section: 'SELLING', icon: QrCode },

  // PRODUCTS & STOCK
  { key: 'products', permissionModule: 'inventory', fallbackLabel: 'Products', section: 'PRODUCTS & STOCK', icon: Tag },
  { key: 'stock', permissionModule: 'inventory', fallbackLabel: 'Stock', section: 'PRODUCTS & STOCK', icon: Box },
  { key: 'expiry_watch', permissionModule: 'inventory', fallbackLabel: 'Expiry watch', section: 'PRODUCTS & STOCK', icon: CalendarClock },
  { key: 'barcode_labels', permissionModule: 'inventory', fallbackLabel: 'Print barcodes', section: 'PRODUCTS & STOCK', icon: Printer },
  { key: 'taxonomy', permissionModule: 'inventory', fallbackLabel: 'Categories & units', section: 'PRODUCTS & STOCK', icon: Layers },

  // BUYING
  { key: 'suppliers', permissionModule: 'suppliers', fallbackLabel: 'Suppliers', section: 'BUYING', icon: Truck },
  { key: 'purchases', permissionModule: 'purchases', fallbackLabel: 'Purchases', section: 'BUYING', icon: PackagePlus },
  { key: 'order_stock', permissionModule: 'purchases', fallbackLabel: 'Orders to suppliers', section: 'BUYING', icon: ClipboardCheck },
  { key: 'reorder_stock', permissionModule: 'purchases', fallbackLabel: 'Reorder stock', section: 'BUYING', icon: RefreshCw },

  // SHOP & MONEY
  { key: 'hr', permissionModule: 'employees', fallbackLabel: 'Staff & access', section: 'SHOP & MONEY', icon: ShieldCheck },
  { key: 'reports', permissionModule: 'reports', fallbackLabel: 'Reports', section: 'SHOP & MONEY', icon: FileBarChart2 },
  { key: 'expenses', permissionModule: 'expenses', fallbackLabel: 'Expenses', section: 'SHOP & MONEY', icon: PieChart },
  { key: 'roznamcha', permissionModule: 'accounting', fallbackLabel: 'Roznamcha', section: 'SHOP & MONEY', icon: BookOpen },
  { key: 'ledger_book', permissionModule: 'accounting', fallbackLabel: 'Ledger book', section: 'SHOP & MONEY', icon: BookMarked },
  { key: 'investment', permissionModule: 'accounting', fallbackLabel: 'Investment', section: 'SHOP & MONEY', icon: TrendingUp },
  { key: 'devices', permissionModule: 'devices', fallbackLabel: 'Branches & devices', section: 'SHOP & MONEY', icon: Store },
  { key: 'parallel_run', permissionModule: 'settings', labelKey: 'nav_parallel_run', fallbackLabel: 'Parallel run', section: 'SHOP & MONEY', icon: GitBranch },

  // ACCOUNT
  { key: 'settings', permissionModule: 'settings', labelKey: 'nav_settings', fallbackLabel: 'Settings', section: 'ACCOUNT', icon: Settings },
  { key: 'appearance', permissionModule: 'settings', labelKey: 'nav_appearance', fallbackLabel: 'Appearance', section: 'ACCOUNT', icon: Palette },
  { key: 'printer_hardware', permissionModule: 'settings', labelKey: 'nav_printer_hardware', fallbackLabel: 'Printer & hardware', section: 'ACCOUNT', icon: Printer },
  { key: 'security_pin', permissionModule: 'pos', labelKey: 'nav_security_pin', fallbackLabel: 'Security PIN', section: 'ACCOUNT', icon: Lock },
  { key: 'help', permissionModule: 'dashboard', labelKey: 'nav_help', fallbackLabel: 'Help', section: 'ACCOUNT', icon: HelpCircle },
];

const SIDEBAR_SECTIONS: SidebarSectionKey[] = [
  'SELLING',
  'PRODUCTS & STOCK',
  'BUYING',
  'SHOP & MONEY',
  'ACCOUNT',
];

export default function App() {
  const {
    authReady,
    isAuthenticated,
    isOfflineSession,
    currentUser,
    ownerUser,
    activeOperator,
    counterOperators,
    switchActiveOperator,
    activeBranch,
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
    cashSessions,
  } = useErp();

  const [activeNav, setActiveNav] = useState<NavKey>('admin_panel');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => getAppearanceConfig().sidebarDefaultCollapsed);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    applyAppearanceConfig(getAppearanceConfig());
  }, []);
  const [showMunshi, setShowMunshi] = useState(false);
  const [showPriceCheck, setShowPriceCheck] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [pinPromptTarget, setPinPromptTarget] = useState<{
    operator: CounterOperator | null; // null means returning to Owner
    title: string;
    subtitle: string;
  } | null>(null);
  const [switchPinInput, setSwitchPinInput] = useState('');
  const [resumedSale, setResumedSale] = useState<Sale | null>(null);
  const [unlockPinInput, setUnlockPinInput] = useState('');

  const openShift = useMemo(
    () => cashSessions.find((s) => s.status === 'open') ?? null,
    [cashSessions]
  );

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

  const getNavLabel = (item: NavItem): string => {
    if (lang === 'ur' && item.labelKey) return t(item.labelKey);
    return item.fallbackLabel;
  };

  const handleNavigate = (nav: NavKey) => {
    const meta = NAV_ITEMS.find((n) => n.key === nav);
    if (meta && can(meta.permissionModule, 'view')) {
      setActiveNav(nav);
      setMobileMenuOpen(false);
      setShowUserMenu(false);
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

  const handleSelectOperator = async (op: CounterOperator | null) => {
    setShowUserMenu(false);
    setMobileMenuOpen(false);
    if (op === null) {
      if (!activeOperator) return;
      if (ownerUser?.devicePinHash) {
        setPinPromptTarget({
          operator: null,
          title: `Return to ${ownerUser.name}`,
          subtitle: 'Enter Owner device PIN to unlock full privileges.',
        });
        setSwitchPinInput('');
        return;
      }
      await switchActiveOperator(null);
      return;
    }

    if (activeOperator?.id === op.id) return;

    const currentIsAdmin = currentUser?.roleId === 'admin';
    if (op.pinHash && !currentIsAdmin) {
      setPinPromptTarget({
        operator: op,
        title: `Switch to ${op.name}`,
        subtitle: `Role: ${op.roleName} · Enter 4-digit access PIN`,
      });
      setSwitchPinInput('');
      return;
    }

    await switchActiveOperator(op.id);
  };

  const handleConfirmSwitchPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinPromptTarget) return;
    const ok = await switchActiveOperator(
      pinPromptTarget.operator ? pinPromptTarget.operator.id : null,
      switchPinInput.trim()
    );
    if (ok) {
      setPinPromptTarget(null);
      setSwitchPinInput('');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#072119] text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-2xl bg-[#0D3428] border border-[#E5B84B]/40 p-1.5 shadow-xl mb-4">
          <img
            src="/assets/aistudio/image_2a30d315.png"
            alt="Kahf Traders"
            className="w-full h-full object-contain rounded-xl bg-white"
          />
        </div>
        <p className="text-lg font-bold tracking-tight text-white">{t('brandName')} POS &amp; ERP</p>
        <p className="text-xs text-emerald-200/70 mt-1">Initializing encrypted offline store &amp; session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (isLocked) {
    return (
      <div className="min-h-dvh bg-[#072119] text-white flex items-center justify-center p-6">
        <form
          onSubmit={(e) => void handleUnlockPinSubmit(e)}
          className="w-full max-w-sm rounded-2xl bg-[#0B2D22] border border-[#E5B84B]/40 p-7 shadow-2xl space-y-5 text-center"
        >
          <img
            src="/assets/aistudio/image_2a30d315.png"
            alt="Kahf Traders"
            className="w-16 h-16 mx-auto rounded-2xl bg-white object-contain p-1"
          />
          <div>
            <h2 className="text-lg font-bold">Terminal Locked</h2>
            <p className="text-xs text-emerald-200/75 mt-1">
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
            className="w-full rounded-xl border border-emerald-800 bg-[#072119] px-4 py-3 text-center font-mono text-lg tracking-widest text-white"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 rounded-xl border border-emerald-800 py-2.5 text-xs font-semibold text-emerald-100 cursor-pointer"
            >
              {t('signOut')}
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#E5B84B] hover:bg-[#d8ab3e] py-2.5 text-xs font-bold text-[#0A291F] cursor-pointer"
            >
              {t('unlockBtn')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const renderModule = () => {
    switch (activeNav) {
      case 'mart_pos':
        return <PosView resumedSale={resumedSale} onClearResumed={() => setResumedSale(null)} />;
      case 'classic_pos':
        return <ClassicPosView />;
      case 'sales':
        return <SalesView onResumeHeld={handleResumeHeld} />;
      case 'party':
        return <PartyView initialTab="customers" />;
      case 'suppliers':
        return <PartyView initialTab="suppliers" />;
      case 'order_book':
        return <OrderBookView />;
      case 'products':
        return <InventoryView initialTab="catalog" />;
      case 'stock':
        return <InventoryView initialTab="movements" />;
      case 'expiry_watch':
        return <InventoryView initialTab="expiry" />;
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
      case 'devices':
        return <DevicesSyncView />;
      case 'admin_panel':
        return (
          <AdminPanelView
            onNavigate={handleNavigate}
            onOpenMunshi={() => setShowMunshi(true)}
            onOpenShift={() => setShowShiftModal(true)}
          />
        );
      case 'hr':
        return <HrView />;
      case 'parallel_run':
        return <ParallelRunView onNavigate={handleNavigate} />;
      case 'appearance':
        return <AppearanceView />;
      case 'printer_hardware':
        return <PrinterHardwareView />;
      case 'security_pin':
        return <SecurityPinView />;
      case 'settings':
        return <SettingsView />;
      case 'help':
        return <HelpView onNavigate={handleNavigate} />;
      default:
        return (
          <AdminPanelView
            onNavigate={handleNavigate}
            onOpenMunshi={() => setShowMunshi(true)}
            onOpenShift={() => setShowShiftModal(true)}
          />
        );
    }
  };

  const renderSidebarLinks = (compact: boolean) => (
    <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
      {SIDEBAR_SECTIONS.map((secKey) => {
        const items = permittedNav.filter((item) => item.section === secKey);
        const showMunshiItem = secKey === 'SELLING';
        const showPriceCheck = secKey === 'SELLING' && (can('pos', 'view') || can('inventory', 'view'));
        if (items.length === 0 && !showMunshiItem && !showPriceCheck) return null;

        return (
          <div key={secKey} className="space-y-0.5">
            {!compact && (
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-emerald-200/45">
                {secKey}
              </p>
            )}

            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.key;
              const label = getNavLabel(item);
              const badge =
                item.key === 'admin_panel' && pendingSyncCount + unresolvedConflicts + unreadCount > 0
                  ? pendingSyncCount + unresolvedConflicts + unreadCount
                  : 0;

              return (
                <React.Fragment key={item.key}>
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.key)}
                    title={compact ? label : undefined}
                    className={`relative w-full flex items-center ${
                      compact ? 'justify-center px-2' : 'justify-between px-2.5'
                    } py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--kahf-sidebar-active,#144737)] text-white font-semibold ring-1 ring-white/10'
                        : 'text-emerald-50/80 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute start-0 top-1.5 bottom-1.5 w-1 rounded-full bg-[var(--kahf-accent-gold,#E5B84B)]"
                      />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[var(--kahf-accent-gold,#E5B84B)]' : 'text-emerald-200/75'}`} />
                      {!compact && <span className="truncate">{label}</span>}
                    </span>
                    {!compact && badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                          unresolvedConflicts > 0
                            ? 'bg-rose-500 text-white'
                            : 'bg-[#E5B84B] text-[#0A291F]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>

                  {/* Insert Munshi directly under Dashboard in SELLING section */}
                  {secKey === 'SELLING' && item.key === 'admin_panel' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMunshi(true);
                        setMobileMenuOpen(false);
                      }}
                      title={compact ? 'Munshi' : undefined}
                      className={`w-full flex items-center ${
                        compact ? 'justify-center px-2' : 'justify-between px-2.5'
                      } py-2 rounded-lg text-[13px] font-medium text-emerald-50/80 hover:bg-white/8 hover:text-white transition-colors cursor-pointer`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Sparkles className="w-4 h-4 shrink-0 text-[#E5B84B]" />
                        {!compact && <span className="truncate">Munshi</span>}
                      </span>
                    </button>
                  )}
                </React.Fragment>
              );
            })}

            {/* Price check utility inside SELLING */}
            {showPriceCheck && (
              <button
                type="button"
                onClick={() => {
                  setShowPriceCheck(true);
                  setMobileMenuOpen(false);
                }}
                title={compact ? 'Price check' : undefined}
                className={`w-full flex items-center ${
                  compact ? 'justify-center px-2' : 'justify-between px-2.5'
                } py-2 rounded-lg text-[13px] font-medium text-emerald-50/80 hover:bg-white/8 hover:text-white transition-colors cursor-pointer`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Search className="w-4 h-4 shrink-0 text-emerald-200/75" />
                  {!compact && <span className="truncate">Price check</span>}
                </span>
              </button>
            )}

          </div>
        );
      })}
    </nav>
  );

  const renderUserAccessFooter = (compact: boolean) => {
    const initial = (currentUser?.name || 'K').charAt(0).toUpperCase();
    return (
      <div className="relative p-3 border-t border-white/10 shrink-0">
        {showUserMenu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
            <div className="absolute bottom-full start-3 end-3 mb-2 z-50 rounded-xl bg-[#072119] border border-emerald-700/60 shadow-2xl p-2 space-y-1.5 text-emerald-50">
              <div className="px-2.5 py-1.5 border-b border-white/10">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/65">
                  Switch User Access
                </p>
                <p className="text-xs font-semibold text-white truncate mt-0.5">
                  Active: {currentUser?.name} ({currentUser?.roleName})
                </p>
              </div>

              {ownerUser && (
                <button
                  type="button"
                  onClick={() => void handleSelectOperator(null)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-start cursor-pointer transition-colors ${
                    !activeOperator ? 'bg-[#144737] text-white font-semibold' : 'hover:bg-white/8 text-emerald-100'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Award className="w-3.5 h-3.5 text-[#E5B84B] shrink-0" />
                    <span className="truncate">
                      {ownerUser.name} · {ownerUser.roleName}
                    </span>
                  </span>
                  {!activeOperator && <Check className="w-3.5 h-3.5 text-[#E5B84B] shrink-0" />}
                </button>
              )}

              {counterOperators
                .filter((op) => op.active)
                .map((op) => {
                  const selected = activeOperator?.id === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => void handleSelectOperator(op)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-start cursor-pointer transition-colors ${
                        selected ? 'bg-[#144737] text-white font-semibold' : 'hover:bg-white/8 text-emerald-100'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span className="truncate">
                          {op.name} · {op.roleName}
                        </span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {op.pinHash && <KeyRound className="w-3 h-3 text-[#E5B84B]" />}
                        {selected && <Check className="w-3.5 h-3.5 text-[#E5B84B]" />}
                      </span>
                    </button>
                  );
                })}

              {can('employees', 'view') && (
                <button
                  type="button"
                  onClick={() => handleNavigate('hr')}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#E5B84B] hover:bg-white/8 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Manage Staff &amp; Counter PINs</span>
                </button>
              )}

              <div className="pt-1 border-t border-white/10 flex gap-1.5">
                {offlineHint && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      lockTerminal();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/8 hover:bg-white/15 py-1.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Lock className="w-3 h-3 text-[#E5B84B]" />
                    <span>Lock</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{t('signOut')}</span>
                </button>
              </div>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setShowUserMenu((v) => !v)}
          className={`w-full flex items-center ${
            compact ? 'justify-center' : 'justify-between'
          } gap-2.5 p-1.5 rounded-xl hover:bg-white/8 transition-colors cursor-pointer text-start`}
          title={`${currentUser?.name || 'Owner'} (${currentUser?.roleName || 'Admin'})`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#E5B84B] text-[#0A291F] font-extrabold text-xs flex items-center justify-center shrink-0">
              {initial}
            </span>
            {!compact && (
              <span className="min-w-0">
                <span className="block text-xs font-bold text-white truncate">
                  {currentUser?.name || 'Owner'}
                </span>
                <span className="block text-[11px] text-emerald-200/70 truncate">
                  {currentUser?.roleName || 'Admin'} · PIN, User Access
                </span>
              </span>
            )}
          </span>
          {!compact && <ChevronUp className="w-4 h-4 text-emerald-200/70 shrink-0" />}
        </button>
      </div>
    );
  };

  const renderSidebarHeaderAndCta = (compact: boolean, isMobileDrawer: boolean) => (
    <div className="px-3 pt-3.5 pb-2 space-y-3 shrink-0">
      <div className="flex items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={() => handleNavigate('admin_panel')}
          className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer hover:opacity-90 transition"
        >
          <div className="w-8 h-8 rounded-lg bg-[#144737] border border-[#E5B84B]/50 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src="/assets/aistudio/image_2a30d315.png"
              alt="Kahf Traders"
              className="w-full h-full object-contain rounded-md bg-white"
            />
          </div>
          {!compact && (
            <span className="font-display text-base font-bold tracking-tight text-white truncate">
              {lang === 'ur' ? t('brandName') : settings.businessName}
            </span>
          )}
        </button>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-emerald-200/75 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-emerald-200/75 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {!compact && (
        <div className="rounded-xl bg-[#07231A] border border-white/10 px-3 py-2.5 flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-full bg-[#144737] text-[#E5B84B] text-xs font-extrabold flex items-center justify-center shrink-0">
            {(settings.businessName || 'K').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {lang === 'ur' ? t('brandName') : settings.businessName}
            </p>
            <p className="text-[11px] text-emerald-300/75 truncate">
              {activeBranch} · {isOfflineSession ? 'Offline Vault' : 'Cloud Synced'}
            </p>
          </div>
        </div>
      )}

      {can('pos', 'view') && (
        <button
          type="button"
          onClick={() => handleNavigate('mart_pos')}
          title="Open POS & Create New Bill"
          className={`w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#E5B84B] hover:bg-[#d8ab3e] text-[#0A291F] font-bold text-xs shadow-sm transition-colors cursor-pointer ${
            compact ? 'py-2.5 px-2' : 'py-2.5 px-4'
          }`}
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          {!compact && <span>New bill</span>}
        </button>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 lg:static lg:min-h-dvh overflow-hidden lg:overflow-x-clip bg-[#F4F6F5] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Deep Forest Green Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[var(--kahf-sidebar-bg,#0B2D22)] text-white border-e border-[#072119] transition-all duration-200 print:hidden ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarHeaderAndCta(sidebarCollapsed, false)}
        {renderSidebarLinks(sidebarCollapsed)}
        {renderUserAccessFooter(sidebarCollapsed)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[var(--kahf-sidebar-bg,#0B2D22)] text-white h-full flex flex-col border-e border-[#072119] shadow-2xl">
            {renderSidebarHeaderAndCta(false, true)}
            {renderSidebarLinks(false)}
            {renderUserAccessFooter(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-h-0 flex flex-col lg:min-w-0">
        {/* Top Utility Header */}
        <header className="h-14 shrink-0 bg-white dark:bg-[#101720] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-2 lg:sticky lg:top-0 z-30 print:hidden">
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
              <p className="text-sm font-bold tracking-tight truncate text-slate-900 dark:text-white">
                {getNavLabel(activeNavMeta)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {formatDateDDMMYYYY(new Date())} · {activeBranch} · {settings.location}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPriceCheck(true)}
              title="Instant Barcode & Price Check"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0B2D22] dark:hover:border-[#E5B84B] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#0B2D22] dark:text-[#E5B84B]" />
              <span>Price check</span>
            </button>

            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                isOnline
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
              }`}
              title={lastSyncAt ? `${t('lastSync')}: ${formatDateTimeKarachi(lastSyncAt)}` : t('never')}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isOnline ? t('online') : t('offline')}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (isOnline && !isSyncing && pendingSyncCount > 0) {
                  void syncNow();
                } else {
                  handleNavigate('devices');
                }
              }}
              title="Synchronization status and pending queue"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                unresolvedConflicts > 0
                  ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                  : pendingSyncCount > 0
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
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
              onClick={() => setShowShiftModal(true)}
              title="Open / Close Cash Shift & Galla"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                openShift
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{openShift ? 'Shift Open' : 'Shift'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMunshi(true)}
              title="Ask Munshi Business Assistant"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-[#E5B84B] text-xs font-bold cursor-pointer whitespace-nowrap hover:border-[#E5B84B]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C6A24B]" />
              <span className="hidden sm:inline">Ask Munshi</span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              title="Switch English / اردو / Roman Urdu"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B2D22] hover:bg-[#103D2F] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-[#E5B84B]" />
              <span>{t('switchLangLabel')}</span>
            </button>

            <PWAInstallButton compact />

            {offlineHint && (
              <button
                type="button"
                onClick={lockTerminal}
                title="Lock Terminal with Security PIN"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Lock Terminal"
              >
                <Lock className="w-4 h-4 text-[#C6A24B]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavigate('admin_panel')}
              className="relative p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle light or dark theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E5B84B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Body on Mobile, Natural Document Flow on Desktop */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain lg:overflow-visible">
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
                  onClick={() => handleNavigate('devices')}
                  className="px-2.5 py-1 rounded-lg border border-rose-500/40 font-semibold hover:bg-rose-500/10 cursor-pointer"
                >
                  Inspect Sync Log
                </button>
              </div>
            </div>
          )}

          {/* Active Module Workspace */}
          <main className="p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{renderModule()}</main>
        </div>
      </div>

      {/* Compact Mobile Quick Nav Bar — Permanently Locked Flex Footer, Never Hides */}
      <nav className="lg:hidden shrink-0 min-h-[60px] pb-[env(safe-area-inset-bottom)] bg-white dark:bg-[#101720] border-t border-slate-200 dark:border-slate-800 z-40 flex items-center justify-around px-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] print:hidden">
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
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                isActive ? 'text-[#0B2D22] dark:text-[#E5B84B]' : 'text-slate-500 dark:text-slate-400'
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
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>{t('more')}</span>
        </button>
      </nav>

      {/* Operator PIN Verification Modal when Switching Access */}
      {pinPromptTarget && (
        <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleConfirmSwitchPin(e)}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#0B2D22] text-[#E5B84B] flex items-center justify-center">
                  <KeyRound className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{pinPromptTarget.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{pinPromptTarget.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPinPromptTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="password"
              inputMode="numeric"
              autoFocus
              required
              maxLength={8}
              value={switchPinInput}
              onChange={(e) => setSwitchPinInput(e.target.value)}
              placeholder="Enter 4-digit PIN"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-4 py-3 text-center font-mono text-lg tracking-widest text-slate-900 dark:text-white"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinPromptTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0B2D22] hover:bg-[#103D2F] text-white text-xs font-bold cursor-pointer"
              >
                Verify &amp; Switch
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-4 end-4 z-[55] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 print:hidden">
          {toasts.map((tItem) => (
            <div
              key={tItem.id}
              className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 shadow-xl"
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

      {showPriceCheck && <PriceCheckModal onClose={() => setShowPriceCheck(false)} />}
      {showShiftModal && <ShiftDrawerModal onClose={() => setShowShiftModal(false)} />}
      {showMunshi && <MunshiDrawer onClose={() => setShowMunshi(false)} onNavigate={handleNavigate} />}
    </div>
  );
}
