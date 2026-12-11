export type InvoiceFormat = 'a4' | 'a5' | '58mm' | '80mm';

export type ModuleKey =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'sales'
  | 'purchases'
  | 'customers'
  | 'suppliers'
  | 'accounting'
  | 'expenses'
  | 'reports'
  | 'employees'
  | 'devices'
  | 'notifications'
  | 'settings';

export type NavKey =
  | 'mart_pos'
  | 'classic_pos'
  | 'sales'
  | 'party'
  | 'suppliers'
  | 'order_book'
  | 'products'
  | 'stock'
  | 'expiry_watch'
  | 'order_stock'
  | 'reorder_stock'
  | 'barcode_labels'
  | 'taxonomy'
  | 'purchases'
  | 'accounts'
  | 'expenses'
  | 'investment'
  | 'roznamcha'
  | 'ledger_book'
  | 'reports'
  | 'admin_panel'
  | 'hr'
  | 'devices'
  | 'parallel_run'
  | 'security_pin'
  | 'settings'
  | 'appearance'
  | 'printer_hardware'
  | 'help';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export type RolePermissions = Record<ModuleKey, Record<PermissionAction, boolean>>;

export interface RoleRecord {
  id: string;
  name: string;
  description?: string;
  isSystem: boolean;
  permissions: RolePermissions;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  roleId: string;
  roleName: string;
  active: boolean;
  devicePinHash?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffDirectoryEntry {
  uid: string;
  name: string;
  roleId: string;
  roleName: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface CounterOperator {
  id: string;
  name: string;
  roleId: string;
  roleName: string;
  pinHash?: string;
  branchName?: string;
  active: boolean;
  createdAt: string;
}

export interface ShopBranch {
  id: string;
  name: string;
  city: string;
  isMain?: boolean;
}

export interface EmployeeInvite {
  id: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  active: boolean;
  createdAt?: unknown;
}

export interface DeviceRecord {
  id: string;
  deviceName: string;
  platform: string;
  ownerUid: string;
  ownerEmail: string;
  revoked: boolean;
  pendingSyncCount: number;
  lastSyncAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductCategory {
  id: string;
  name: string;
  description?: string;
  createdAt?: unknown;
}

export interface ProductBrand {
  id: string;
  name: string;
  createdAt?: unknown;
}

export interface ProductUnit {
  id: string;
  name: string;
  shortCode: string;
  createdAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  brandId?: string;
  brandName?: string;
  unit: string;
  purchasePrice: number;
  retailPrice: number;
  wholesalePrice: number;
  taxRate: number;
  stockQuantity: number;
  minStockAlert: number;
  maxStockLimit: number;
  variation?: string;
  batchNumber?: string;
  expiryDate?: string;
  imageUrl?: string;
  active: boolean;
  updatedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StockMovementType =
  | 'sale'
  | 'purchase'
  | 'adjustment'
  | 'transfer'
  | 'damaged'
  | 'return'
  | 'physical_count';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityChange: number;
  previousQty: number;
  newQty: number;
  referenceId: string;
  notes?: string;
  deviceId: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  creditLimit: number;
  outstandingBalance: number;
  totalSpent: number;
  notes?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supplier {
  id: string;
  name: string;
  company?: string;
  phone: string;
  email?: string;
  address?: string;
  outstandingBalance: number;
  totalPurchased: number;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  purchasePrice: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
}

export type PaymentMethod = 'cash' | 'bank_transfer' | 'card' | 'credit' | 'split';

export interface PaymentBreakdown {
  cash?: number;
  bank_transfer?: number;
  card?: number;
  credit?: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  cashierUid: string;
  cashierName: string;
  deviceId: string;
  items: SaleItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  amountPaid: number;
  remainingBalance: number;
  paymentMethod: PaymentMethod;
  paymentBreakdown?: PaymentBreakdown;
  paymentStatus: 'paid' | 'partial' | 'credit' | 'refunded' | 'cancelled';
  status: 'completed' | 'held' | 'cancelled' | 'returned';
  offlineCreated: boolean;
  notes?: string;
  occurredAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  syncStatus?: 'synced' | 'pending' | 'conflict';
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  taxAmount: number;
  lineTotal: number;
}

export interface Purchase {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  supplierInvoiceNo?: string;
  items: PurchaseItem[];
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  amountPaid: number;
  remainingBalance: number;
  paymentStatus: 'paid' | 'partial' | 'pending';
  status: 'received' | 'ordered' | 'returned' | 'cancelled';
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  categoryId: string;
  categoryName: string;
  description: string;
  amount: number;
  paymentMethod: 'cash' | 'bank_transfer' | 'card';
  accountId: string;
  receiptRef?: string;
  deviceId: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  partyType: 'customer' | 'supplier';
  partyId: string;
  partyName: string;
  referenceId?: string;
  amount: number;
  paymentMethod: 'cash' | 'bank_transfer' | 'card';
  accountId: string;
  notes?: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface BankAccount {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'mobile_wallet';
  accountNumber?: string;
  bankName?: string;
  balance: number;
  updatedAt?: unknown;
}

export interface CashSession {
  id: string;
  cashierUid: string;
  cashierName: string;
  deviceId: string;
  openingBalance: number;
  cashSalesTotal: number;
  cashInTotal: number;
  cashOutTotal: number;
  expectedClosing: number;
  actualClosing?: number;
  status: 'open' | 'closed';
  openedAt: string;
  closedAt?: string;
  createdAt?: unknown;
}

export interface FinancialTransaction {
  id: string;
  type:
    | 'sale_income'
    | 'purchase_outflow'
    | 'expense'
    | 'customer_payment'
    | 'supplier_payment'
    | 'cash_in'
    | 'cash_out'
    | 'refund'
    | 'investment_in'
    | 'investment_withdraw'
    | 'payroll';
  direction: 'in' | 'out';
  amount: number;
  accountId: string;
  accountName: string;
  referenceId: string;
  description: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface OrderBookEntry {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  phone: string;
  deliveryDate: string;
  items: SaleItem[];
  totalAmount: number;
  advancePaid: number;
  status: 'pending' | 'confirmed' | 'delivered' | 'cancelled';
  notes?: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvestmentRecord {
  id: string;
  partnerName: string;
  kind: 'invest' | 'withdraw';
  amount: number;
  accountId: string;
  accountName: string;
  notes?: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface PayrollRecord {
  id: string;
  uid: string;
  employeeName: string;
  month: string;
  basicSalary: number;
  bonus: number;
  deduction: number;
  netPaid: number;
  accountId: string;
  status: 'paid' | 'advance';
  notes?: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface ReturnRecord {
  id: string;
  kind: 'sale_return' | 'purchase_return';
  referenceId: string;
  referenceNumber: string;
  partyName: string;
  items: { productId: string; productName: string; quantity: number; amount: number }[];
  refundAmount: number;
  reason?: string;
  createdByUid: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  uid: string;
  userName: string;
  date: string;
  status: 'present' | 'late' | 'absent' | 'half_day';
  checkIn: string;
  checkOut?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  type: 'low_stock' | 'sale' | 'purchase' | 'payment_reminder' | 'sync' | 'announcement';
  title: string;
  message: string;
  read: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  uid: string;
  userName: string;
  action: string;
  module: string;
  details: string;
  deviceId: string;
  createdAt?: unknown;
}

export interface SyncLog {
  id: string;
  deviceId: string;
  deviceName: string;
  uid: string;
  syncedCount: number;
  conflictCount: number;
  status: 'success' | 'partial' | 'error' | 'conflict';
  details: string;
  occurredAt: string;
  createdAt?: unknown;
}

export interface BusinessSettings {
  businessName: string;
  ownerName: string;
  email: string;
  phone?: string;
  location: string;
  currency: string;
  timezone: string;
  dateFormat: string;
  defaultTaxRate: number;
  invoiceFooter?: string;
  defaultInvoiceFormat: InvoiceFormat;
  autoBackupEnabled?: boolean;
  sessionTimeoutMinutes?: number;
  signatureDataUrl?: string;
  updatedAt?: unknown;
}

export type SyncOperationType =
  | 'sale_create'
  | 'sale_update'
  | 'customer_create'
  | 'customer_update'
  | 'expense_create'
  | 'stock_adjust'
  | 'product_upsert'
  | 'purchase_create'
  | 'purchase_update'
  | 'payment_create'
  | 'return_create'
  | 'cash_session_upsert'
  | 'account_update'
  | 'order_book_upsert'
  | 'investment_create'
  | 'payroll_create';

export interface SyncQueueItem {
  id: string;
  operation: SyncOperationType;
  collection: string;
  documentId: string;
  payload: Record<string, unknown>;
  stockDeltas?: { productId: string; productName: string; delta: number; expectedPreviousQty: number }[];
  accountDeltas?: { accountId: string; delta: number }[];
  customerDelta?: { customerId: string; balanceDelta: number; spentDelta: number };
  supplierDelta?: { supplierId: string; balanceDelta: number; purchasedDelta: number };
  createdAtIso: string;
  attempts: number;
  lastError?: string;
  status: 'pending' | 'syncing' | 'error' | 'conflict';
}

export interface SyncConflict {
  id: string;
  queueItemId: string;
  productId: string;
  productName: string;
  localExpectedQty: number;
  serverActualQty: number;
  localDelta: number;
  referenceId: string;
  detectedAt: string;
  resolved: boolean;
}
