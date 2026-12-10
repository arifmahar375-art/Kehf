import type {
  BankAccount,
  BusinessSettings,
  ExpenseCategory,
  ModuleKey,
  PermissionAction,
  ProductCategory,
  RolePermissions,
  RoleRecord,
} from '../types/erp.ts';

export const ALL_MODULES: { key: ModuleKey; label: string }[] = [
  { key: 'dashboard', label: 'Admin Dashboard' },
  { key: 'pos', label: 'Point of Sale (POS)' },
  { key: 'inventory', label: 'Inventory Management' },
  { key: 'sales', label: 'Sales & Invoices' },
  { key: 'purchases', label: 'Purchases & POs' },
  { key: 'customers', label: 'Customers & CRM' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'accounting', label: 'Accounting & Cashbook' },
  { key: 'expenses', label: 'Expense Management' },
  { key: 'reports', label: 'Reports & Analytics' },
  { key: 'employees', label: 'Employees & Roles' },
  { key: 'devices', label: 'Multi-Device Sync' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'settings', label: 'Admin Settings' },
];

function buildPermissions(
  rules: Partial<Record<ModuleKey, PermissionAction[]>>,
  defaultActions: PermissionAction[] = []
): RolePermissions {
  const out = {} as RolePermissions;
  for (const mod of ALL_MODULES) {
    const allowed = rules[mod.key] ?? defaultActions;
    out[mod.key] = {
      view: allowed.includes('view'),
      create: allowed.includes('create'),
      edit: allowed.includes('edit'),
      delete: allowed.includes('delete'),
    };
  }
  return out;
}

const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete'];

export const SYSTEM_ROLES: RoleRecord[] = [
  {
    id: 'admin',
    name: 'Admin',
    description: 'Complete access to all modules, finances, settings, users, and devices.',
    isSystem: true,
    permissions: buildPermissions({}, ALL_ACTIONS),
  },
  {
    id: 'manager',
    name: 'Manager',
    description: 'Sales, inventory, customers, suppliers, expenses, and operational reports.',
    isSystem: true,
    permissions: buildPermissions({
      dashboard: ['view'],
      pos: ['view', 'create', 'edit'],
      inventory: ['view', 'create', 'edit', 'delete'],
      sales: ['view', 'create', 'edit'],
      purchases: ['view', 'create', 'edit'],
      customers: ['view', 'create', 'edit', 'delete'],
      suppliers: ['view', 'create', 'edit'],
      accounting: ['view', 'create'],
      expenses: ['view', 'create', 'edit'],
      reports: ['view'],
      employees: ['view'],
      devices: ['view'],
      notifications: ['view', 'create', 'edit'],
      settings: ['view'],
    }),
  },
  {
    id: 'cashier',
    name: 'Cashier',
    description: 'Fast POS checkout, invoice printing, customer registration, and shift cash closing.',
    isSystem: true,
    permissions: buildPermissions({
      dashboard: ['view'],
      pos: ['view', 'create'],
      inventory: ['view'],
      sales: ['view', 'create'],
      customers: ['view', 'create'],
      accounting: ['view', 'create'],
      expenses: ['view', 'create'],
      notifications: ['view'],
    }),
  },
  {
    id: 'inventory_manager',
    name: 'Inventory Manager',
    description: 'Products, stock adjustments, transfers, physical counts, purchases, and suppliers.',
    isSystem: true,
    permissions: buildPermissions({
      dashboard: ['view'],
      inventory: ['view', 'create', 'edit', 'delete'],
      purchases: ['view', 'create', 'edit'],
      suppliers: ['view', 'create', 'edit'],
      reports: ['view'],
      notifications: ['view'],
    }),
  },
];

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  businessName: 'Kahf Traders',
  ownerName: 'Khalil Ur Rehman',
  email: 'kahftraders@gmail.com',
  phone: '+92 300 0000000',
  location: 'Jampur, Pakistan',
  currency: 'PKR',
  timezone: 'Asia/Karachi',
  dateFormat: 'DD-MM-YYYY',
  defaultTaxRate: 0,
  invoiceFooter: 'Thank you for trading with Kahf Traders, Jampur. Goods once sold can be exchanged within 7 days with original invoice.',
  defaultInvoiceFormat: 'a4',
  autoBackupEnabled: true,
  sessionTimeoutMinutes: 480,
};

export const DEFAULT_BANK_ACCOUNTS: BankAccount[] = [
  {
    id: 'acc_cash_hand',
    name: 'Cash in Hand (Main Counter)',
    type: 'cash',
    balance: 0,
  },
  {
    id: 'acc_meezan_jampur',
    name: 'Meezan Bank — Jampur Branch',
    type: 'bank',
    bankName: 'Meezan Bank',
    accountNumber: 'PK-MEZN-00419283',
    balance: 0,
  },
  {
    id: 'acc_jazzcash_biz',
    name: 'JazzCash / Easypaisa Merchant',
    type: 'mobile_wallet',
    bankName: 'JazzCash Business',
    accountNumber: '0300-KAHF-POS',
    balance: 0,
  },
];

export const DEFAULT_PRODUCT_CATEGORIES: ProductCategory[] = [
  { id: 'cat_grains', name: 'Grains & Commodities', description: 'Wheat, rice, pulses, and agricultural produce' },
  { id: 'cat_grocery', name: 'General Grocery & Oils', description: 'Cooking oils, flour, sugar, and daily essentials' },
  { id: 'cat_agri', name: 'Agri Inputs & Hardware', description: 'Fertilizers, seeds, tools, and farm supplies' },
  { id: 'cat_beverages', name: 'Beverages & Dairy', description: 'Tea, milk packs, juices, and bottled drinks' },
];

export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { id: 'exp_rent', name: 'Shop & Warehouse Rent' },
  { id: 'exp_utilities', name: 'Electricity & Utilities' },
  { id: 'exp_transport', name: 'Freight & Loading (Mazdoori)' },
  { id: 'exp_salaries', name: 'Staff Salaries & Allowances' },
  { id: 'exp_misc', name: 'Tea, Hospitality & Misc' },
];

export const DEFAULT_PRODUCT_UNITS = [
  { id: 'unit_bag', name: 'Bag', shortCode: 'Bag' },
  { id: 'unit_kg', name: 'Kilogram', shortCode: 'Kg' },
  { id: 'unit_sack', name: 'Sack', shortCode: 'Sack' },
  { id: 'unit_bottle', name: 'Bottle', shortCode: 'Btl' },
  { id: 'unit_pack', name: 'Pack', shortCode: 'Pack' },
  { id: 'unit_carton', name: 'Carton', shortCode: 'Ctn' },
  { id: 'unit_dozen', name: 'Dozen', shortCode: 'Dzn' },
  { id: 'unit_litre', name: 'Litre', shortCode: 'L' },
  { id: 'unit_pcs', name: 'Pieces', shortCode: 'Pcs' },
];

