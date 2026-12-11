import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { decryptVaultPayload, encryptVaultPayload } from './crypto.ts';
import type {
  ActivityLog,
  AttendanceRecord,
  BankAccount,
  BusinessSettings,
  CashSession,
  Customer,
  DeviceRecord,
  EmployeeInvite,
  Expense,
  ExpenseCategory,
  FinancialTransaction,
  InvestmentRecord,
  NotificationItem,
  OrderBookEntry,
  PaymentRecord,
  PayrollRecord,
  Product,
  ProductBrand,
  ProductCategory,
  ProductUnit,
  Purchase,
  ReturnRecord,
  RoleRecord,
  Sale,
  StaffDirectoryEntry,
  StockMovement,
  Supplier,
  SyncConflict,
  SyncLog,
  SyncQueueItem,
  UserProfile,
} from '../types/erp.ts';

export type StoreName =
  | 'products'
  | 'categories'
  | 'brands'
  | 'units'
  | 'customers'
  | 'suppliers'
  | 'sales'
  | 'orderBook'
  | 'purchases'
  | 'expenses'
  | 'expenseCategories'
  | 'payments'
  | 'bankAccounts'
  | 'cashSessions'
  | 'transactions'
  | 'investments'
  | 'payroll'
  | 'stockMovements'
  | 'returns'
  | 'roles'
  | 'users'
  | 'staffDirectory'
  | 'employeeInvites'
  | 'devices'
  | 'attendance'
  | 'notifications'
  | 'activityLogs'
  | 'syncLogs'
  | 'settings'
  | 'syncQueue'
  | 'syncConflicts'
  | 'authVault';

interface KahfErpDB extends DBSchema {
  products: { key: string; value: Product };
  categories: { key: string; value: ProductCategory };
  brands: { key: string; value: ProductBrand };
  units: { key: string; value: ProductUnit };
  customers: { key: string; value: Customer };
  suppliers: { key: string; value: Supplier };
  sales: { key: string; value: Sale };
  orderBook: { key: string; value: OrderBookEntry };
  purchases: { key: string; value: Purchase };
  expenses: { key: string; value: Expense };
  expenseCategories: { key: string; value: ExpenseCategory };
  payments: { key: string; value: PaymentRecord };
  bankAccounts: { key: string; value: BankAccount };
  cashSessions: { key: string; value: CashSession };
  transactions: { key: string; value: FinancialTransaction };
  investments: { key: string; value: InvestmentRecord };
  payroll: { key: string; value: PayrollRecord };
  stockMovements: { key: string; value: StockMovement };
  returns: { key: string; value: ReturnRecord };
  roles: { key: string; value: RoleRecord };
  users: { key: string; value: UserProfile };
  staffDirectory: { key: string; value: StaffDirectoryEntry };
  employeeInvites: { key: string; value: EmployeeInvite };
  devices: { key: string; value: DeviceRecord };
  attendance: { key: string; value: AttendanceRecord };
  notifications: { key: string; value: NotificationItem };
  activityLogs: { key: string; value: ActivityLog };
  syncLogs: { key: string; value: SyncLog };
  settings: { key: string; value: BusinessSettings & { id: string } };
  syncQueue: { key: string; value: SyncQueueItem };
  syncConflicts: { key: string; value: SyncConflict };
  authVault: { key: string; value: { id: string; cipher: string; expiresAt: number; deviceId: string } };
}

const DB_NAME = 'kahf_traders_erp_v1';
const DB_VERSION = 2;

const ALL_STORES: StoreName[] = [
  'products',
  'categories',
  'brands',
  'units',
  'customers',
  'suppliers',
  'sales',
  'orderBook',
  'purchases',
  'expenses',
  'expenseCategories',
  'payments',
  'bankAccounts',
  'cashSessions',
  'transactions',
  'investments',
  'payroll',
  'stockMovements',
  'returns',
  'roles',
  'users',
  'staffDirectory',
  'employeeInvites',
  'devices',
  'attendance',
  'notifications',
  'activityLogs',
  'syncLogs',
  'settings',
  'syncQueue',
  'syncConflicts',
  'authVault',
];

let dbPromise: Promise<IDBPDatabase<KahfErpDB>> | null = null;

export function getOfflineDb(): Promise<IDBPDatabase<KahfErpDB>> {
  if (!dbPromise) {
    dbPromise = openDB<KahfErpDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const store of ALL_STORES) {
          if (!db.objectStoreNames.contains(store)) {
            const keyPath = store === 'users' || store === 'staffDirectory' ? 'uid' : 'id';
            db.createObjectStore(store, { keyPath });
          }
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllFromStore<T>(store: StoreName): Promise<T[]> {
  const db = await getOfflineDb();
  return (await db.getAll(store)) as unknown as T[];
}

export async function getFromStore<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await getOfflineDb();
  return (await db.get(store, key)) as unknown as T | undefined;
}

export async function putToStore<T>(store: StoreName, item: T): Promise<void> {
  const db = await getOfflineDb();
  await db.put(store, item as never);
}

export async function putManyToStore<T>(store: StoreName, items: T[]): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(store, 'readwrite');
  for (const item of items) {
    tx.store.put(item as never);
  }
  await tx.done;
}

export async function replaceStoreContents<T>(store: StoreName, items: T[]): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(store, 'readwrite');
  await tx.store.clear();
  for (const item of items) {
    tx.store.put(item as never);
  }
  await tx.done;
}

export async function deleteFromStore(store: StoreName, key: string): Promise<void> {
  const db = await getOfflineDb();
  await db.delete(store, key);
}

export interface OfflineVaultSession {
  uid: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  deviceId: string;
  devicePinHash: string;
  authorizedAt: number;
  expiresAt: number;
}

export function getOrCreateDeviceId(): string {
  const key = 'kahf_device_id';
  let existing = localStorage.getItem(key);
  if (!existing) {
    const raw =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    existing = `dev_${raw}`;
    localStorage.setItem(key, existing);
  }
  return existing;
}

export async function saveEncryptedOfflineVault(
  session: OfflineVaultSession,
  pinOrSecret: string
): Promise<void> {
  const cipher = await encryptVaultPayload(session, pinOrSecret);
  await putToStore('authVault', {
    id: 'active_vault',
    cipher,
    expiresAt: session.expiresAt,
    deviceId: session.deviceId,
  });
  // Store lightweight non-sensitive metadata for offline prompt display
  localStorage.setItem(
    'kahf_offline_hint',
    JSON.stringify({
      email: session.email,
      name: session.name,
      roleName: session.roleName,
      deviceId: session.deviceId,
      expiresAt: session.expiresAt,
    })
  );
}

export async function unlockOfflineVault(pinOrSecret: string): Promise<OfflineVaultSession | null> {
  const row = await getFromStore<{ id: string; cipher: string; expiresAt: number; deviceId: string }>(
    'authVault',
    'active_vault'
  );
  if (!row) return null;
  if (Date.now() > row.expiresAt) {
    return null;
  }
  const decrypted = await decryptVaultPayload<OfflineVaultSession>(row.cipher, pinOrSecret);
  if (!decrypted) return null;
  if (Date.now() > decrypted.expiresAt) return null;
  return decrypted;
}

export async function clearOfflineVault(): Promise<void> {
  await deleteFromStore('authVault', 'active_vault');
  localStorage.removeItem('kahf_offline_hint');
}

export function getOfflineVaultHint(): {
  email: string;
  name: string;
  roleName: string;
  deviceId: string;
  expiresAt: number;
} | null {
  try {
    const raw = localStorage.getItem('kahf_offline_hint');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() > parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getLastSyncTimestamp(): string | null {
  return localStorage.getItem('kahf_last_sync_at');
}

export function setLastSyncTimestamp(iso: string): void {
  localStorage.setItem('kahf_last_sync_at', iso);
}

export interface ActiveOfflineSessionCache {
  uid: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  deviceId: string;
  cachedAt: number;
}

const ACTIVE_SESSION_KEY = 'kahf_active_session_cache';

export function saveActiveOfflineSessionCache(profile: UserProfile, deviceId: string): void {
  try {
    const payload: ActiveOfflineSessionCache = {
      uid: profile.uid,
      email: profile.email,
      name: profile.name,
      roleId: profile.roleId,
      roleName: profile.roleName,
      deviceId,
      cachedAt: Date.now(),
    };
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveOfflineSessionCache(): ActiveOfflineSessionCache | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveOfflineSessionCache;
    if (!parsed?.uid || !parsed?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveOfflineSessionCache(): void {
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export interface StoreExtrasConfig {
  raastId: string;
  ntnNumber: string;
  fbrPosId: string;
  showQrOnInvoice: boolean;
}

const STORE_EXTRAS_KEY = 'kahf_store_extras';

export function getStoreExtrasConfig(): StoreExtrasConfig {
  try {
    const raw = localStorage.getItem(STORE_EXTRAS_KEY);
    if (!raw) {
      return {
        raastId: '',
        ntnNumber: '',
        fbrPosId: '',
        showQrOnInvoice: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoreExtrasConfig>;
    return {
      raastId: parsed.raastId ?? '',
      ntnNumber: parsed.ntnNumber ?? '',
      fbrPosId: parsed.fbrPosId ?? '',
      showQrOnInvoice: parsed.showQrOnInvoice ?? true,
    };
  } catch {
    return {
      raastId: '',
      ntnNumber: '',
      fbrPosId: '',
      showQrOnInvoice: true,
    };
  }
}

export function saveStoreExtrasConfig(next: StoreExtrasConfig): void {
  try {
    localStorage.setItem(STORE_EXTRAS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

const COUNTER_OPERATORS_KEY = 'kahf_counter_operators';
const ACTIVE_OPERATOR_KEY = 'kahf_active_operator_id';
const SHOP_BRANCHES_KEY = 'kahf_shop_branches';
const ACTIVE_BRANCH_KEY = 'kahf_active_branch';

export function getCounterOperators(): import('../types/erp.ts').CounterOperator[] {
  try {
    const raw = localStorage.getItem(COUNTER_OPERATORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCounterOperators(list: import('../types/erp.ts').CounterOperator[]): void {
  try {
    localStorage.setItem(COUNTER_OPERATORS_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function getActiveOperatorId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_OPERATOR_KEY);
  } catch {
    return null;
  }
}

export function saveActiveOperatorId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_OPERATOR_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_OPERATOR_KEY);
    }
  } catch {
    // Ignore
  }
}

const DEFAULT_BRANCHES: import('../types/erp.ts').ShopBranch[] = [
  { id: 'branch_main', name: 'Main', city: 'Jampur', isMain: true },
];

export function getShopBranches(): import('../types/erp.ts').ShopBranch[] {
  try {
    const raw = localStorage.getItem(SHOP_BRANCHES_KEY);
    if (!raw) return DEFAULT_BRANCHES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BRANCHES;
  } catch {
    return DEFAULT_BRANCHES;
  }
}

export function saveShopBranches(branches: import('../types/erp.ts').ShopBranch[]): void {
  try {
    localStorage.setItem(SHOP_BRANCHES_KEY, JSON.stringify(branches));
  } catch {
    // Ignore
  }
}

export function getActiveBranchName(): string {
  try {
    return localStorage.getItem(ACTIVE_BRANCH_KEY) || 'Main';
  } catch {
    return 'Main';
  }
}

export function saveActiveBranchName(name: string): void {
  try {
    localStorage.setItem(ACTIVE_BRANCH_KEY, name);
  } catch {
    // Ignore
  }
}

