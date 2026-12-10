import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, auth } from './firebase.ts';
import {
  deleteFromStore,
  getAllFromStore,
  getFromStore,
  getOrCreateDeviceId,
  putManyToStore,
  putToStore,
  replaceStoreContents,
  setLastSyncTimestamp,
} from './offlineDb.ts';
import {
  DEFAULT_BANK_ACCOUNTS,
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_PRODUCT_UNITS,
  SYSTEM_ROLES,
} from './defaults.ts';
import { sanitizeId } from '../utils/formatters.ts';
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

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

export function detectPlatform(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'iOS / iPadOS';
  if (/android/.test(ua)) return 'Android';
  if (/mac os/.test(ua)) return 'macOS Desktop';
  if (/windows/.test(ua)) return 'Windows Desktop';
  if (/linux/.test(ua)) return 'Linux Desktop';
  return 'Web Browser';
}

export function detectDeviceName(): string {
  const plat = detectPlatform();
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  return `${plat}${isStandalone ? ' (Installed App)' : ' Terminal'}`;
}

export async function checkDeviceRevocation(deviceId: string): Promise<boolean> {
  if (!navigator.onLine || !auth.currentUser) return false;
  try {
    const snap = await getDoc(doc(db, 'devices', deviceId));
    if (snap.exists() && snap.data()?.revoked === true) {
      return true;
    }
  } catch {
    // Ignore transient network errors
  }
  return false;
}

export async function bootstrapUserAndWorkspace(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<{ profile: UserProfile; device: DeviceRecord; revoked: boolean }> {
  const uid = firebaseUser.uid;
  const email = (firebaseUser.email || '').toLowerCase();
  const deviceId = getOrCreateDeviceId();

  // Check if user exists in Firestore
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);

  let profile: UserProfile;
  const isOwnerEmail = email === 'arifmahar375@gmail.com' || email === 'kahftraders@gmail.com';

  if (userSnap.exists()) {
    profile = userSnap.data() as UserProfile;
  } else {
    // Check if an admin invited this email
    let roleId = isOwnerEmail ? 'admin' : 'cashier';
    let roleName = isOwnerEmail ? 'Admin' : 'Cashier';
    let name = firebaseUser.displayName || (isOwnerEmail ? 'Khalil Ur Rehman' : email.split('@')[0] || 'Staff');

    if (!isOwnerEmail && email) {
      try {
        const invQ = query(collection(db, 'employee_invites'), where('email', '==', email), limit(1));
        const invSnap = await getDocs(invQ);
        if (!invSnap.empty) {
          const inv = invSnap.docs[0].data() as EmployeeInvite;
          roleId = inv.roleId;
          roleName = inv.roleName;
          name = inv.name || name;
        }
      } catch {
        // Fallback to default cashier role
      }
    }

    const newProfile: UserProfile = {
      uid,
      name,
      email,
      roleId,
      roleName,
      active: true,
    };

    await setDoc(userRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (isOwnerEmail) {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        name,
        createdAt: serverTimestamp(),
      });
    }

    profile = newProfile;
  }

  // Upsert non-PII staff directory entry
  await setDoc(
    doc(db, 'staff_directory', uid),
    {
      uid,
      name: profile.name,
      roleId: profile.roleId,
      roleName: profile.roleName,
      active: profile.active,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // If Admin, ensure baseline system roles, settings, accounts, and categories exist once
  if (profile.roleId === 'admin' || isOwnerEmail) {
    const settingsRef = doc(db, 'business_settings', 'primary');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      const batch = writeBatch(db);
      batch.set(settingsRef, {
        ...DEFAULT_BUSINESS_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      for (const r of SYSTEM_ROLES) {
        batch.set(doc(db, 'roles', r.id), {
          ...r,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const acc of DEFAULT_BANK_ACCOUNTS) {
        batch.set(doc(db, 'bank_accounts', acc.id), {
          ...acc,
          updatedAt: serverTimestamp(),
        });
      }
      for (const cat of DEFAULT_PRODUCT_CATEGORIES) {
        batch.set(doc(db, 'product_categories', cat.id), {
          ...cat,
          createdAt: serverTimestamp(),
        });
      }
      for (const expCat of DEFAULT_EXPENSE_CATEGORIES) {
        batch.set(doc(db, 'expense_categories', expCat.id), {
          ...expCat,
          createdAt: serverTimestamp(),
        });
      }
      for (const u of DEFAULT_PRODUCT_UNITS) {
        batch.set(doc(db, 'product_units', u.id), {
          ...u,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  }

  // Register or verify device
  const deviceRef = doc(db, 'devices', deviceId);
  const deviceSnap = await getDoc(deviceRef);
  let device: DeviceRecord;
  const nowIso = new Date().toISOString();

  if (deviceSnap.exists()) {
    device = deviceSnap.data() as DeviceRecord;
    if (device.revoked) {
      return { profile, device, revoked: true };
    }
    await updateDoc(deviceRef, {
      lastSyncAt: nowIso,
      updatedAt: serverTimestamp(),
    });
  } else {
    device = {
      id: deviceId,
      deviceName: detectDeviceName(),
      platform: detectPlatform(),
      ownerUid: uid,
      ownerEmail: email,
      revoked: false,
      pendingSyncCount: 0,
      lastSyncAt: nowIso,
    };
    await setDoc(deviceRef, {
      ...device,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return { profile, device, revoked: false };
}

export async function pullAllFromCloud(roleId: string, uid: string): Promise<void> {
  const isManagerOrAdmin = roleId === 'admin' || roleId === 'manager';
  const isInventory = isManagerOrAdmin || roleId === 'inventory_manager';

  const safeFetch = async <T>(
    colName: string,
    storeName: Parameters<typeof replaceStoreContents>[0],
    customQuery?: ReturnType<typeof query>
  ) => {
    try {
      const q = customQuery ?? query(collection(db, colName), limit(300));
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id } as unknown as T));
      await replaceStoreContents(storeName, items);
    } catch (err) {
      console.warn(`Sync pull skipped/partial for ${colName}:`, err);
    }
  };

  await Promise.all([
    safeFetch<Product>('products', 'products'),
    safeFetch<ProductCategory>('product_categories', 'categories'),
    safeFetch<ProductBrand>('product_brands', 'brands'),
    safeFetch<ProductUnit>('product_units', 'units'),
    safeFetch<Customer>('customers', 'customers'),
    safeFetch<Supplier>('suppliers', 'suppliers'),
    safeFetch<RoleRecord>('roles', 'roles'),
    safeFetch<BankAccount>('bank_accounts', 'bankAccounts'),
    safeFetch<ExpenseCategory>('expense_categories', 'expenseCategories'),
    safeFetch<StockMovement>('stock_movements', 'stockMovements'),
    safeFetch<NotificationItem>('notifications', 'notifications'),
    safeFetch<StaffDirectoryEntry>('staff_directory', 'staffDirectory'),
    safeFetch<BusinessSettings & { id: string }>('business_settings', 'settings'),
    safeFetch<Sale>(
      'sales',
      'sales',
      isManagerOrAdmin ? query(collection(db, 'sales'), limit(300)) : query(collection(db, 'sales'), where('cashierUid', '==', uid), limit(200))
    ),
    safeFetch<OrderBookEntry>(
      'order_book',
      'orderBook',
      isManagerOrAdmin ? query(collection(db, 'order_book'), limit(200)) : query(collection(db, 'order_book'), where('createdByUid', '==', uid), limit(150))
    ),
    safeFetch<Expense>(
      'expenses',
      'expenses',
      isManagerOrAdmin ? query(collection(db, 'expenses'), limit(300)) : query(collection(db, 'expenses'), where('createdByUid', '==', uid), limit(200))
    ),
    safeFetch<PaymentRecord>(
      'payments',
      'payments',
      isManagerOrAdmin ? query(collection(db, 'payments'), limit(300)) : query(collection(db, 'payments'), where('createdByUid', '==', uid), limit(200))
    ),
    safeFetch<CashSession>(
      'cash_sessions',
      'cashSessions',
      isManagerOrAdmin ? query(collection(db, 'cash_sessions'), limit(150)) : query(collection(db, 'cash_sessions'), where('cashierUid', '==', uid), limit(100))
    ),
    safeFetch<FinancialTransaction>(
      'transactions',
      'transactions',
      isManagerOrAdmin ? query(collection(db, 'transactions'), limit(300)) : query(collection(db, 'transactions'), where('createdByUid', '==', uid), limit(200))
    ),
    safeFetch<ReturnRecord>(
      'returns',
      'returns',
      isManagerOrAdmin ? query(collection(db, 'returns'), limit(150)) : query(collection(db, 'returns'), where('createdByUid', '==', uid), limit(100))
    ),
    safeFetch<AttendanceRecord>(
      'attendance',
      'attendance',
      isManagerOrAdmin ? query(collection(db, 'attendance'), limit(200)) : query(collection(db, 'attendance'), where('uid', '==', uid), limit(100))
    ),
    safeFetch<PayrollRecord>(
      'hr_payroll',
      'payroll',
      isManagerOrAdmin ? query(collection(db, 'hr_payroll'), limit(200)) : query(collection(db, 'hr_payroll'), where('uid', '==', uid), limit(50))
    ),
    safeFetch<DeviceRecord>(
      'devices',
      'devices',
      roleId === 'admin' ? query(collection(db, 'devices'), limit(100)) : query(collection(db, 'devices'), where('ownerUid', '==', uid), limit(50))
    ),
    safeFetch<SyncLog>(
      'sync_logs',
      'syncLogs',
      roleId === 'admin' ? query(collection(db, 'sync_logs'), limit(100)) : query(collection(db, 'sync_logs'), where('uid', '==', uid), limit(50))
    ),
    ...(isManagerOrAdmin ? [safeFetch<InvestmentRecord>('investments', 'investments')] : []),
    ...(isInventory ? [safeFetch<Purchase>('purchases', 'purchases')] : []),
    ...(roleId === 'admin'
      ? [
          safeFetch<UserProfile>('users', 'users'),
          safeFetch<EmployeeInvite>('employee_invites', 'employeeInvites'),
          safeFetch<ActivityLog>('activity_logs', 'activityLogs'),
        ]
      : []),
  ]);

  setLastSyncTimestamp(new Date().toISOString());
}

export async function enqueueSyncItem(item: SyncQueueItem): Promise<void> {
  await putToStore('syncQueue', item);
}

export async function processSyncQueue(
  uid: string,
  roleId: string,
  onProgress?: (done: number, total: number) => void
): Promise<{ synced: number; conflicts: number; errors: number; revoked: boolean }> {
  if (!navigator.onLine || !auth.currentUser) {
    return { synced: 0, conflicts: 0, errors: 0, revoked: false };
  }

  const deviceId = getOrCreateDeviceId();
  const isRevoked = await checkDeviceRevocation(deviceId);
  if (isRevoked) {
    return { synced: 0, conflicts: 0, errors: 0, revoked: true };
  }

  const queue = await getAllFromStore<SyncQueueItem>('syncQueue');
  const pending = queue.filter((q) => q.status !== 'conflict').sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));

  if (pending.length === 0) {
    await pullAllFromCloud(roleId, uid);
    return { synced: 0, conflicts: 0, errors: 0, revoked: false };
  }

  let synced = 0;
  let conflicts = 0;
  let errors = 0;

  for (let i = 0; i < pending.length; i++) {
    const item = pending[i];
    try {
      await putToStore('syncQueue', { ...item, status: 'syncing' });

      // Idempotency check on primary document
      const targetRef = doc(db, item.collection, item.documentId);
      const existingSnap = await getDoc(targetRef);

      if (item.operation === 'sale_create' && existingSnap.exists()) {
        // Already uploaded earlier (UUID idempotency protection prevents duplicate sale)
        await deleteFromStore('syncQueue', item.id);
        synced++;
        onProgress?.(i + 1, pending.length);
        continue;
      }

      // Check for stock conflicts before applying stock deltas
      let hasConflict = false;
      if (item.stockDeltas && item.stockDeltas.length > 0) {
        for (const sd of item.stockDeltas) {
          const prodRef = doc(db, 'products', sd.productId);
          const prodSnap = await getDoc(prodRef);
          if (prodSnap.exists()) {
            const serverQty = Number(prodSnap.data().stockQuantity ?? 0);
            const resulting = serverQty + sd.delta;
            if (serverQty !== sd.expectedPreviousQty && resulting < 0) {
              hasConflict = true;
              const conflict: SyncConflict = {
                id: sanitizeId('conf'),
                queueItemId: item.id,
                productId: sd.productId,
                productName: sd.productName,
                localExpectedQty: sd.expectedPreviousQty,
                serverActualQty: serverQty,
                localDelta: sd.delta,
                referenceId: item.documentId,
                detectedAt: new Date().toISOString(),
                resolved: false,
              };
              await putToStore('syncConflicts', conflict);
            }
          }
        }
      }

      if (hasConflict) {
        await putToStore('syncQueue', {
          ...item,
          status: 'conflict',
          lastError: 'Stock quantity changed on another device causing negative balance. Admin resolution required.',
        });
        conflicts++;
        onProgress?.(i + 1, pending.length);
        continue;
      }

      // Execute atomic Firestore write/transaction
      const cleanPayload = stripUndefined(item.payload);
      // Remove local-only or server-managed timestamp fields
      delete cleanPayload.syncStatus;
      delete cleanPayload.createdAt;
      delete cleanPayload.updatedAt;

      if (item.operation === 'sale_create' || item.operation === 'purchase_create' || item.operation === 'stock_adjust' || item.operation === 'return_create') {
        await runTransaction(db, async (tx) => {
          // 1. Read all referenced docs FIRST (Firestore transaction requirement)
          const prodReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const sd of item.stockDeltas ?? []) {
            const pRef = doc(db, 'products', sd.productId);
            const pSnap = await tx.get(pRef);
            prodReads.push({ ref: pRef, snap: pSnap, delta: sd.delta });
          }

          const accReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const ad of item.accountDeltas ?? []) {
            const aRef = doc(db, 'bank_accounts', ad.accountId);
            const aSnap = await tx.get(aRef);
            accReads.push({ ref: aRef, snap: aSnap, delta: ad.delta });
          }

          let custSnap: Awaited<ReturnType<typeof tx.get>> | null = null;
          let custRef: ReturnType<typeof doc> | null = null;
          if (item.customerDelta && item.customerDelta.customerId !== 'walkin') {
            custRef = doc(db, 'customers', item.customerDelta.customerId);
            custSnap = await tx.get(custRef);
          }

          let supSnap: Awaited<ReturnType<typeof tx.get>> | null = null;
          let supRef: ReturnType<typeof doc> | null = null;
          if (item.supplierDelta) {
            supRef = doc(db, 'suppliers', item.supplierDelta.supplierId);
            supSnap = await tx.get(supRef);
          }

          // 2. Perform all writes
          if (item.operation === 'stock_adjust' || item.operation === 'return_create') {
            tx.set(targetRef, { ...cleanPayload, createdAt: serverTimestamp() });
          } else {
            tx.set(targetRef, {
              ...cleanPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const pr of prodReads) {
            if (pr.snap.exists()) {
              const cur = Number((pr.snap.data() as Record<string, unknown>).stockQuantity ?? 0);
              tx.update(pr.ref, {
                stockQuantity: cur + pr.delta,
                updatedByUid: uid,
                updatedAt: serverTimestamp(),
              });
            }
          }

          for (const ar of accReads) {
            if (ar.snap.exists()) {
              const cur = Number((ar.snap.data() as Record<string, unknown>).balance ?? 0);
              tx.update(ar.ref, {
                balance: cur + ar.delta,
                updatedAt: serverTimestamp(),
              });
            }
          }

          if (custRef && custSnap && custSnap.exists() && item.customerDelta) {
            const cData = custSnap.data() as Record<string, unknown>;
            tx.update(custRef, {
              outstandingBalance: Number(cData.outstandingBalance ?? 0) + item.customerDelta.balanceDelta,
              totalSpent: Number(cData.totalSpent ?? 0) + item.customerDelta.spentDelta,
              updatedAt: serverTimestamp(),
            });
          }

          if (supRef && supSnap && supSnap.exists() && item.supplierDelta) {
            const sData = supSnap.data() as Record<string, unknown>;
            tx.update(supRef, {
              outstandingBalance: Number(sData.outstandingBalance ?? 0) + item.supplierDelta.balanceDelta,
              totalPurchased: Number(sData.totalPurchased ?? 0) + item.supplierDelta.purchasedDelta,
              updatedAt: serverTimestamp(),
            });
          }
        });
      } else if (item.operation === 'expense_create' || item.operation === 'payment_create' || item.operation === 'investment_create' || item.operation === 'payroll_create') {
        await runTransaction(db, async (tx) => {
          const accReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const ad of item.accountDeltas ?? []) {
            const aRef = doc(db, 'bank_accounts', ad.accountId);
            const aSnap = await tx.get(aRef);
            accReads.push({ ref: aRef, snap: aSnap, delta: ad.delta });
          }

          let custRef: ReturnType<typeof doc> | null = null;
          let custSnap: Awaited<ReturnType<typeof tx.get>> | null = null;
          if (item.customerDelta) {
            custRef = doc(db, 'customers', item.customerDelta.customerId);
            custSnap = await tx.get(custRef);
          }

          let supRef: ReturnType<typeof doc> | null = null;
          let supSnap: Awaited<ReturnType<typeof tx.get>> | null = null;
          if (item.supplierDelta) {
            supRef = doc(db, 'suppliers', item.supplierDelta.supplierId);
            supSnap = await tx.get(supRef);
          }

          tx.set(targetRef, { ...cleanPayload, createdAt: serverTimestamp() });

          for (const ar of accReads) {
            if (ar.snap.exists()) {
              const cur = Number((ar.snap.data() as Record<string, unknown>).balance ?? 0);
              tx.update(ar.ref, {
                balance: cur + ar.delta,
                updatedAt: serverTimestamp(),
              });
            }
          }

          if (custRef && custSnap && custSnap.exists() && item.customerDelta) {
            const cData = custSnap.data() as Record<string, unknown>;
            tx.update(custRef, {
              outstandingBalance: Number(cData.outstandingBalance ?? 0) + item.customerDelta.balanceDelta,
              updatedAt: serverTimestamp(),
            });
          }

          if (supRef && supSnap && supSnap.exists() && item.supplierDelta) {
            const sData = supSnap.data() as Record<string, unknown>;
            tx.update(supRef, {
              outstandingBalance: Number(sData.outstandingBalance ?? 0) + item.supplierDelta.balanceDelta,
              updatedAt: serverTimestamp(),
            });
          }
        });
      } else if (item.operation === 'purchase_update') {
        await runTransaction(db, async (tx) => {
          const targetSnap = await tx.get(targetRef);
          const prodReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const sd of item.stockDeltas ?? []) {
            const pRef = doc(db, 'products', sd.productId);
            const pSnap = await tx.get(pRef);
            prodReads.push({ ref: pRef, snap: pSnap, delta: sd.delta });
          }
          const accReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const ad of item.accountDeltas ?? []) {
            const aRef = doc(db, 'bank_accounts', ad.accountId);
            const aSnap = await tx.get(aRef);
            accReads.push({ ref: aRef, snap: aSnap, delta: ad.delta });
          }
          if (targetSnap.exists()) {
            tx.update(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
          }
          for (const pr of prodReads) {
            if (pr.snap.exists()) {
              const cur = Number((pr.snap.data() as Record<string, unknown>).stockQuantity ?? 0);
              tx.update(pr.ref, {
                stockQuantity: cur + pr.delta,
                updatedByUid: uid,
                updatedAt: serverTimestamp(),
              });
            }
          }
          for (const ar of accReads) {
            if (ar.snap.exists()) {
              const cur = Number((ar.snap.data() as Record<string, unknown>).balance ?? 0);
              tx.update(ar.ref, {
                balance: cur + ar.delta,
                updatedAt: serverTimestamp(),
              });
            }
          }
        });
      } else if (item.operation === 'sale_update' && (item.stockDeltas?.length ?? 0) > 0) {
        await runTransaction(db, async (tx) => {
          const targetSnap = await tx.get(targetRef);
          const prodReads: { ref: ReturnType<typeof doc>; snap: Awaited<ReturnType<typeof tx.get>>; delta: number }[] = [];
          for (const sd of item.stockDeltas ?? []) {
            const pRef = doc(db, 'products', sd.productId);
            const pSnap = await tx.get(pRef);
            prodReads.push({ ref: pRef, snap: pSnap, delta: sd.delta });
          }
          if (targetSnap.exists()) {
            tx.update(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
          }
          for (const pr of prodReads) {
            if (pr.snap.exists()) {
              const cur = Number((pr.snap.data() as Record<string, unknown>).stockQuantity ?? 0);
              tx.update(pr.ref, {
                stockQuantity: cur + pr.delta,
                updatedByUid: uid,
                updatedAt: serverTimestamp(),
              });
            }
          }
        });
      } else if (item.operation === 'account_update') {
        if (existingSnap.exists()) {
          await updateDoc(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
        } else {
          await setDoc(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
        }
      } else if (item.operation === 'customer_update' || item.operation === 'sale_update') {
        if (existingSnap.exists()) {
          await updateDoc(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
        } else {
          await setDoc(targetRef, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        // customer_create, product_upsert, cash_session_upsert, order_book_upsert
        if (existingSnap.exists()) {
          await updateDoc(targetRef, { ...cleanPayload, updatedAt: serverTimestamp() });
        } else {
          await setDoc(targetRef, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Also write associated financial transaction or stock movement if sale/expense/payment
      if (item.operation === 'sale_create' && Number(cleanPayload.amountPaid ?? 0) > 0 && cleanPayload.status === 'completed') {
        const txId = sanitizeId('tx');
        await setDoc(doc(db, 'transactions', txId), {
          id: txId,
          type: 'sale_income',
          direction: 'in',
          amount: Number(cleanPayload.amountPaid ?? 0),
          accountId: cleanPayload.paymentMethod === 'bank_transfer' ? 'acc_meezan_jampur' : cleanPayload.paymentMethod === 'card' ? 'acc_jazzcash_biz' : 'acc_cash_hand',
          accountName: cleanPayload.paymentMethod === 'bank_transfer' ? 'Meezan Bank' : cleanPayload.paymentMethod === 'card' ? 'Digital / Card' : 'Cash in Hand',
          referenceId: item.documentId,
          description: `POS Sale ${String(cleanPayload.invoiceNumber ?? '')} (${String(cleanPayload.customerName ?? 'Walk-in')})`,
          createdByUid: uid,
          occurredAt: String(cleanPayload.occurredAt ?? new Date().toISOString()),
          createdAt: serverTimestamp(),
        });
      }

      await deleteFromStore('syncQueue', item.id);
      synced++;
    } catch (err) {
      errors++;
      await putToStore('syncQueue', {
        ...item,
        attempts: item.attempts + 1,
        status: 'error',
        lastError: err instanceof Error ? err.message : 'Sync failed',
      });
    }
    onProgress?.(i + 1, pending.length);
  }

  // Record SyncLog & update device sync metadata
  const nowIso = new Date().toISOString();
  try {
    const logId = sanitizeId('slog');
    await setDoc(doc(db, 'sync_logs', logId), {
      id: logId,
      deviceId,
      deviceName: detectDeviceName(),
      uid,
      syncedCount: synced,
      conflictCount: conflicts,
      status: conflicts > 0 ? 'conflict' : errors > 0 ? 'partial' : 'success',
      details: `Synced ${synced} operations, ${conflicts} conflicts, ${errors} errors.`,
      occurredAt: nowIso,
      createdAt: serverTimestamp(),
    });
    const remainingQueue = await getAllFromStore<SyncQueueItem>('syncQueue');
    await updateDoc(doc(db, 'devices', deviceId), {
      pendingSyncCount: remainingQueue.length,
      lastSyncAt: nowIso,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }

  // Pull fresh cloud snapshot
  await pullAllFromCloud(roleId, uid);
  return { synced, conflicts, errors, revoked: false };
}

export async function seedSampleJampurCatalog(uid: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const sampleProducts: Product[] = [
    {
      id: 'prod_basmati_25kg',
      name: 'Super Kernel Basmati Rice (25 kg Bag)',
      sku: 'KT-GRN-001',
      barcode: '8961000010012',
      categoryId: 'cat_grains',
      categoryName: 'Grains & Commodities',
      brandName: 'Kahf Select',
      unit: 'Bag',
      purchasePrice: 6850,
      retailPrice: 7450,
      wholesalePrice: 7150,
      taxRate: 0,
      stockQuantity: 48,
      minStockAlert: 10,
      maxStockLimit: 200,
      variation: '25 kg',
      batchNumber: 'B-2612-A',
      active: true,
      updatedByUid: uid,
    },
    {
      id: 'prod_atta_20kg',
      name: 'Fine Chakki Wheat Flour (20 kg)',
      sku: 'KT-GRN-002',
      barcode: '8961000010029',
      categoryId: 'cat_grains',
      categoryName: 'Grains & Commodities',
      brandName: 'Jampur Mills',
      unit: 'Bag',
      purchasePrice: 2450,
      retailPrice: 2700,
      wholesalePrice: 2580,
      taxRate: 0,
      stockQuantity: 75,
      minStockAlert: 15,
      maxStockLimit: 300,
      variation: '20 kg',
      batchNumber: 'B-2612-B',
      active: true,
      updatedByUid: uid,
    },
    {
      id: 'prod_sugar_50kg',
      name: 'Refined White Sugar (50 kg)',
      sku: 'KT-GRC-003',
      barcode: '8961000010036',
      categoryId: 'cat_grocery',
      categoryName: 'General Grocery & Oils',
      brandName: 'Indus Sugar',
      unit: 'Sack',
      purchasePrice: 6600,
      retailPrice: 7100,
      wholesalePrice: 6850,
      taxRate: 0,
      stockQuantity: 32,
      minStockAlert: 8,
      maxStockLimit: 150,
      variation: '50 kg',
      active: true,
      updatedByUid: uid,
    },
    {
      id: 'prod_oil_5l',
      name: 'Pure Cooking Oil Bottle (5 Litre)',
      sku: 'KT-GRC-004',
      barcode: '8961000010043',
      categoryId: 'cat_grocery',
      categoryName: 'General Grocery & Oils',
      brandName: 'Dalda',
      unit: 'Bottle',
      purchasePrice: 2350,
      retailPrice: 2590,
      wholesalePrice: 2480,
      taxRate: 0,
      stockQuantity: 64,
      minStockAlert: 12,
      maxStockLimit: 250,
      variation: '5 L',
      expiryDate: '10-12-2027',
      active: true,
      updatedByUid: uid,
    },
    {
      id: 'prod_dap_50kg',
      name: 'DAP Fertilizer Bag (50 kg)',
      sku: 'KT-AGR-005',
      barcode: '8961000010050',
      categoryId: 'cat_agri',
      categoryName: 'Agri Inputs & Hardware',
      brandName: 'Fauji Fertilizer',
      unit: 'Bag',
      purchasePrice: 11400,
      retailPrice: 12100,
      wholesalePrice: 11800,
      taxRate: 0,
      stockQuantity: 18,
      minStockAlert: 20,
      maxStockLimit: 200,
      variation: '50 kg',
      batchNumber: 'FF-992',
      active: true,
      updatedByUid: uid,
    },
    {
      id: 'prod_tea_900g',
      name: 'Tapal Danedar Tea Pack (900 g)',
      sku: 'KT-BEV-006',
      barcode: '8961000010067',
      categoryId: 'cat_beverages',
      categoryName: 'Beverages & Dairy',
      brandName: 'Tapal',
      unit: 'Pack',
      purchasePrice: 1380,
      retailPrice: 1550,
      wholesalePrice: 1460,
      taxRate: 0,
      stockQuantity: 54,
      minStockAlert: 10,
      maxStockLimit: 180,
      variation: '900 g',
      expiryDate: '15-08-2027',
      active: true,
      updatedByUid: uid,
    },
  ];

  const sampleCustomers: Customer[] = [
    {
      id: 'cust_almadina',
      name: 'Al-Madina General Store',
      phone: '+92 301 7741200',
      address: 'Main Bazaar, Jampur',
      creditLimit: 250000,
      outstandingBalance: 18500,
      totalSpent: 142000,
      notes: 'Regular wholesale buyer',
      createdByUid: uid,
    },
    {
      id: 'cust_bismillah',
      name: 'Bismillah Karyana Mart',
      phone: '+92 333 6129940',
      address: 'Dajal Road, Jampur',
      creditLimit: 150000,
      outstandingBalance: 0,
      totalSpent: 86500,
      createdByUid: uid,
    },
  ];

  const sampleSuppliers: Supplier[] = [
    {
      id: 'sup_multan_mills',
      name: 'Haji Abdul Razzaq',
      company: 'Multan Grain & Rice Mills',
      phone: '+92 300 8631100',
      address: 'Grain Market, Multan',
      outstandingBalance: 45000,
      totalPurchased: 420000,
      createdByUid: uid,
    },
    {
      id: 'sup_indus_dist',
      name: 'Tariq Mahmood',
      company: 'Indus Valley Distributors',
      phone: '+92 321 6789012',
      address: 'DG Khan Industrial Area',
      outstandingBalance: 0,
      totalPurchased: 215000,
      createdByUid: uid,
    },
  ];

  await putManyToStore('products', sampleProducts);
  await putManyToStore('customers', sampleCustomers);
  await putManyToStore('suppliers', sampleSuppliers);

  if (navigator.onLine && auth.currentUser) {
    const batch = writeBatch(db);
    for (const p of sampleProducts) {
      batch.set(doc(db, 'products', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const c of sampleCustomers) {
      batch.set(doc(db, 'customers', c.id), {
        ...c,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const s of sampleSuppliers) {
      batch.set(doc(db, 'suppliers', s.id), {
        ...s,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const notifId = sanitizeId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      type: 'low_stock',
      title: 'Low Stock Alert: DAP Fertilizer Bag',
      message: 'DAP Fertilizer Bag (50 kg) has 18 bags remaining (below threshold of 20).',
      read: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
    const logId = sanitizeId('act');
    batch.set(doc(db, 'activity_logs', logId), {
      id: logId,
      uid,
      userName: 'Khalil Ur Rehman',
      action: 'Initialized Starter Catalog',
      module: 'inventory',
      details: `Added ${sampleProducts.length} products, ${sampleCustomers.length} customers, ${sampleSuppliers.length} suppliers at ${nowIso}.`,
      deviceId: getOrCreateDeviceId(),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  }
}

export async function getLocalSnapshot() {
  const [
    products,
    categories,
    brands,
    units,
    customers,
    suppliers,
    sales,
    orderBook,
    purchases,
    expenses,
    expenseCategories,
    payments,
    bankAccounts,
    cashSessions,
    transactions,
    investments,
    payroll,
    stockMovements,
    returns,
    roles,
    users,
    staffDirectory,
    employeeInvites,
    devices,
    attendance,
    notifications,
    activityLogs,
    syncLogs,
    settingsList,
    syncQueue,
    syncConflicts,
  ] = await Promise.all([
    getAllFromStore<Product>('products'),
    getAllFromStore<ProductCategory>('categories'),
    getAllFromStore<ProductBrand>('brands'),
    getAllFromStore<ProductUnit>('units'),
    getAllFromStore<Customer>('customers'),
    getAllFromStore<Supplier>('suppliers'),
    getAllFromStore<Sale>('sales'),
    getAllFromStore<OrderBookEntry>('orderBook'),
    getAllFromStore<Purchase>('purchases'),
    getAllFromStore<Expense>('expenses'),
    getAllFromStore<ExpenseCategory>('expenseCategories'),
    getAllFromStore<PaymentRecord>('payments'),
    getAllFromStore<BankAccount>('bankAccounts'),
    getAllFromStore<CashSession>('cashSessions'),
    getAllFromStore<FinancialTransaction>('transactions'),
    getAllFromStore<InvestmentRecord>('investments'),
    getAllFromStore<PayrollRecord>('payroll'),
    getAllFromStore<StockMovement>('stockMovements'),
    getAllFromStore<ReturnRecord>('returns'),
    getAllFromStore<RoleRecord>('roles'),
    getAllFromStore<UserProfile>('users'),
    getAllFromStore<StaffDirectoryEntry>('staffDirectory'),
    getAllFromStore<EmployeeInvite>('employeeInvites'),
    getAllFromStore<DeviceRecord>('devices'),
    getAllFromStore<AttendanceRecord>('attendance'),
    getAllFromStore<NotificationItem>('notifications'),
    getAllFromStore<ActivityLog>('activityLogs'),
    getAllFromStore<SyncLog>('syncLogs'),
    getAllFromStore<BusinessSettings & { id: string }>('settings'),
    getAllFromStore<SyncQueueItem>('syncQueue'),
    getAllFromStore<SyncConflict>('syncConflicts'),
  ]);

  return {
    products,
    categories: categories.length > 0 ? categories : DEFAULT_PRODUCT_CATEGORIES,
    brands,
    units: units.length > 0 ? units : DEFAULT_PRODUCT_UNITS,
    customers,
    suppliers,
    sales,
    orderBook,
    purchases,
    expenses,
    expenseCategories: expenseCategories.length > 0 ? expenseCategories : DEFAULT_EXPENSE_CATEGORIES,
    payments,
    bankAccounts: bankAccounts.length > 0 ? bankAccounts : DEFAULT_BANK_ACCOUNTS,
    cashSessions,
    transactions,
    investments,
    payroll,
    stockMovements,
    returns,
    roles: roles.length > 0 ? roles : SYSTEM_ROLES,
    users,
    staffDirectory,
    employeeInvites,
    devices,
    attendance,
    notifications,
    activityLogs,
    syncLogs,
    settings: settingsList[0] ?? DEFAULT_BUSINESS_SETTINGS,
    syncQueue,
    syncConflicts,
  };
}

export async function resolveConflictAdmin(
  conflict: SyncConflict,
  strategy: 'accept_local' | 'discard_local',
  uid: string
): Promise<void> {
  if (strategy === 'discard_local') {
    await deleteFromStore('syncQueue', conflict.queueItemId);
  } else {
    const qItem = await getFromStore<SyncQueueItem>('syncQueue', conflict.queueItemId);
    if (qItem) {
      // Force sync by updating expectedPreviousQty to serverActualQty
      const updatedDeltas = (qItem.stockDeltas ?? []).map((sd) =>
        sd.productId === conflict.productId
          ? { ...sd, expectedPreviousQty: conflict.serverActualQty }
          : sd
      );
      await putToStore('syncQueue', {
        ...qItem,
        stockDeltas: updatedDeltas,
        status: 'pending',
        lastError: undefined,
      });
    }
  }
  await putToStore('syncConflicts', { ...conflict, resolved: true });
  if (navigator.onLine && auth.currentUser) {
    const logId = sanitizeId('act');
    await setDoc(doc(db, 'activity_logs', logId), {
      id: logId,
      uid,
      userName: 'Admin',
      action: `Resolved Sync Conflict (${strategy})`,
      module: 'devices',
      details: `Product ${conflict.productName}: local delta ${conflict.localDelta}, server qty ${conflict.serverActualQty}.`,
      deviceId: getOrCreateDeviceId(),
      createdAt: serverTimestamp(),
    });
  }
}
