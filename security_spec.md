# Security Specification — Kahf Traders POS & ERP

## 1. Data Invariants
1. Only authenticated, email-verified users who are registered as active staff (`users/{uid}`) or bootstrapped business owners (`arifmahar375@gmail.com`, `kahftraders@gmail.com`) may access Kahf Traders operational collections.
2. Users cannot self-assign or escalate their own RBAC `roleId` or `roleName` during profile creation or updates; only Admins can modify `roleId`, `roleName`, or `active`.
3. Every single-document ID path variable must satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).
4. Every string field must have an explicit `.size()` bound to prevent resource-exhaustion payloads.
5. Every `create` operation enforces exact `hasAll` and `hasOnly` key sets; every `update` operation runs `isValid[Entity](incoming())` and restricts `affectedKeys().hasOnly(...)` + immutable `createdAt`.
6. Every `createdAt` / `updatedAt` timestamp must equal `request.time`.
7. PII in `users/{userId}` is only readable by the document owner or an Admin.
8. Financial ledgers (`sales`, `purchases`, `expenses`, `payments`, `transactions`, `stock_movements`, `returns`, `activity_logs`, `sync_logs`) preserve transaction history: non-admins cannot delete financial records.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/sales` -> DENIED (`isSignedIn()` fails).
2. Unverified email user writing to `/products/prod_1` -> DENIED (`email_verified == true` fails).
3. Cashier self-updating `/users/{uid}` to set `roleId: 'admin'` -> DENIED (`affectedKeys` + `isAdmin()` fails).
4. Shadow field injection on `/products/prod_1` with `isDiscountBypass: true` -> DENIED (`hasOnly` fails).
5. Oversized ID `/sales/aaaa...(200 chars)` -> DENIED (`isValidId` fails).
6. Oversized string `name` (10KB) on `/customers/cust_1` -> DENIED (`size() <= 120` fails).
7. Forged `cashierUid` on `/sales/sale_1` belonging to another user -> DENIED (`cashierUid == request.auth.uid || isAdmin()`).
8. Client-forged `createdAt` timestamp in the past on `/expenses/exp_1` -> DENIED (`createdAt == request.time`).
9. Non-admin reading another employee's `/users/{otherUid}` PII -> DENIED (`isOwner || isAdmin`).
10. Non-admin deleting a completed `/sales/sale_1` invoice -> DENIED (`allow delete: if isAdmin()`).
11. Unbounded `items` array (> 100 entries) on `/sales/sale_1` -> DENIED (`items.size() <= 100`).
12. Non-admin modifying `/business_settings/primary` -> DENIED (`isAdmin()`).
