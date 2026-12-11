import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { auth, db, logOut, signInWithGoogle, testConnection } from '../lib/firebase.ts';
import { hashPin, verifyPin } from '../lib/crypto.ts';
import {
  clearActiveOfflineSessionCache,
  clearOfflineVault,
  getActiveBranchName,
  getActiveOfflineSessionCache,
  getActiveOperatorId,
  getCounterOperators,
  getFromStore,
  getLastSyncTimestamp,
  getOfflineVaultHint,
  getOrCreateDeviceId,
  getShopBranches,
  getStoreExtrasConfig,
  putToStore,
  saveActiveBranchName,
  saveActiveOfflineSessionCache,
  saveActiveOperatorId,
  saveCounterOperators,
  saveEncryptedOfflineVault,
  saveShopBranches,
  saveStoreExtrasConfig,
  unlockOfflineVault,
  deleteFromStore,
  type ActiveOfflineSessionCache,
  type StoreExtrasConfig,
} from '../lib/offlineDb.ts';
import {
  bootstrapLocalOfflineWorkspace,
  bootstrapUserAndWorkspace,
  enqueueSyncItem,
  getLocalSnapshot,
  processSyncQueue,
  resolveConflictAdmin,
  seedCatalogPack,
  seedSampleJampurCatalog,
} from '../lib/syncEngine.ts';
import type { CatalogPackId } from '../lib/catalogPacks.ts';
import { DEFAULT_BUSINESS_SETTINGS, SYSTEM_ROLES } from '../lib/defaults.ts';
import { tr, type AppLanguage, type TranslationKey } from '../lib/i18n.ts';
import { deleteLocalMedia, getAllLocalMedia, saveLocalMedia } from '../lib/localMedia.ts';
import { sanitizeId } from '../utils/formatters.ts';
import type {
  ActivityLog,
  AttendanceRecord,
  BankAccount,
  BusinessSettings,
  CashSession,
  CounterOperator,
  Customer,
  DeviceRecord,
  EmployeeInvite,
  Expense,
  ExpenseCategory,
  FinancialTransaction,
  InvestmentRecord,
  ModuleKey,
  NotificationItem,
  OrderBookEntry,
  PaymentMethod,
  PaymentBreakdown,
  PaymentRecord,
  PayrollRecord,
  PermissionAction,
  Product,
  ProductBrand,
  ProductCategory,
  ProductUnit,
  Purchase,
  ReturnRecord,
  RolePermissions,
  RoleRecord,
  Sale,
  SaleItem,
  ShopBranch,
  StaffDirectoryEntry,
  StockMovement,
  StockMovementType,
  Supplier,
  SyncConflict,
  SyncLog,
  SyncQueueItem,
  UserProfile,
} from '../types/erp.ts';

interface ErpState {
  products: Product[];
  categories: ProductCategory[];
  brands: ProductBrand[];
  units: ProductUnit[];
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  orderBook: OrderBookEntry[];
  purchases: Purchase[];
  expenses: Expense[];
  expenseCategories: ExpenseCategory[];
  payments: PaymentRecord[];
  bankAccounts: BankAccount[];
  cashSessions: CashSession[];
  transactions: FinancialTransaction[];
  investments: InvestmentRecord[];
  payroll: PayrollRecord[];
  stockMovements: StockMovement[];
  returns: ReturnRecord[];
  roles: RoleRecord[];
  users: UserProfile[];
  staffDirectory: StaffDirectoryEntry[];
  employeeInvites: EmployeeInvite[];
  devices: DeviceRecord[];
  attendance: AttendanceRecord[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  syncLogs: SyncLog[];
  settings: BusinessSettings;
  syncQueue: SyncQueueItem[];
  syncConflicts: SyncConflict[];
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
}

interface ErpContextValue extends ErpState {
  authReady: boolean;
  isAuthenticated: boolean;
  isOfflineSession: boolean;
  currentUser: UserProfile | null;
  ownerUser: UserProfile | null;
  activeOperator: CounterOperator | null;
  counterOperators: CounterOperator[];
  upsertCounterOperator: (input: {
    id?: string;
    name: string;
    roleId: string;
    roleName: string;
    pin?: string;
    branchName?: string;
    active: boolean;
  }) => Promise<CounterOperator>;
  deleteCounterOperator: (id: string) => void;
  switchActiveOperator: (operatorId: string | null, pin?: string) => Promise<boolean>;
  branches: ShopBranch[];
  activeBranch: string;
  addBranch: (name: string, city: string) => ShopBranch;
  setActiveBranch: (name: string) => void;
  deviceId: string;
  deviceRevoked: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  syncProgress: { done: number; total: number } | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  offlineHint: ReturnType<typeof getOfflineVaultHint>;
  activeOfflineSession: ActiveOfflineSessionCache | null;
  storeExtras: StoreExtrasConfig;
  updateStoreExtras: (next: StoreExtrasConfig) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  lang: AppLanguage;
  setLang: (l: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
  mediaMap: Record<string, string>;
  saveProductPhoto: (productId: string, dataUrl: string) => Promise<void>;
  saveSaleAttachment: (saleId: string, dataUrl: string) => Promise<void>;
  saveBusinessSignature: (dataUrl: string | null) => Promise<void>;
  removeLocalMedia: (id: string) => Promise<void>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notifyToast: (type: ToastMessage['type'], title: string, message: string) => void;
  loginWithGoogle: () => Promise<void>;
  unlockWithOfflinePin: (pin: string) => Promise<boolean>;
  resumeOfflineSession: () => Promise<boolean>;
  activateOfflineMode: (ownerName?: string) => Promise<void>;
  setupDevicePin: (pin: string) => Promise<void>;
  logout: () => Promise<void>;
  syncNow: () => Promise<void>;
  refreshLocalData: () => Promise<void>;
  can: (module: ModuleKey, action?: PermissionAction) => boolean;
  // Business actions
  completeSale: (input: {
    id?: string;
    invoiceNumber: string;
    customerId: string;
    customerName: string;
    items: SaleItem[];
    subtotal: number;
    discountTotal: number;
    taxTotal: number;
    grandTotal: number;
    amountPaid: number;
    paymentMethod: PaymentMethod;
    paymentBreakdown?: PaymentBreakdown;
    status: 'completed' | 'held';
    notes?: string;
  }) => Promise<Sale>;
  cancelSale: (sale: Sale) => Promise<void>;
  collectSaleBalance: (sale: Sale, amount: number, method: 'cash' | 'bank_transfer' | 'card') => Promise<void>;
  processReturn: (input: {
    kind: 'sale_return' | 'purchase_return';
    referenceId: string;
    referenceNumber: string;
    partyName: string;
    items: { productId: string; productName: string; quantity: number; amount: number }[];
    refundAmount: number;
    reason: string;
  }) => Promise<void>;
  upsertProduct: (prod: Omit<Product, 'id' | 'updatedByUid'> & { id?: string }) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (input: {
    product: Product;
    type: StockMovementType;
    quantityChange: number;
    notes: string;
  }) => Promise<void>;
  addCategory: (name: string, description?: string) => Promise<ProductCategory>;
  addBrand: (name: string) => Promise<ProductBrand>;
  addUnit: (name: string, shortCode: string) => Promise<ProductUnit>;
  upsertOrderBook: (input: {
    id?: string;
    orderNumber: string;
    customerId: string;
    customerName: string;
    phone: string;
    deliveryDate: string;
    items: SaleItem[];
    totalAmount: number;
    advancePaid: number;
    status: OrderBookEntry['status'];
    notes?: string;
  }) => Promise<OrderBookEntry>;
  updateOrderBookStatus: (order: OrderBookEntry, status: OrderBookEntry['status'], extraAdvance?: number) => Promise<void>;
  receivePurchaseOrder: (po: Purchase, extraPayment?: number, accountId?: string) => Promise<void>;
  recordInvestment: (input: {
    partnerName: string;
    kind: 'invest' | 'withdraw';
    amount: number;
    accountId: string;
    notes?: string;
  }) => Promise<void>;
  recordPayroll: (input: {
    uid: string;
    employeeName: string;
    month: string;
    basicSalary: number;
    bonus: number;
    deduction: number;
    accountId: string;
    status: 'paid' | 'advance';
    notes?: string;
  }) => Promise<void>;
  isLocked: boolean;
  lockTerminal: () => void;
  unlockTerminalLock: (pin: string) => Promise<boolean>;
  importExternalDataset: (input: {
    kind: 'products' | 'customers' | 'suppliers' | 'full_json';
    rows: Record<string, unknown>[];
  }) => Promise<number>;
  upsertCustomer: (cust: Partial<Customer> & { name: string; phone: string }) => Promise<Customer>;
  deleteCustomer: (id: string) => Promise<void>;
  recordPartyPayment: (input: {
    partyType: 'customer' | 'supplier';
    partyId: string;
    partyName: string;
    amount: number;
    paymentMethod: 'cash' | 'bank_transfer' | 'card';
    accountId: string;
    notes?: string;
  }) => Promise<void>;
  upsertSupplier: (sup: Partial<Supplier> & { name: string; phone: string }) => Promise<Supplier>;
  createPurchase: (input: {
    poNumber: string;
    supplierId: string;
    supplierName: string;
    supplierInvoiceNo?: string;
    items: { productId: string; productName: string; sku: string; quantity: number; unitCost: number; taxAmount: number; lineTotal: number }[];
    subtotal: number;
    taxTotal: number;
    grandTotal: number;
    amountPaid: number;
    status: 'received' | 'ordered';
  }) => Promise<void>;
  createExpense: (input: {
    categoryId: string;
    categoryName: string;
    description: string;
    amount: number;
    paymentMethod: 'cash' | 'bank_transfer' | 'card';
    accountId: string;
    receiptRef?: string;
  }) => Promise<void>;
  addExpenseCategory: (name: string) => Promise<void>;
  recordCashInOut: (input: {
    direction: 'in' | 'out';
    amount: number;
    accountId: string;
    description: string;
  }) => Promise<void>;
  openCashSession: (openingBalance: number) => Promise<void>;
  closeCashSession: (session: CashSession, actualClosing: number) => Promise<void>;
  upsertBankAccount: (acc: BankAccount) => Promise<void>;
  inviteEmployee: (input: { email: string; name: string; roleId: string; roleName: string }) => Promise<void>;
  updateEmployeeRole: (user: UserProfile, roleId: string, roleName: string, active: boolean) => Promise<void>;
  upsertRole: (role: RoleRecord) => Promise<void>;
  toggleDeviceRevoke: (device: DeviceRecord) => Promise<void>;
  clockAttendance: (status: AttendanceRecord['status']) => Promise<void>;
  markNotificationRead: (notif: NotificationItem) => Promise<void>;
  postAnnouncement: (title: string, message: string) => Promise<void>;
  updateSettings: (next: BusinessSettings) => Promise<void>;
  resolveConflict: (conflict: SyncConflict, strategy: 'accept_local' | 'discard_local') => Promise<void>;
  seedStarterCatalog: () => Promise<void>;
  seedPack: (packId: CatalogPackId) => Promise<number>;
  exportBackupJson: () => string;
  restoreBackupJson: (jsonStr: string) => Promise<void>;
}

const emptyState: ErpState = {
  products: [],
  categories: [],
  brands: [],
  units: [],
  customers: [],
  suppliers: [],
  sales: [],
  orderBook: [],
  purchases: [],
  expenses: [],
  expenseCategories: [],
  payments: [],
  bankAccounts: [],
  cashSessions: [],
  transactions: [],
  investments: [],
  payroll: [],
  stockMovements: [],
  returns: [],
  roles: SYSTEM_ROLES,
  users: [],
  staffDirectory: [],
  employeeInvites: [],
  devices: [],
  attendance: [],
  notifications: [],
  activityLogs: [],
  syncLogs: [],
  settings: DEFAULT_BUSINESS_SETTINGS,
  syncQueue: [],
  syncConflicts: [],
};

const ErpContext = createContext<ErpContextValue | null>(null);

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ErpState>(emptyState);
  const [authReady, setAuthReady] = useState(false);
  const [ownerUser, setOwnerUser] = useState<UserProfile | null>(null);
  const [counterOperators, setCounterOperators] = useState<CounterOperator[]>(() => getCounterOperators());
  const [activeOperatorId, setActiveOperatorId] = useState<string | null>(() => getActiveOperatorId());
  const [branches, setBranches] = useState<ShopBranch[]>(() => getShopBranches());
  const [activeBranch, setActiveBranchState] = useState<string>(() => getActiveBranchName());
  const [isOfflineSession, setIsOfflineSession] = useState(false);
  const [deviceRevoked, setDeviceRevoked] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(() => getLastSyncTimestamp());
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('kahf_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('kahf_lang');
    if (saved === 'ur' || saved === 'roman') return saved;
    return 'en';
  });
  const [mediaMap, setMediaMap] = useState<Record<string, string>>({});
  const [isLocked, setIsLocked] = useState(false);
  const [storeExtras, setStoreExtras] = useState<StoreExtrasConfig>(() => getStoreExtrasConfig());

  const activeOperator = useMemo(
    () => counterOperators.find((op) => op.id === activeOperatorId && op.active) ?? null,
    [counterOperators, activeOperatorId]
  );

  const currentUser: UserProfile | null = useMemo(() => {
    if (!ownerUser) return null;
    if (!activeOperator) return ownerUser;
    return {
      ...ownerUser,
      uid: activeOperator.id,
      name: activeOperator.name,
      roleId: activeOperator.roleId,
      roleName: activeOperator.roleName,
    };
  }, [ownerUser, activeOperator]);

  const isOfflineSessionRef = useRef(isOfflineSession);
  useEffect(() => {
    isOfflineSessionRef.current = isOfflineSession;
  }, [isOfflineSession]);

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const offlineHint = useMemo(() => getOfflineVaultHint(), [ownerUser, isOfflineSession]);
  const activeOfflineSession = useMemo(() => getActiveOfflineSessionCache(), [ownerUser, isOfflineSession]);

  const updateStoreExtras = useCallback((next: StoreExtrasConfig) => {
    saveStoreExtrasConfig(next);
    setStoreExtras(next);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notifyToast = useCallback(
    (type: ToastMessage['type'], title: string, message: string) => {
      const id = sanitizeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('kahf_theme', theme);
  }, [theme]);

  // Sync Language & RTL/LTR direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang === 'ur' ? 'ur' : lang === 'roman' ? 'ur-Latn' : 'en';
    root.dir = lang === 'ur' ? 'rtl' : 'ltr';
    localStorage.setItem('kahf_lang', lang);
  }, [lang]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const setLang = useCallback((l: AppLanguage) => {
    setLangState(l);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ur' : prev === 'ur' ? 'roman' : 'en'));
  }, []);

  const t = useCallback((key: TranslationKey) => tr(lang, key), [lang]);

  const refreshMedia = useCallback(async () => {
    try {
      const all = await getAllLocalMedia();
      setMediaMap(all);
    } catch {
      // Ignore media read errors
    }
  }, []);

  const saveProductPhoto = useCallback(
    async (productId: string, dataUrl: string) => {
      await saveLocalMedia({
        id: `prod_${productId}`,
        kind: 'product',
        dataUrl,
        updatedAt: new Date().toISOString(),
      });
      await refreshMedia();
    },
    [refreshMedia]
  );

  const saveSaleAttachment = useCallback(
    async (saleId: string, dataUrl: string) => {
      await saveLocalMedia({
        id: `sale_${saleId}`,
        kind: 'sale_attachment',
        dataUrl,
        updatedAt: new Date().toISOString(),
      });
      await refreshMedia();
    },
    [refreshMedia]
  );

  const removeLocalMedia = useCallback(
    async (id: string) => {
      await deleteLocalMedia(id);
      await refreshMedia();
    },
    [refreshMedia]
  );

  const refreshLocalData = useCallback(async () => {
    const snap = await getLocalSnapshot();
    setState(snap);
    await refreshMedia();
  }, [refreshMedia]);

  const saveBusinessSignature = useCallback(
    async (dataUrl: string | null) => {
      if (dataUrl) {
        await saveLocalMedia({
          id: 'business_signature',
          kind: 'signature',
          dataUrl,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await deleteLocalMedia('business_signature');
      }
      const nextSettings: BusinessSettings = {
        ...state.settings,
        ...(dataUrl ? { signatureDataUrl: dataUrl } : {}),
      };
      if (!dataUrl) {
        delete nextSettings.signatureDataUrl;
      }
      await putToStore('settings', { ...nextSettings, id: 'primary' });
      if (navigator.onLine && auth.currentUser && currentUser?.roleId === 'admin') {
        try {
          await setDoc(doc(db, 'business_settings', 'primary'), {
            ...nextSettings,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Local media + IndexedDB already saved offline
        }
      }
      await refreshMedia();
      await refreshLocalData();
    },
    [state.settings, currentUser, refreshMedia, refreshLocalData]
  );

  const syncNow = useCallback(async () => {
    if (!ownerUser || !navigator.onLine || !auth.currentUser) return;
    setIsSyncing(true);
    setLastSyncError(null);
    try {
      const res = await processSyncQueue(ownerUser.uid, ownerUser.roleId, (done, total) => {
        setSyncProgress({ done, total });
      });
      if (res.revoked) {
        setDeviceRevoked(true);
        await clearOfflineVault();
        setOwnerUser(null);
        await logOut();
        notifyToast('error', 'Device Revoked', 'An administrator has revoked access for this device.');
        return;
      }
      setLastSyncAt(getLastSyncTimestamp() || new Date().toISOString());
      await refreshLocalData();
      if (res.conflicts > 0) {
        notifyToast(
          'warning',
          'Sync Completed with Conflicts',
          `${res.synced} synced, ${res.conflicts} stock conflict(s) require admin review.`
        );
      } else if (res.synced > 0) {
        notifyToast('success', 'Cloud Sync Complete', `${res.synced} offline operation(s) synchronized safely.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synchronization failed';
      setLastSyncError(msg);
      notifyToast('error', 'Sync Error', msg);
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  }, [ownerUser, notifyToast, refreshLocalData]);

  // Connectivity listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      notifyToast('info', 'Connection Restored', 'Internet is back online. Starting automatic synchronization...');
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      notifyToast('warning', 'Offline Mode Active', 'Working locally via IndexedDB. All sales & records will sync when online.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notifyToast, syncNow]);

  // Firebase startup connection check + Auth listener with full offline resilience
  useEffect(() => {
    let settled = false;
    if (navigator.onLine) {
      void testConnection();
    }
    void refreshLocalData();

    const restoreCachedProfile = async (
      uidHint?: string,
      emailHint?: string | null,
      nameHint?: string | null
    ): Promise<UserProfile | null> => {
      if (uidHint) {
        const localProfile = await getFromStore<UserProfile>('users', uidHint);
        if (localProfile) return localProfile;
      }
      const cachedSession = getActiveOfflineSessionCache();
      if (cachedSession && (!uidHint || cachedSession.uid === uidHint)) {
        return {
          uid: cachedSession.uid,
          email: cachedSession.email,
          name: cachedSession.name,
          roleId: cachedSession.roleId,
          roleName: cachedSession.roleName,
          active: true,
        };
      }
      const hint = getOfflineVaultHint();
      if (hint && (!emailHint || emailHint.toLowerCase() === hint.email.toLowerCase())) {
        return {
          uid: uidHint || 'offline_cached',
          email: hint.email,
          name: hint.name,
          roleId: 'cashier',
          roleName: hint.roleName,
          active: true,
        };
      }
      if (uidHint) {
        return {
          uid: uidHint,
          email: emailHint || '',
          name: nameHint || 'Staff',
          roleId: 'cashier',
          roleName: 'Cashier',
          active: true,
        };
      }
      return null;
    };

    const offlineBootTimer = window.setTimeout(async () => {
      if (settled) return;
      const cached = getActiveOfflineSessionCache();
      if (!navigator.onLine && cached) {
        const localProfile = await restoreCachedProfile(cached.uid, cached.email, cached.name);
        if (localProfile) {
          setOwnerUser(localProfile);
          setIsOfflineSession(true);
          await refreshLocalData();
        }
      }
      settled = true;
      setAuthReady(true);
    }, 1200);

    // Immediate instant resume when launching offline with a cached terminal session
    if (!navigator.onLine) {
      const immediateCached = getActiveOfflineSessionCache();
      if (immediateCached) {
        void restoreCachedProfile(
          immediateCached.uid,
          immediateCached.email,
          immediateCached.name
        ).then((localProfile) => {
          if (localProfile && !settled) {
            settled = true;
            window.clearTimeout(offlineBootTimer);
            setOwnerUser(localProfile);
            setIsOfflineSession(true);
            void refreshLocalData();
            setAuthReady(true);
          }
        });
      }
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      settled = true;
      window.clearTimeout(offlineBootTimer);

      if (fbUser) {
        if (navigator.onLine) {
          try {
            const { profile, revoked } = await bootstrapUserAndWorkspace({
              uid: fbUser.uid,
              email: fbUser.email,
              displayName: fbUser.displayName,
            });
            if (revoked) {
              setDeviceRevoked(true);
              await clearOfflineVault();
              clearActiveOfflineSessionCache();
              setOwnerUser(null);
              await logOut();
              setAuthReady(true);
              return;
            }
            setDeviceRevoked(false);
            setOwnerUser(profile);
            setIsOfflineSession(false);
            saveActiveOfflineSessionCache(profile, deviceId);
            await processSyncQueue(profile.uid, profile.roleId);
            setLastSyncAt(getLastSyncTimestamp() || new Date().toISOString());
            await refreshLocalData();
          } catch (err) {
            console.error('Online bootstrap error, checking local cache:', err);
            const fallbackProfile = await restoreCachedProfile(fbUser.uid, fbUser.email, fbUser.displayName);
            if (fallbackProfile) {
              setOwnerUser(fallbackProfile);
              setIsOfflineSession(true);
            }
            await refreshLocalData();
          }
        } else {
          // Offline with active Firebase cached auth
          const fallbackProfile = await restoreCachedProfile(fbUser.uid, fbUser.email, fbUser.displayName);
          if (fallbackProfile) {
            setOwnerUser(fallbackProfile);
            setIsOfflineSession(true);
            saveActiveOfflineSessionCache(fallbackProfile, deviceId);
          }
          await refreshLocalData();
        }
      } else if (!isOfflineSessionRef.current) {
        if (!navigator.onLine) {
          const cached = getActiveOfflineSessionCache();
          if (cached) {
            const restored = await restoreCachedProfile(cached.uid, cached.email, cached.name);
            if (restored) {
              setOwnerUser(restored);
              setIsOfflineSession(true);
              await refreshLocalData();
              setAuthReady(true);
              return;
            }
          }
        }
        setOwnerUser(null);
      }
      setAuthReady(true);
    });

    return () => {
      window.clearTimeout(offlineBootTimer);
      unsub();
    };
  }, [deviceId, refreshLocalData]);

  const loginWithGoogle = useCallback(async () => {
    setDeviceRevoked(false);
    await signInWithGoogle();
  }, []);

  const unlockWithOfflinePin = useCallback(
    async (pin: string): Promise<boolean> => {
      const unlocked = await unlockOfflineVault(pin);
      if (!unlocked) return false;
      const validPin = await verifyPin(pin, unlocked.devicePinHash);
      if (!validPin) return false;
      const profile: UserProfile = {
        uid: unlocked.uid,
        email: unlocked.email,
        name: unlocked.name,
        roleId: unlocked.roleId,
        roleName: unlocked.roleName,
        active: true,
      };
      setOwnerUser(profile);
      setIsOfflineSession(true);
      saveActiveOfflineSessionCache(profile, deviceId);
      await refreshLocalData();
      notifyToast('success', 'Offline Terminal Unlocked', `Signed in as ${unlocked.name} (${unlocked.roleName}).`);
      return true;
    },
    [deviceId, notifyToast, refreshLocalData]
  );

  const resumeOfflineSession = useCallback(async (): Promise<boolean> => {
    const cached = getActiveOfflineSessionCache();
    if (!cached) return false;
    const stored = await getFromStore<UserProfile>('users', cached.uid);
    const profile: UserProfile = stored ?? {
      uid: cached.uid,
      email: cached.email,
      name: cached.name,
      roleId: cached.roleId,
      roleName: cached.roleName,
      active: true,
    };
    setOwnerUser(profile);
    setIsOfflineSession(true);
    await refreshLocalData();
    notifyToast('success', 'Offline Mode Active', `Continuing offline as ${profile.name}.`);
    return true;
  }, [notifyToast, refreshLocalData]);

  const activateOfflineMode = useCallback(
    async (ownerName?: string) => {
      const profile = await bootstrapLocalOfflineWorkspace(ownerName);
      setOwnerUser(profile);
      setIsOfflineSession(true);
      saveActiveOfflineSessionCache(profile, deviceId);
      await refreshLocalData();
      notifyToast(
        'success',
        'Offline Mode Activated',
        `POS & ERP ready locally for ${profile.name}. Data syncs automatically when connected.`
      );
    },
    [deviceId, notifyToast, refreshLocalData]
  );

  const setupDevicePin = useCallback(
    async (pin: string) => {
      if (!ownerUser) return;
      const pinHash = await hashPin(pin);
      const timeoutMin = state.settings.sessionTimeoutMinutes || 480;
      const expiresAt = Date.now() + timeoutMin * 60 * 1000;
      await saveEncryptedOfflineVault(
        {
          uid: ownerUser.uid,
          email: ownerUser.email,
          name: ownerUser.name,
          roleId: ownerUser.roleId,
          roleName: ownerUser.roleName,
          deviceId,
          devicePinHash: pinHash,
          authorizedAt: Date.now(),
          expiresAt,
        },
        pin
      );
      setOwnerUser((prev) => (prev ? { ...prev, devicePinHash: pinHash } : prev));
      if (navigator.onLine && auth.currentUser) {
        await updateDoc(doc(db, 'users', ownerUser.uid), {
          devicePinHash: pinHash,
          updatedAt: serverTimestamp(),
        });
      }
      notifyToast('success', 'Offline PIN Configured', 'This device can now unlock encrypted offline sessions.');
    },
    [ownerUser, deviceId, notifyToast, state.settings.sessionTimeoutMinutes]
  );

  const upsertCounterOperator: ErpContextValue['upsertCounterOperator'] = useCallback(
    async (input) => {
      const existing = input.id ? counterOperators.find((o) => o.id === input.id) : undefined;
      const pinHash =
        input.pin && input.pin.trim().length >= 4
          ? await hashPin(input.pin.trim())
          : existing?.pinHash;
      const record: CounterOperator = {
        id: input.id ?? sanitizeId('op'),
        name: input.name.trim(),
        roleId: input.roleId,
        roleName: input.roleName,
        pinHash,
        branchName: input.branchName || activeBranch,
        active: input.active,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      const next = existing
        ? counterOperators.map((o) => (o.id === record.id ? record : o))
        : [...counterOperators, record];
      saveCounterOperators(next);
      setCounterOperators(next);
      return record;
    },
    [counterOperators, activeBranch]
  );

  const deleteCounterOperator = useCallback(
    (id: string) => {
      const next = counterOperators.filter((o) => o.id !== id);
      saveCounterOperators(next);
      setCounterOperators(next);
      if (activeOperatorId === id) {
        saveActiveOperatorId(null);
        setActiveOperatorId(null);
      }
    },
    [counterOperators, activeOperatorId]
  );

  const switchActiveOperator = useCallback(
    async (operatorId: string | null, pin?: string): Promise<boolean> => {
      if (!ownerUser) return false;

      if (!operatorId) {
        const ownerHash = ownerUser.devicePinHash;
        if (currentUser?.roleId !== 'admin' && ownerHash) {
          if (!pin) return false;
          const ok = await verifyPin(pin.trim(), ownerHash);
          if (!ok) return false;
        }
        saveActiveOperatorId(null);
        setActiveOperatorId(null);
        notifyToast('success', 'Switched to Owner', `Active terminal user: ${ownerUser.name} (${ownerUser.roleName}).`);
        return true;
      }

      const target = counterOperators.find((o) => o.id === operatorId && o.active);
      if (!target) return false;

      if (target.pinHash && currentUser?.roleId !== 'admin') {
        if (!pin) return false;
        const ok = await verifyPin(pin.trim(), target.pinHash);
        if (!ok) return false;
      }

      saveActiveOperatorId(target.id);
      setActiveOperatorId(target.id);
      if (target.branchName) {
        saveActiveBranchName(target.branchName);
        setActiveBranchState(target.branchName);
      }
      notifyToast('success', 'User Access Switched', `Terminal active as ${target.name} (${target.roleName}).`);
      return true;
    },
    [ownerUser, counterOperators, currentUser?.roleId, notifyToast]
  );

  const addBranch = useCallback(
    (name: string, city: string): ShopBranch => {
      const branch: ShopBranch = {
        id: sanitizeId('branch'),
        name: name.trim(),
        city: city.trim() || 'Jampur',
      };
      const next = [...branches, branch];
      saveShopBranches(next);
      setBranches(next);
      return branch;
    },
    [branches]
  );

  const setActiveBranch = useCallback((name: string) => {
    saveActiveBranchName(name);
    setActiveBranchState(name);
  }, []);

  const logout = useCallback(async () => {
    setIsOfflineSession(false);
    clearActiveOfflineSessionCache();
    saveActiveOperatorId(null);
    setActiveOperatorId(null);
    setOwnerUser(null);
    if (auth.currentUser) {
      await logOut();
    }
  }, []);

  const can = useCallback(
    (module: ModuleKey, action: PermissionAction = 'view'): boolean => {
      if (!currentUser) return false;
      if (currentUser.roleId === 'admin') return true;
      const role = state.roles.find((r) => r.id === currentUser.roleId) ?? SYSTEM_ROLES.find((r) => r.id === currentUser.roleId);
      if (!role) return false;
      return Boolean(role.permissions?.[module]?.[action]);
    },
    [currentUser, state.roles]
  );

  const recordActivity = useCallback(
    async (action: string, module: string, details: string) => {
      if (!currentUser) return;
      const id = sanitizeId('act');
      const entry: ActivityLog = {
        id,
        uid: currentUser.uid,
        userName: currentUser.name,
        action,
        module,
        details: details.slice(0, 290),
        deviceId,
        createdAt: new Date().toISOString(),
      };
      await putToStore('activityLogs', entry);
      if (navigator.onLine && auth.currentUser) {
        try {
          await setDoc(doc(db, 'activity_logs', id), {
            ...entry,
            createdAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal
        }
      }
    },
    [currentUser, deviceId]
  );

  const completeSale: ErpContextValue['completeSale'] = useCallback(
    async (input) => {
      if (!currentUser) throw new Error('Not authenticated');
      const saleId = input.id ?? sanitizeId('sale');
      const nowIso = new Date().toISOString();
      const remaining = Math.max(0, Number((input.grandTotal - input.amountPaid).toFixed(2)));
      const paymentStatus: Sale['paymentStatus'] =
        input.status === 'held'
          ? 'credit'
          : remaining === 0
          ? 'paid'
          : input.amountPaid > 0
          ? 'partial'
          : 'credit';

      const sale: Sale = {
        id: saleId,
        invoiceNumber: input.invoiceNumber,
        customerId: input.customerId || 'walkin',
        customerName: input.customerName || 'Walk-in Customer',
        cashierUid: currentUser.uid,
        cashierName: currentUser.name,
        deviceId,
        items: input.items,
        subtotal: input.subtotal,
        discountTotal: input.discountTotal,
        taxTotal: input.taxTotal,
        grandTotal: input.grandTotal,
        amountPaid: input.amountPaid,
        remainingBalance: remaining,
        paymentMethod: input.paymentMethod,
        paymentBreakdown: input.paymentBreakdown,
        paymentStatus,
        status: input.status,
        offlineCreated: !navigator.onLine,
        notes: input.notes,
        occurredAt: nowIso,
        syncStatus: 'pending',
      };

      await putToStore('sales', sale);

      const stockDeltas: NonNullable<SyncQueueItem['stockDeltas']> = [];
      const accountDeltas: NonNullable<SyncQueueItem['accountDeltas']> = [];

      if (input.status === 'completed') {
        for (const item of input.items) {
          const prod = state.products.find((p) => p.id === item.productId);
          if (prod) {
            const newQty = Number((prod.stockQuantity - item.quantity).toFixed(3));
            stockDeltas.push({
              productId: prod.id,
              productName: prod.name,
              delta: -item.quantity,
              expectedPreviousQty: prod.stockQuantity,
            });
            await putToStore('products', { ...prod, stockQuantity: newQty, updatedByUid: currentUser.uid });
            const mvId = sanitizeId('smv');
            const mv: StockMovement = {
              id: mvId,
              productId: prod.id,
              productName: prod.name,
              type: 'sale',
              quantityChange: -item.quantity,
              previousQty: prod.stockQuantity,
              newQty,
              referenceId: saleId,
              notes: `POS Sale ${input.invoiceNumber}`,
              deviceId,
              createdByUid: currentUser.uid,
              occurredAt: nowIso,
            };
            await putToStore('stockMovements', mv);
            if (newQty <= prod.minStockAlert) {
              await putToStore('notifications', {
                id: sanitizeId('notif'),
                type: 'low_stock',
                title: `Low Stock: ${prod.name}`,
                message: `Remaining stock is ${newQty} ${prod.unit} (Alert threshold: ${prod.minStockAlert}).`,
                read: false,
                createdByUid: currentUser.uid,
                createdAt: nowIso,
              });
            }
          }
        }

        // Update cash / bank balances locally
        if (input.amountPaid > 0) {
          const addToAccount = async (accId: string, amt: number) => {
            if (amt <= 0) return;
            accountDeltas.push({ accountId: accId, delta: amt });
            const acc = state.bankAccounts.find((a) => a.id === accId);
            if (acc) {
              await putToStore('bankAccounts', { ...acc, balance: acc.balance + amt });
            }
          };

          if (input.paymentMethod === 'split' && input.paymentBreakdown) {
            await addToAccount('acc_cash_hand', input.paymentBreakdown.cash ?? 0);
            await addToAccount('acc_meezan_jampur', input.paymentBreakdown.bank_transfer ?? 0);
            await addToAccount('acc_jazzcash_biz', input.paymentBreakdown.card ?? 0);
          } else if (input.paymentMethod === 'bank_transfer') {
            await addToAccount('acc_meezan_jampur', input.amountPaid);
          } else if (input.paymentMethod === 'card') {
            await addToAccount('acc_jazzcash_biz', input.amountPaid);
          } else if (input.paymentMethod === 'cash') {
            await addToAccount('acc_cash_hand', input.amountPaid);
          }

          await putToStore('transactions', {
            id: sanitizeId('tx'),
            type: 'sale_income',
            direction: 'in',
            amount: input.amountPaid,
            accountId: input.paymentMethod === 'bank_transfer' ? 'acc_meezan_jampur' : input.paymentMethod === 'card' ? 'acc_jazzcash_biz' : 'acc_cash_hand',
            accountName: input.paymentMethod === 'bank_transfer' ? 'Meezan Bank' : input.paymentMethod === 'card' ? 'Digital / Card' : 'Cash in Hand',
            referenceId: saleId,
            description: `POS Sale ${input.invoiceNumber} — ${sale.customerName}`,
            createdByUid: currentUser.uid,
            occurredAt: nowIso,
          });

          // Update open cash session if cash received
          const cashPortion =
            input.paymentMethod === 'cash'
              ? input.amountPaid
              : input.paymentMethod === 'split'
              ? input.paymentBreakdown?.cash ?? 0
              : 0;
          if (cashPortion > 0) {
            const openSession = state.cashSessions.find(
              (s) => s.cashierUid === currentUser.uid && s.status === 'open'
            );
            if (openSession) {
              const updatedSession: CashSession = {
                ...openSession,
                cashSalesTotal: openSession.cashSalesTotal + cashPortion,
                expectedClosing: openSession.expectedClosing + cashPortion,
              };
              await putToStore('cashSessions', updatedSession);
              await enqueueSyncItem({
                id: sanitizeId('sq'),
                operation: 'cash_session_upsert',
                collection: 'cash_sessions',
                documentId: updatedSession.id,
                payload: updatedSession as unknown as Record<string, unknown>,
                createdAtIso: nowIso,
                attempts: 0,
                status: 'pending',
              });
            }
          }
        }

        // Update customer balance/totalSpent locally
        let customerDelta: SyncQueueItem['customerDelta'];
        if (sale.customerId !== 'walkin') {
          const cust = state.customers.find((c) => c.id === sale.customerId);
          if (cust) {
            await putToStore('customers', {
              ...cust,
              outstandingBalance: cust.outstandingBalance + remaining,
              totalSpent: cust.totalSpent + input.grandTotal,
            });
          }
          customerDelta = {
            customerId: sale.customerId,
            balanceDelta: remaining,
            spentDelta: input.grandTotal,
          };
        }

        await enqueueSyncItem({
          id: sanitizeId('sq'),
          operation: 'sale_create',
          collection: 'sales',
          documentId: saleId,
          payload: sale as unknown as Record<string, unknown>,
          stockDeltas,
          accountDeltas,
          customerDelta,
          createdAtIso: nowIso,
          attempts: 0,
          status: 'pending',
        });
      } else {
        // Held order
        await enqueueSyncItem({
          id: sanitizeId('sq'),
          operation: 'sale_create',
          collection: 'sales',
          documentId: saleId,
          payload: sale as unknown as Record<string, unknown>,
          createdAtIso: nowIso,
          attempts: 0,
          status: 'pending',
        });
      }

      await recordActivity(
        input.status === 'held' ? 'Held POS Order' : 'Completed POS Sale',
        'pos',
        `${input.invoiceNumber} · PKR ${input.grandTotal.toLocaleString()}`
      );
      await refreshLocalData();
      if (navigator.onLine && auth.currentUser) {
        void syncNow();
      }
      return sale;
    },
    [currentUser, deviceId, state.products, state.bankAccounts, state.cashSessions, state.customers, recordActivity, refreshLocalData, syncNow]
  );

  const cancelSale = useCallback(
    async (sale: Sale) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const updated: Sale = {
        ...sale,
        status: 'cancelled',
        paymentStatus: 'cancelled',
      };
      await putToStore('sales', updated);

      const stockDeltas: NonNullable<SyncQueueItem['stockDeltas']> = [];
      if (sale.status === 'completed') {
        for (const item of sale.items) {
          const prod = state.products.find((p) => p.id === item.productId);
          if (prod) {
            stockDeltas.push({
              productId: prod.id,
              productName: prod.name,
              delta: item.quantity,
              expectedPreviousQty: prod.stockQuantity,
            });
            await putToStore('products', {
              ...prod,
              stockQuantity: prod.stockQuantity + item.quantity,
              updatedByUid: currentUser.uid,
            });
          }
        }
      }

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'sale_update',
        collection: 'sales',
        documentId: sale.id,
        payload: { status: 'cancelled', paymentStatus: 'cancelled' },
        stockDeltas,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity('Cancelled Invoice', 'sales', `Cancelled ${sale.invoiceNumber}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.products, recordActivity, refreshLocalData, syncNow]
  );

  const collectSaleBalance = useCallback(
    async (sale: Sale, amount: number, method: 'cash' | 'bank_transfer' | 'card') => {
      if (!currentUser || amount <= 0) return;
      const nowIso = new Date().toISOString();
      const newPaid = Math.min(sale.grandTotal, sale.amountPaid + amount);
      const newRem = Math.max(0, sale.grandTotal - newPaid);
      const paymentStatus: Sale['paymentStatus'] = newRem === 0 ? 'paid' : 'partial';

      await putToStore('sales', {
        ...sale,
        amountPaid: newPaid,
        remainingBalance: newRem,
        paymentStatus,
      });

      const accountId =
        method === 'bank_transfer' ? 'acc_meezan_jampur' : method === 'card' ? 'acc_jazzcash_biz' : 'acc_cash_hand';
      const acc = state.bankAccounts.find((a) => a.id === accountId);
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance + amount });
      }

      const payId = sanitizeId('pay');
      const payment: PaymentRecord = {
        id: payId,
        partyType: 'customer',
        partyId: sale.customerId,
        partyName: sale.customerName,
        referenceId: sale.id,
        amount,
        paymentMethod: method,
        accountId,
        notes: `Invoice payment for ${sale.invoiceNumber}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('payments', payment);

      if (sale.customerId !== 'walkin') {
        const cust = state.customers.find((c) => c.id === sale.customerId);
        if (cust) {
          await putToStore('customers', {
            ...cust,
            outstandingBalance: Math.max(0, cust.outstandingBalance - amount),
          });
        }
      }

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'sale_update',
        collection: 'sales',
        documentId: sale.id,
        payload: { amountPaid: newPaid, remainingBalance: newRem, paymentStatus },
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'payment_create',
        collection: 'payments',
        documentId: payId,
        payload: payment as unknown as Record<string, unknown>,
        accountDeltas: [{ accountId, delta: amount }],
        customerDelta: sale.customerId !== 'walkin' ? { customerId: sale.customerId, balanceDelta: -amount, spentDelta: 0 } : undefined,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Collected Invoice Balance', 'sales', `${sale.invoiceNumber} · PKR ${amount}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.bankAccounts, state.customers, recordActivity, refreshLocalData, syncNow]
  );

  const processReturn: ErpContextValue['processReturn'] = useCallback(
    async (input) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const retId = sanitizeId('ret');
      const record: ReturnRecord = {
        id: retId,
        ...input,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('returns', record);

      const stockDeltas: NonNullable<SyncQueueItem['stockDeltas']> = [];
      for (const item of input.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        if (prod) {
          const delta = input.kind === 'sale_return' ? item.quantity : -item.quantity;
          stockDeltas.push({
            productId: prod.id,
            productName: prod.name,
            delta,
            expectedPreviousQty: prod.stockQuantity,
          });
          await putToStore('products', {
            ...prod,
            stockQuantity: prod.stockQuantity + delta,
            updatedByUid: currentUser.uid,
          });
        }
      }

      const acc = state.bankAccounts.find((a) => a.id === 'acc_cash_hand');
      const accDelta = input.kind === 'sale_return' ? -input.refundAmount : input.refundAmount;
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance + accDelta });
      }

      await putToStore('transactions', {
        id: sanitizeId('tx'),
        type: 'refund',
        direction: input.kind === 'sale_return' ? 'out' : 'in',
        amount: input.refundAmount,
        accountId: 'acc_cash_hand',
        accountName: 'Cash in Hand',
        referenceId: retId,
        description: `${input.kind === 'sale_return' ? 'Sales Return' : 'Purchase Return'} ${input.referenceNumber}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'return_create',
        collection: 'returns',
        documentId: retId,
        payload: record as unknown as Record<string, unknown>,
        stockDeltas,
        accountDeltas: [{ accountId: 'acc_cash_hand', delta: accDelta }],
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Processed Return', input.kind === 'sale_return' ? 'sales' : 'purchases', `${input.referenceNumber} · PKR ${input.refundAmount}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.products, state.bankAccounts, recordActivity, refreshLocalData, syncNow]
  );

  const upsertProduct: ErpContextValue['upsertProduct'] = useCallback(
    async (prod) => {
      if (!currentUser) throw new Error('Not authenticated');
      const nowIso = new Date().toISOString();
      const id = prod.id || sanitizeId('prod');
      const full: Product = {
        ...prod,
        id,
        updatedByUid: currentUser.uid,
      };
      await putToStore('products', full);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'product_upsert',
        collection: 'products',
        documentId: id,
        payload: full as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity('Saved Product', 'inventory', `${full.name} (${full.sku})`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
      return full;
    },
    [currentUser, recordActivity, refreshLocalData, syncNow]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      await deleteFromStore('products', id);
      if (navigator.onLine && auth.currentUser) {
        await deleteDoc(doc(db, 'products', id));
      }
      await recordActivity('Deleted Product', 'inventory', `Removed product ${id}`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const adjustStock: ErpContextValue['adjustStock'] = useCallback(
    async ({ product, type, quantityChange, notes }) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const prevQty = product.stockQuantity;
      const newQty = prevQty + quantityChange;
      await putToStore('products', { ...product, stockQuantity: newQty, updatedByUid: currentUser.uid });

      const mvId = sanitizeId('smv');
      const mv: StockMovement = {
        id: mvId,
        productId: product.id,
        productName: product.name,
        type,
        quantityChange,
        previousQty: prevQty,
        newQty,
        referenceId: mvId,
        notes,
        deviceId,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('stockMovements', mv);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'stock_adjust',
        collection: 'stock_movements',
        documentId: mvId,
        payload: mv as unknown as Record<string, unknown>,
        stockDeltas: [
          {
            productId: product.id,
            productName: product.name,
            delta: quantityChange,
            expectedPreviousQty: prevQty,
          },
        ],
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity(`Stock ${type}`, 'inventory', `${product.name}: ${quantityChange >= 0 ? '+' : ''}${quantityChange}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, deviceId, recordActivity, refreshLocalData, syncNow]
  );

  const addCategory = useCallback(
    async (name: string, description?: string) => {
      const cat: ProductCategory = { id: sanitizeId('cat'), name, description };
      await putToStore('categories', cat);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'product_categories', cat.id), { ...cat, createdAt: serverTimestamp() });
      }
      await refreshLocalData();
      return cat;
    },
    [refreshLocalData]
  );

  const addBrand = useCallback(
    async (name: string) => {
      const br: ProductBrand = { id: sanitizeId('brd'), name };
      await putToStore('brands', br);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'product_brands', br.id), { ...br, createdAt: serverTimestamp() });
      }
      await refreshLocalData();
      return br;
    },
    [refreshLocalData]
  );

  const addUnit = useCallback(
    async (name: string, shortCode: string) => {
      const unit: ProductUnit = { id: sanitizeId('unit'), name, shortCode: shortCode || name };
      await putToStore('units', unit);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'product_units', unit.id), { ...unit, createdAt: serverTimestamp() });
      }
      await refreshLocalData();
      return unit;
    },
    [refreshLocalData]
  );

  const upsertOrderBook: ErpContextValue['upsertOrderBook'] = useCallback(
    async (input) => {
      if (!currentUser) throw new Error('Not authenticated');
      const nowIso = new Date().toISOString();
      const id = input.id || sanitizeId('ord');
      const existing = state.orderBook.find((o) => o.id === id);
      const entry: OrderBookEntry = {
        id,
        orderNumber: input.orderNumber,
        customerId: input.customerId || 'walkin',
        customerName: input.customerName,
        phone: input.phone || '',
        deliveryDate: input.deliveryDate,
        items: input.items,
        totalAmount: input.totalAmount,
        advancePaid: input.advancePaid,
        status: input.status,
        notes: input.notes,
        createdByUid: existing?.createdByUid ?? currentUser.uid,
        occurredAt: existing?.occurredAt ?? nowIso,
      };
      await putToStore('orderBook', entry);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'order_book_upsert',
        collection: 'order_book',
        documentId: id,
        payload: entry as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity('Saved Order Book Entry', 'sales', `${entry.orderNumber} · ${entry.customerName}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
      return entry;
    },
    [currentUser, state.orderBook, recordActivity, refreshLocalData, syncNow]
  );

  const updateOrderBookStatus = useCallback(
    async (order: OrderBookEntry, status: OrderBookEntry['status'], extraAdvance = 0) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const updated: OrderBookEntry = {
        ...order,
        status,
        advancePaid: order.advancePaid + extraAdvance,
      };
      await putToStore('orderBook', updated);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'order_book_upsert',
        collection: 'order_book',
        documentId: order.id,
        payload: updated as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, refreshLocalData, syncNow]
  );

  const receivePurchaseOrder = useCallback(
    async (po: Purchase, extraPayment = 0, accountId = 'acc_cash_hand') => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const newPaid = Math.min(po.grandTotal, po.amountPaid + extraPayment);
      const newRem = Math.max(0, po.grandTotal - newPaid);
      const paymentStatus: Purchase['paymentStatus'] =
        newRem === 0 ? 'paid' : newPaid > 0 ? 'partial' : 'pending';

      const updated: Purchase = {
        ...po,
        status: 'received',
        amountPaid: newPaid,
        remainingBalance: newRem,
        paymentStatus,
      };
      await putToStore('purchases', updated);

      const stockDeltas: NonNullable<SyncQueueItem['stockDeltas']> = [];
      for (const item of po.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        if (prod) {
          stockDeltas.push({
            productId: prod.id,
            productName: prod.name,
            delta: item.quantity,
            expectedPreviousQty: prod.stockQuantity,
          });
          await putToStore('products', {
            ...prod,
            stockQuantity: prod.stockQuantity + item.quantity,
            purchasePrice: item.unitCost,
            updatedByUid: currentUser.uid,
          });
          await putToStore('stockMovements', {
            id: sanitizeId('smv'),
            productId: prod.id,
            productName: prod.name,
            type: 'purchase',
            quantityChange: item.quantity,
            previousQty: prod.stockQuantity,
            newQty: prod.stockQuantity + item.quantity,
            referenceId: po.id,
            notes: `Received Stock Order ${po.poNumber}`,
            deviceId,
            createdByUid: currentUser.uid,
            occurredAt: nowIso,
          });
        }
      }

      if (extraPayment > 0) {
        const acc = state.bankAccounts.find((a) => a.id === accountId);
        if (acc) {
          await putToStore('bankAccounts', { ...acc, balance: acc.balance - extraPayment });
        }
        await putToStore('transactions', {
          id: sanitizeId('tx'),
          type: 'purchase_outflow',
          direction: 'out',
          amount: extraPayment,
          accountId,
          accountName: acc?.name ?? 'Cash in Hand',
          referenceId: po.id,
          description: `Stock Order Received ${po.poNumber} (${po.supplierName})`,
          createdByUid: currentUser.uid,
          occurredAt: nowIso,
        });
      }

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'purchase_update',
        collection: 'purchases',
        documentId: po.id,
        payload: {
          status: 'received',
          amountPaid: newPaid,
          remainingBalance: newRem,
          paymentStatus,
        },
        stockDeltas,
        accountDeltas: extraPayment > 0 ? [{ accountId, delta: -extraPayment }] : undefined,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Received Stock Order', 'purchases', `${po.poNumber} · ${po.supplierName}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, deviceId, state.products, state.bankAccounts, recordActivity, refreshLocalData, syncNow]
  );

  const recordInvestment: ErpContextValue['recordInvestment'] = useCallback(
    async ({ partnerName, kind, amount, accountId, notes }) => {
      if (!currentUser || amount <= 0) return;
      const nowIso = new Date().toISOString();
      const id = sanitizeId('invst');
      const acc = state.bankAccounts.find((a) => a.id === accountId);
      const record: InvestmentRecord = {
        id,
        partnerName,
        kind,
        amount,
        accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        notes,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('investments', record);

      const accDelta = kind === 'invest' ? amount : -amount;
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance + accDelta });
      }
      await putToStore('transactions', {
        id: sanitizeId('tx'),
        type: kind === 'invest' ? 'investment_in' : 'investment_withdraw',
        direction: kind === 'invest' ? 'in' : 'out',
        amount,
        accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        referenceId: id,
        description: `${kind === 'invest' ? 'Capital Investment' : 'Owner Drawing'} — ${partnerName}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'investment_create',
        collection: 'investments',
        documentId: id,
        payload: record as unknown as Record<string, unknown>,
        accountDeltas: [{ accountId, delta: accDelta }],
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity(kind === 'invest' ? 'Capital Invested' : 'Partner Withdrawal', 'accounting', `${partnerName} · PKR ${amount}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.bankAccounts, recordActivity, refreshLocalData, syncNow]
  );

  const recordPayroll: ErpContextValue['recordPayroll'] = useCallback(
    async (input) => {
      const netPaid = Math.max(
        0,
        (Number(input.basicSalary) || 0) + (Number(input.bonus) || 0) - (Number(input.deduction) || 0)
      );
      if (!currentUser || netPaid <= 0) return;
      const nowIso = new Date().toISOString();
      const id = sanitizeId('payr');
      const rec: PayrollRecord = {
        id,
        ...input,
        netPaid,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('payroll', rec);
      const acc = state.bankAccounts.find((a) => a.id === input.accountId);
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance - netPaid });
      }
      await putToStore('transactions', {
        id: sanitizeId('tx'),
        type: 'payroll',
        direction: 'out',
        amount: netPaid,
        accountId: input.accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        referenceId: id,
        description: `Salary ${input.status === 'advance' ? 'Advance' : 'Payout'} (${input.month}) — ${input.employeeName}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'payroll_create',
        collection: 'hr_payroll',
        documentId: id,
        payload: rec as unknown as Record<string, unknown>,
        accountDeltas: [{ accountId: input.accountId, delta: -netPaid }],
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity('Recorded Staff Payroll', 'employees', `${input.employeeName} · PKR ${netPaid}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.bankAccounts, recordActivity, refreshLocalData, syncNow]
  );

  const lockTerminal = useCallback(() => {
    setIsLocked(true);
  }, []);

  const unlockTerminalLock = useCallback(async (pin: string): Promise<boolean> => {
    const unlocked = await unlockOfflineVault(pin);
    if (!unlocked) return false;
    const ok = await verifyPin(pin, unlocked.devicePinHash);
    if (!ok) return false;
    setIsLocked(false);
    return true;
  }, []);

  const importExternalDataset: ErpContextValue['importExternalDataset'] = useCallback(
    async ({ kind, rows }) => {
      if (!currentUser) return 0;
      const nowIso = new Date().toISOString();
      let imported = 0;

      if (kind === 'products') {
        for (const r of rows) {
          const name = String(r.name ?? r.product_name ?? r.title ?? r.item ?? '').trim();
          if (!name) continue;
          const sku = String(r.sku ?? r.code ?? `IMP-${Math.floor(1000 + Math.random() * 9000)}`).trim();
          const prod: Product = {
            id: sanitizeId('prod'),
            name,
            sku,
            barcode: String(r.barcode ?? sku),
            categoryId: state.categories[0]?.id ?? 'cat_grains',
            categoryName: String(r.category ?? r.categoryName ?? state.categories[0]?.name ?? 'General'),
            brandName: r.brand ? String(r.brand) : undefined,
            unit: String(r.unit ?? 'Pcs'),
            purchasePrice: Number(r.purchasePrice ?? r.cost ?? r.purchase_price ?? 0) || 0,
            retailPrice: Number(r.retailPrice ?? r.price ?? r.sale_price ?? r.retail_price ?? 0) || 0,
            wholesalePrice: Number(r.wholesalePrice ?? r.wholesale_price ?? r.retailPrice ?? r.price ?? 0) || 0,
            taxRate: Number(r.taxRate ?? 0) || 0,
            stockQuantity: Number(r.stockQuantity ?? r.stock ?? r.qty ?? 0) || 0,
            minStockAlert: Number(r.minStockAlert ?? r.reorder_level ?? 10) || 10,
            maxStockLimit: Number(r.maxStockLimit ?? 500) || 500,
            active: true,
            updatedByUid: currentUser.uid,
          };
          await putToStore('products', prod);
          await enqueueSyncItem({
            id: sanitizeId('sq'),
            operation: 'product_upsert',
            collection: 'products',
            documentId: prod.id,
            payload: prod as unknown as Record<string, unknown>,
            createdAtIso: nowIso,
            attempts: 0,
            status: 'pending',
          });
          imported++;
        }
      } else if (kind === 'customers') {
        for (const r of rows) {
          const name = String(r.name ?? r.customer_name ?? r.party_name ?? '').trim();
          if (!name) continue;
          const cust: Customer = {
            id: sanitizeId('cust'),
            name,
            phone: String(r.phone ?? r.mobile ?? r.contact ?? ''),
            email: r.email ? String(r.email) : undefined,
            address: r.address ? String(r.address) : undefined,
            creditLimit: Number(r.creditLimit ?? r.credit_limit ?? 50000) || 50000,
            outstandingBalance: Number(r.outstandingBalance ?? r.balance ?? r.due ?? 0) || 0,
            totalSpent: Number(r.totalSpent ?? 0) || 0,
            createdByUid: currentUser.uid,
          };
          await putToStore('customers', cust);
          await enqueueSyncItem({
            id: sanitizeId('sq'),
            operation: 'customer_create',
            collection: 'customers',
            documentId: cust.id,
            payload: cust as unknown as Record<string, unknown>,
            createdAtIso: nowIso,
            attempts: 0,
            status: 'pending',
          });
          imported++;
        }
      } else if (kind === 'suppliers') {
        for (const r of rows) {
          const name = String(r.name ?? r.supplier_name ?? r.company ?? '').trim();
          if (!name) continue;
          const sup: Supplier = {
            id: sanitizeId('sup'),
            name,
            company: r.company ? String(r.company) : undefined,
            phone: String(r.phone ?? r.mobile ?? ''),
            email: r.email ? String(r.email) : undefined,
            address: r.address ? String(r.address) : undefined,
            outstandingBalance: Number(r.outstandingBalance ?? r.balance ?? 0) || 0,
            totalPurchased: Number(r.totalPurchased ?? 0) || 0,
            createdByUid: currentUser.uid,
          };
          await putToStore('suppliers', sup);
          if (navigator.onLine && auth.currentUser) {
            await setDoc(doc(db, 'suppliers', sup.id), {
              ...sup,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          imported++;
        }
      }

      await recordActivity('Imported External Data', 'settings', `Imported ${imported} ${kind} records`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
      return imported;
    },
    [currentUser, state.categories, recordActivity, refreshLocalData, syncNow]
  );

  const upsertCustomer: ErpContextValue['upsertCustomer'] = useCallback(
    async (cust) => {
      if (!currentUser) throw new Error('Not authenticated');
      const nowIso = new Date().toISOString();
      const id = cust.id || sanitizeId('cust');
      const existing = state.customers.find((c) => c.id === id);
      const full: Customer = {
        id,
        name: cust.name,
        phone: cust.phone,
        email: cust.email,
        address: cust.address,
        creditLimit: cust.creditLimit ?? existing?.creditLimit ?? 50000,
        outstandingBalance: cust.outstandingBalance ?? existing?.outstandingBalance ?? 0,
        totalSpent: cust.totalSpent ?? existing?.totalSpent ?? 0,
        notes: cust.notes,
        createdByUid: existing?.createdByUid ?? currentUser.uid,
      };
      await putToStore('customers', full);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: existing ? 'customer_update' : 'customer_create',
        collection: 'customers',
        documentId: id,
        payload: full as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
      return full;
    },
    [currentUser, state.customers, refreshLocalData, syncNow]
  );

  const deleteCustomer = useCallback(
    async (id: string) => {
      await deleteFromStore('customers', id);
      if (navigator.onLine && auth.currentUser) {
        await deleteDoc(doc(db, 'customers', id));
      }
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const recordPartyPayment: ErpContextValue['recordPartyPayment'] = useCallback(
    async (input) => {
      if (!currentUser || input.amount <= 0) return;
      const nowIso = new Date().toISOString();
      const payId = sanitizeId('pay');
      const payment: PaymentRecord = {
        id: payId,
        ...input,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('payments', payment);

      const accDelta = input.partyType === 'customer' ? input.amount : -input.amount;
      const acc = state.bankAccounts.find((a) => a.id === input.accountId);
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance + accDelta });
      }

      if (input.partyType === 'customer') {
        const cust = state.customers.find((c) => c.id === input.partyId);
        if (cust) {
          await putToStore('customers', {
            ...cust,
            outstandingBalance: Math.max(0, cust.outstandingBalance - input.amount),
          });
        }
      } else {
        const sup = state.suppliers.find((s) => s.id === input.partyId);
        if (sup) {
          await putToStore('suppliers', {
            ...sup,
            outstandingBalance: Math.max(0, sup.outstandingBalance - input.amount),
          });
        }
      }

      await putToStore('transactions', {
        id: sanitizeId('tx'),
        type: input.partyType === 'customer' ? 'customer_payment' : 'supplier_payment',
        direction: input.partyType === 'customer' ? 'in' : 'out',
        amount: input.amount,
        accountId: input.accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        referenceId: payId,
        description: `${input.partyType === 'customer' ? 'Collection from' : 'Payment to'} ${input.partyName}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'payment_create',
        collection: 'payments',
        documentId: payId,
        payload: payment as unknown as Record<string, unknown>,
        accountDeltas: [{ accountId: input.accountId, delta: accDelta }],
        customerDelta: input.partyType === 'customer' ? { customerId: input.partyId, balanceDelta: -input.amount, spentDelta: 0 } : undefined,
        supplierDelta: input.partyType === 'supplier' ? { supplierId: input.partyId, balanceDelta: -input.amount, purchasedDelta: 0 } : undefined,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Recorded Payment', input.partyType === 'customer' ? 'customers' : 'suppliers', `${input.partyName} · PKR ${input.amount}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, state.bankAccounts, state.customers, state.suppliers, recordActivity, refreshLocalData, syncNow]
  );

  const upsertSupplier: ErpContextValue['upsertSupplier'] = useCallback(
    async (sup) => {
      if (!currentUser) throw new Error('Not authenticated');
      const id = sup.id || sanitizeId('sup');
      const existing = state.suppliers.find((s) => s.id === id);
      const full: Supplier = {
        id,
        name: sup.name,
        company: sup.company,
        phone: sup.phone,
        email: sup.email,
        address: sup.address,
        outstandingBalance: sup.outstandingBalance ?? existing?.outstandingBalance ?? 0,
        totalPurchased: sup.totalPurchased ?? existing?.totalPurchased ?? 0,
        createdByUid: existing?.createdByUid ?? currentUser.uid,
      };
      await putToStore('suppliers', full);
      if (navigator.onLine && auth.currentUser) {
        const supRef = doc(db, 'suppliers', id);
        if (existing) {
          await updateDoc(supRef, {
            name: full.name,
            ...(full.company !== undefined ? { company: full.company } : {}),
            phone: full.phone,
            ...(full.email !== undefined ? { email: full.email } : {}),
            ...(full.address !== undefined ? { address: full.address } : {}),
            outstandingBalance: full.outstandingBalance,
            totalPurchased: full.totalPurchased,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(supRef, {
            ...full,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await refreshLocalData();
      return full;
    },
    [currentUser, state.suppliers, refreshLocalData]
  );

  const createPurchase: ErpContextValue['createPurchase'] = useCallback(
    async (input) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const poId = sanitizeId('po');
      const remaining = Math.max(0, input.grandTotal - input.amountPaid);
      const paymentStatus: Purchase['paymentStatus'] =
        remaining === 0 ? 'paid' : input.amountPaid > 0 ? 'partial' : 'pending';

      const po: Purchase = {
        id: poId,
        ...input,
        remainingBalance: remaining,
        paymentStatus,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('purchases', po);

      const stockDeltas: NonNullable<SyncQueueItem['stockDeltas']> = [];
      if (input.status === 'received') {
        for (const item of input.items) {
          const prod = state.products.find((p) => p.id === item.productId);
          if (prod) {
            stockDeltas.push({
              productId: prod.id,
              productName: prod.name,
              delta: item.quantity,
              expectedPreviousQty: prod.stockQuantity,
            });
            await putToStore('products', {
              ...prod,
              stockQuantity: prod.stockQuantity + item.quantity,
              purchasePrice: item.unitCost,
              updatedByUid: currentUser.uid,
            });
            await putToStore('stockMovements', {
              id: sanitizeId('smv'),
              productId: prod.id,
              productName: prod.name,
              type: 'purchase',
              quantityChange: item.quantity,
              previousQty: prod.stockQuantity,
              newQty: prod.stockQuantity + item.quantity,
              referenceId: poId,
              notes: `PO ${input.poNumber}`,
              deviceId,
              createdByUid: currentUser.uid,
              occurredAt: nowIso,
            });
          }
        }
      }

      if (input.amountPaid > 0) {
        const acc = state.bankAccounts.find((a) => a.id === 'acc_cash_hand');
        if (acc) {
          await putToStore('bankAccounts', { ...acc, balance: acc.balance - input.amountPaid });
        }
        await putToStore('transactions', {
          id: sanitizeId('tx'),
          type: 'purchase_outflow',
          direction: 'out',
          amount: input.amountPaid,
          accountId: 'acc_cash_hand',
          accountName: 'Cash in Hand',
          referenceId: poId,
          description: `Purchase ${input.poNumber} from ${input.supplierName}`,
          createdByUid: currentUser.uid,
          occurredAt: nowIso,
        });
      }

      const sup = state.suppliers.find((s) => s.id === input.supplierId);
      if (sup) {
        await putToStore('suppliers', {
          ...sup,
          outstandingBalance: sup.outstandingBalance + remaining,
          totalPurchased: sup.totalPurchased + input.grandTotal,
        });
      }

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'purchase_create',
        collection: 'purchases',
        documentId: poId,
        payload: po as unknown as Record<string, unknown>,
        stockDeltas,
        accountDeltas: input.amountPaid > 0 ? [{ accountId: 'acc_cash_hand', delta: -input.amountPaid }] : undefined,
        supplierDelta: { supplierId: input.supplierId, balanceDelta: remaining, purchasedDelta: input.grandTotal },
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Recorded Purchase', 'purchases', `${input.poNumber} · PKR ${input.grandTotal}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, deviceId, state.products, state.bankAccounts, state.suppliers, recordActivity, refreshLocalData, syncNow]
  );

  const createExpense: ErpContextValue['createExpense'] = useCallback(
    async (input) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const expId = sanitizeId('exp');
      const exp: Expense = {
        id: expId,
        ...input,
        deviceId,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('expenses', exp);

      const acc = state.bankAccounts.find((a) => a.id === input.accountId);
      if (acc) {
        await putToStore('bankAccounts', { ...acc, balance: acc.balance - input.amount });
      }

      await putToStore('transactions', {
        id: sanitizeId('tx'),
        type: 'expense',
        direction: 'out',
        amount: input.amount,
        accountId: input.accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        referenceId: expId,
        description: `${input.categoryName}: ${input.description}`,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      });

      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'expense_create',
        collection: 'expenses',
        documentId: expId,
        payload: exp as unknown as Record<string, unknown>,
        accountDeltas: [{ accountId: input.accountId, delta: -input.amount }],
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });

      await recordActivity('Recorded Expense', 'expenses', `${input.categoryName} · PKR ${input.amount}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, deviceId, state.bankAccounts, recordActivity, refreshLocalData, syncNow]
  );

  const addExpenseCategory = useCallback(
    async (name: string) => {
      const cat: ExpenseCategory = { id: sanitizeId('expcat'), name };
      await putToStore('expenseCategories', cat);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'expense_categories', cat.id), { ...cat, createdAt: serverTimestamp() });
      }
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const recordCashInOut: ErpContextValue['recordCashInOut'] = useCallback(
    async ({ direction, amount, accountId, description }) => {
      if (!currentUser || amount <= 0) return;
      const nowIso = new Date().toISOString();
      const txId = sanitizeId('tx');
      const acc = state.bankAccounts.find((a) => a.id === accountId);
      const delta = direction === 'in' ? amount : -amount;
      if (acc) {
        const updatedAcc = { ...acc, balance: acc.balance + delta };
        await putToStore('bankAccounts', updatedAcc);
        if (navigator.onLine && auth.currentUser) {
          await updateDoc(doc(db, 'bank_accounts', acc.id), {
            balance: updatedAcc.balance,
            updatedAt: serverTimestamp(),
          });
        }
      }
      const tx: FinancialTransaction = {
        id: txId,
        type: direction === 'in' ? 'cash_in' : 'cash_out',
        direction,
        amount,
        accountId,
        accountName: acc?.name ?? 'Cash in Hand',
        referenceId: txId,
        description,
        createdByUid: currentUser.uid,
        occurredAt: nowIso,
      };
      await putToStore('transactions', tx);
      if (accountId === 'acc_cash_hand') {
        const openSession = state.cashSessions.find(
          (s) => s.cashierUid === currentUser.uid && s.status === 'open'
        );
        if (openSession) {
          const updatedSession: CashSession = {
            ...openSession,
            cashInTotal: openSession.cashInTotal + (direction === 'in' ? amount : 0),
            cashOutTotal: openSession.cashOutTotal + (direction === 'out' ? amount : 0),
            expectedClosing: openSession.expectedClosing + delta,
          };
          await putToStore('cashSessions', updatedSession);
          await enqueueSyncItem({
            id: sanitizeId('sq'),
            operation: 'cash_session_upsert',
            collection: 'cash_sessions',
            documentId: updatedSession.id,
            payload: updatedSession as unknown as Record<string, unknown>,
            createdAtIso: nowIso,
            attempts: 0,
            status: 'pending',
          });
        }
      }
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'transactions', txId), { ...tx, createdAt: serverTimestamp() });
      }
      await recordActivity(direction === 'in' ? 'Cash In Entry' : 'Cash Out Entry', 'accounting', `${description} · PKR ${amount}`);
      await refreshLocalData();
    },
    [currentUser, state.bankAccounts, state.cashSessions, recordActivity, refreshLocalData]
  );

  const openCashSession = useCallback(
    async (openingBalance: number) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const session: CashSession = {
        id: sanitizeId('cs'),
        cashierUid: currentUser.uid,
        cashierName: currentUser.name,
        deviceId,
        openingBalance,
        cashSalesTotal: 0,
        cashInTotal: 0,
        cashOutTotal: 0,
        expectedClosing: openingBalance,
        status: 'open',
        openedAt: nowIso,
      };
      await putToStore('cashSessions', session);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'cash_session_upsert',
        collection: 'cash_sessions',
        documentId: session.id,
        payload: session as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, deviceId, refreshLocalData, syncNow]
  );

  const closeCashSession = useCallback(
    async (session: CashSession, actualClosing: number) => {
      const nowIso = new Date().toISOString();
      const updated: CashSession = {
        ...session,
        actualClosing,
        status: 'closed',
        closedAt: nowIso,
      };
      await putToStore('cashSessions', updated);
      await enqueueSyncItem({
        id: sanitizeId('sq'),
        operation: 'cash_session_upsert',
        collection: 'cash_sessions',
        documentId: session.id,
        payload: updated as unknown as Record<string, unknown>,
        createdAtIso: nowIso,
        attempts: 0,
        status: 'pending',
      });
      await recordActivity('Closed Cash Register', 'accounting', `Expected PKR ${session.expectedClosing}, Actual PKR ${actualClosing}`);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [recordActivity, refreshLocalData, syncNow]
  );

  const upsertBankAccount = useCallback(
    async (acc: BankAccount) => {
      const cleanAcc: BankAccount = {
        id: acc.id,
        name: acc.name,
        type: acc.type,
        ...(acc.accountNumber !== undefined ? { accountNumber: acc.accountNumber } : {}),
        ...(acc.bankName !== undefined ? { bankName: acc.bankName } : {}),
        balance: acc.balance,
      };
      await putToStore('bankAccounts', cleanAcc);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'bank_accounts', cleanAcc.id), { ...cleanAcc, updatedAt: serverTimestamp() }, { merge: true });
      }
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const inviteEmployee: ErpContextValue['inviteEmployee'] = useCallback(
    async ({ email, name, roleId, roleName }) => {
      const id = sanitizeId('inv');
      const invite: EmployeeInvite = {
        id,
        email: email.trim().toLowerCase(),
        name,
        roleId,
        roleName,
        active: true,
      };
      await putToStore('employeeInvites', invite);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'employee_invites', id), { ...invite, createdAt: serverTimestamp() });
      }
      await recordActivity('Invited Employee', 'employees', `${name} (${email}) as ${roleName}`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const updateEmployeeRole = useCallback(
    async (user: UserProfile, roleId: string, roleName: string, active: boolean) => {
      const updated: UserProfile = { ...user, roleId, roleName, active };
      await putToStore('users', updated);
      await putToStore('staffDirectory', {
        uid: user.uid,
        name: user.name,
        roleId,
        roleName,
        active,
      });
      if (navigator.onLine && auth.currentUser) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', user.uid), { roleId, roleName, active, updatedAt: serverTimestamp() });
        batch.set(
          doc(db, 'staff_directory', user.uid),
          { uid: user.uid, name: user.name, roleId, roleName, active, updatedAt: serverTimestamp() },
          { merge: true }
        );
        if (roleId === 'admin' && active) {
          batch.set(doc(db, 'admins', user.uid), {
            uid: user.uid,
            email: user.email,
            name: user.name,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      await recordActivity('Updated Staff Role', 'employees', `${user.name} -> ${roleName} (${active ? 'Active' : 'Suspended'})`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const upsertRole = useCallback(
    async (role: RoleRecord) => {
      const cleanRole: RoleRecord = {
        id: role.id,
        name: role.name,
        ...(role.description !== undefined ? { description: role.description } : {}),
        isSystem: role.isSystem,
        permissions: role.permissions,
      };
      await putToStore('roles', cleanRole);
      if (navigator.onLine && auth.currentUser) {
        const roleRef = doc(db, 'roles', cleanRole.id);
        const existingSnap = await getDoc(roleRef);
        if (existingSnap.exists()) {
          await updateDoc(roleRef, {
            name: cleanRole.name,
            ...(cleanRole.description !== undefined ? { description: cleanRole.description } : {}),
            isSystem: cleanRole.isSystem,
            permissions: cleanRole.permissions,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(roleRef, {
            ...cleanRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await recordActivity('Saved Role Permissions', 'employees', `Role: ${role.name}`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const toggleDeviceRevoke = useCallback(
    async (device: DeviceRecord) => {
      const next = { ...device, revoked: !device.revoked };
      await putToStore('devices', next);
      if (navigator.onLine && auth.currentUser) {
        await updateDoc(doc(db, 'devices', device.id), {
          revoked: next.revoked,
          updatedAt: serverTimestamp(),
        });
      }
      await recordActivity(next.revoked ? 'Revoked Device' : 'Restored Device', 'devices', `${device.deviceName} (${device.id})`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const clockAttendance = useCallback(
    async (status: AttendanceRecord['status']) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const todayKey = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi' }).format(new Date()).replace(/\//g, '-');
      const existing = state.attendance.find((a) => a.uid === currentUser.uid && a.date === todayKey);
      if (existing && !existing.checkOut) {
        const updated: AttendanceRecord = { ...existing, checkOut: nowIso };
        await putToStore('attendance', updated);
        if (navigator.onLine && auth.currentUser) {
          await updateDoc(doc(db, 'attendance', existing.id), { checkOut: nowIso });
        }
      } else {
        const id = sanitizeId('att');
        const rec: AttendanceRecord = {
          id,
          uid: currentUser.uid,
          userName: currentUser.name,
          date: todayKey,
          status,
          checkIn: nowIso,
        };
        await putToStore('attendance', rec);
        if (navigator.onLine && auth.currentUser) {
          await setDoc(doc(db, 'attendance', id), { ...rec, createdAt: serverTimestamp() });
        }
      }
      await refreshLocalData();
    },
    [currentUser, state.attendance, refreshLocalData]
  );

  const markNotificationRead = useCallback(
    async (notif: NotificationItem) => {
      await putToStore('notifications', { ...notif, read: true });
      if (navigator.onLine && auth.currentUser) {
        try {
          await updateDoc(doc(db, 'notifications', notif.id), { read: true });
        } catch {
          // Non-fatal
        }
      }
      await refreshLocalData();
    },
    [refreshLocalData]
  );

  const postAnnouncement = useCallback(
    async (title: string, message: string) => {
      if (!currentUser) return;
      const id = sanitizeId('notif');
      const item: NotificationItem = {
        id,
        type: 'announcement',
        title,
        message,
        read: false,
        createdByUid: currentUser.uid,
        createdAt: new Date().toISOString(),
      };
      await putToStore('notifications', item);
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'notifications', id), { ...item, createdAt: serverTimestamp() });
      }
      await refreshLocalData();
    },
    [currentUser, refreshLocalData]
  );

  const updateSettings = useCallback(
    async (next: BusinessSettings) => {
      const cleanSettings: BusinessSettings = {
        businessName: next.businessName,
        ownerName: next.ownerName,
        email: next.email,
        ...(next.phone !== undefined ? { phone: next.phone } : {}),
        location: next.location,
        currency: next.currency,
        timezone: next.timezone,
        dateFormat: next.dateFormat,
        defaultTaxRate: next.defaultTaxRate,
        ...(next.invoiceFooter !== undefined ? { invoiceFooter: next.invoiceFooter } : {}),
        defaultInvoiceFormat: next.defaultInvoiceFormat,
        ...(next.autoBackupEnabled !== undefined ? { autoBackupEnabled: next.autoBackupEnabled } : {}),
        ...(next.sessionTimeoutMinutes !== undefined ? { sessionTimeoutMinutes: next.sessionTimeoutMinutes } : {}),
        ...(next.signatureDataUrl ? { signatureDataUrl: next.signatureDataUrl } : {}),
      };
      await putToStore('settings', { ...cleanSettings, id: 'primary' });
      if (navigator.onLine && auth.currentUser) {
        await setDoc(doc(db, 'business_settings', 'primary'), {
          ...cleanSettings,
          updatedAt: serverTimestamp(),
        });
      }
      await recordActivity('Updated Business Settings', 'settings', `Currency ${cleanSettings.currency}, Tax ${cleanSettings.defaultTaxRate}%`);
      await refreshLocalData();
    },
    [recordActivity, refreshLocalData]
  );

  const resolveConflict = useCallback(
    async (conflict: SyncConflict, strategy: 'accept_local' | 'discard_local') => {
      if (!currentUser) return;
      await resolveConflictAdmin(conflict, strategy, currentUser.uid);
      await refreshLocalData();
      if (navigator.onLine) void syncNow();
    },
    [currentUser, refreshLocalData, syncNow]
  );

  const seedStarterCatalog = useCallback(async () => {
    if (!currentUser) return;
    await seedSampleJampurCatalog(currentUser.uid);
    await refreshLocalData();
    notifyToast('success', 'Starter Catalog Added', 'Sample Jampur trading products, customers, and suppliers are ready.');
  }, [currentUser, refreshLocalData, notifyToast]);

  const seedPack = useCallback(
    async (packId: CatalogPackId): Promise<number> => {
      if (!currentUser) return 0;
      const count = await seedCatalogPack(packId, currentUser.uid);
      await refreshLocalData();
      notifyToast('success', 'Store Pack Loaded', `Added ${count} products into your inventory (offline-ready).`);
      return count;
    },
    [currentUser, refreshLocalData, notifyToast]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        business: state.settings.businessName,
        version: '1.0',
        data: state,
      },
      null,
      2
    );
  }, [state]);

  const restoreBackupJson = useCallback(
    async (jsonStr: string) => {
      const parsed = JSON.parse(jsonStr) as { data?: Partial<ErpState> };
      if (!parsed?.data) throw new Error('Invalid backup archive format.');
      const d = parsed.data;
      if (Array.isArray(d.products)) {
        for (const p of d.products) await putToStore('products', p);
      }
      if (Array.isArray(d.customers)) {
        for (const c of d.customers) await putToStore('customers', c);
      }
      if (Array.isArray(d.suppliers)) {
        for (const s of d.suppliers) await putToStore('suppliers', s);
      }
      if (Array.isArray(d.sales)) {
        for (const s of d.sales) await putToStore('sales', s);
      }
      if (Array.isArray(d.expenses)) {
        for (const e of d.expenses) await putToStore('expenses', e);
      }
      if (d.settings) {
        await putToStore('settings', { ...d.settings, id: 'primary' });
      }
      await refreshLocalData();
      notifyToast('success', 'Backup Restored', 'Local database records restored from backup file.');
    },
    [refreshLocalData, notifyToast]
  );

  const value: ErpContextValue = {
    ...state,
    authReady,
    isAuthenticated: !!currentUser && !deviceRevoked,
    isOfflineSession,
    currentUser,
    ownerUser,
    activeOperator,
    counterOperators,
    upsertCounterOperator,
    deleteCounterOperator,
    switchActiveOperator,
    branches,
    activeBranch,
    addBranch,
    setActiveBranch,
    deviceId,
    deviceRevoked,
    isOnline,
    isSyncing,
    syncProgress,
    lastSyncAt,
    lastSyncError,
    offlineHint,
    activeOfflineSession,
    storeExtras,
    updateStoreExtras,
    theme,
    toggleTheme,
    lang,
    setLang,
    toggleLang,
    t,
    mediaMap,
    saveProductPhoto,
    saveSaleAttachment,
    saveBusinessSignature,
    removeLocalMedia,
    toasts,
    dismissToast,
    notifyToast,
    loginWithGoogle,
    unlockWithOfflinePin,
    resumeOfflineSession,
    activateOfflineMode,
    setupDevicePin,
    logout,
    syncNow,
    refreshLocalData,
    can,
    completeSale,
    cancelSale,
    collectSaleBalance,
    processReturn,
    upsertProduct,
    deleteProduct,
    adjustStock,
    addCategory,
    addBrand,
    addUnit,
    upsertOrderBook,
    updateOrderBookStatus,
    receivePurchaseOrder,
    recordInvestment,
    recordPayroll,
    isLocked,
    lockTerminal,
    unlockTerminalLock,
    importExternalDataset,
    upsertCustomer,
    deleteCustomer,
    recordPartyPayment,
    upsertSupplier,
    createPurchase,
    createExpense,
    addExpenseCategory,
    recordCashInOut,
    openCashSession,
    closeCashSession,
    upsertBankAccount,
    inviteEmployee,
    updateEmployeeRole,
    upsertRole,
    toggleDeviceRevoke,
    clockAttendance,
    markNotificationRead,
    postAnnouncement,
    updateSettings,
    resolveConflict,
    seedStarterCatalog,
    seedPack,
    exportBackupJson,
    restoreBackupJson,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
