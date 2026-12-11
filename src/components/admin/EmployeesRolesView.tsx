import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Clock, KeyRound, Plus, Shield, Trash2, UserPlus, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { ALL_MODULES } from '../../lib/defaults.ts';
import { formatDateTimeKarachi, formatPKR, sanitizeId } from '../../utils/formatters.ts';
import type { ModuleKey, PermissionAction, RolePermissions, RoleRecord } from '../../types/erp.ts';

export const EmployeesRolesView: React.FC = () => {
  const {
    users,
    staffDirectory,
    employeeInvites,
    roles,
    attendance,
    sales,
    activityLogs,
    currentUser,
    activeOperator,
    counterOperators,
    branches,
    settings,
    can,
    inviteEmployee,
    updateEmployeeRole,
    upsertRole,
    upsertCounterOperator,
    deleteCounterOperator,
    switchActiveOperator,
    clockAttendance,
    notifyToast,
  } = useErp();

  const [tab, setTab] = useState<'staff' | 'roles' | 'attendance' | 'activity'>('staff');
  const [showInvite, setShowInvite] = useState(false);
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRoleId, setInvRoleId] = useState('cashier');

  const [showCounterModal, setShowCounterModal] = useState(false);
  const [opName, setOpName] = useState('');
  const [opRoleId, setOpRoleId] = useState('cashier');
  const [opPin, setOpPin] = useState('');
  const [opBranch, setOpBranch] = useState(branches[0]?.name || 'Main');

  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);

  const isAdmin = currentUser?.roleId === 'admin';

  const staffPerf = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const s of sales.filter((x) => x.status === 'completed')) {
      const cur = map.get(s.cashierUid) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += s.grandTotal;
      map.set(s.cashierUid, cur);
    }
    return map;
  }, [sales]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const role = roles.find((r) => r.id === invRoleId) ?? roles[0];
    await inviteEmployee({
      email: invEmail.trim(),
      name: invName.trim(),
      roleId: role.id,
      roleName: role.name,
    });
    setShowInvite(false);
    setInvEmail('');
    setInvName('');
    notifyToast('success', 'Employee Invited', `${invName} assigned to ${role.name}.`);
  };

  const openNewRole = () => {
    const perms = {} as RolePermissions;
    for (const m of ALL_MODULES) {
      perms[m.key] = { view: m.key === 'dashboard' || m.key === 'pos', create: m.key === 'pos', edit: false, delete: false };
    }
    setEditingRole({
      id: sanitizeId('role'),
      name: '',
      description: '',
      isSystem: false,
      permissions: perms,
    });
  };

  const togglePerm = (mod: ModuleKey, action: PermissionAction) => {
    if (!editingRole) return;
    setEditingRole({
      ...editingRole,
      permissions: {
        ...editingRole.permissions,
        [mod]: {
          ...editingRole.permissions[mod],
          [action]: !editingRole.permissions[mod]?.[action],
        },
      },
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole?.name.trim()) return;
    await upsertRole({ ...editingRole, name: editingRole.name.trim() });
    setEditingRole(null);
    notifyToast('success', 'Role Saved', `Permissions updated for ${editingRole.name}.`);
  };

  const handleCreateCounterStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opName.trim()) return;
    if (opPin.trim().length < 4) {
      notifyToast('warning', 'PIN Required', 'Enter a 4–8 digit PIN for this staff user.');
      return;
    }
    const role = roles.find((r) => r.id === opRoleId) ?? roles[0];
    await upsertCounterOperator({
      name: opName.trim(),
      roleId: role.id,
      roleName: role.name,
      pin: opPin.trim(),
      branchName: opBranch,
      active: true,
    });
    setShowCounterModal(false);
    setOpName('');
    setOpPin('');
    notifyToast('success', 'Counter User Created', `${opName.trim()} (${role.name}) can now access the counter.`);
  };

  const mergedStaff = users.length > 0 ? users : staffDirectory.map((s) => ({ ...s, email: '—' }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-[#131C28] p-1 overflow-x-auto">
          {(
            [
              { id: 'staff', label: `Employees (${mergedStaff.length})` },
              { id: 'roles', label: `Roles & RBAC (${roles.length})` },
              { id: 'attendance', label: 'Attendance & Shifts' },
              { id: 'activity', label: 'Activity Logs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-[#0C3B2E] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void clockAttendance('present')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-[#B59449]" />
            Clock In / Out
          </button>
          {isAdmin && tab === 'staff' && (
            <>
              <button
                type="button"
                onClick={() => setShowCounterModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5B84B] px-3.5 py-2 text-xs font-bold text-[#0A291F] hover:bg-[#d8ab3e] cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Add Counter User (PIN)
              </button>
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invite Google User
              </button>
            </>
          )}
          {isAdmin && tab === 'roles' && (
            <button
              type="button"
              onClick={openNewRole}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Custom Role
            </button>
          )}
        </div>
      </div>

      {/* Staff Tab */}
      {tab === 'staff' && (
        <div className="space-y-5">
          {/* Counter Staff PIN Accounts (Shared Counter / Multi-Staff Access) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold">Counter User Access (Shared Terminal &amp; Role PINs)</h4>
                <p className="text-xs text-slate-500">
                  Create Cashier, Manager, or Stock accounts with individual PINs to restrict menus, hide costs, and track who issued each bill.
                </p>
              </div>
              {activeOperator && (
                <button
                  type="button"
                  onClick={() => void switchActiveOperator(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 cursor-pointer"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Return to Owner
                </button>
              )}
            </div>
            {counterOperators.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
                <span>No counter staff PIN users added yet. Add a Cashier or Manager to share this register safely.</span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowCounterModal(true)}
                    className="rounded-lg bg-[#0C3B2E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Create First Counter User
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Staff User</th>
                      <th className="px-4 py-2.5 font-medium">Access Role</th>
                      <th className="px-4 py-2.5 font-medium">Branch</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium text-right">Terminal Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {counterOperators.map((op) => {
                      const isCurrent = activeOperator?.id === op.id;
                      return (
                        <tr key={op.id}>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {op.name} {isCurrent ? '· Active Now' : ''}
                          </td>
                          <td className="px-4 py-3 font-medium">{op.roleName}</td>
                          <td className="px-4 py-3 text-slate-500">{op.branchName || 'Main'}</td>
                          <td className="px-4 py-3">
                            <span className={op.active ? 'text-emerald-600 font-semibold' : 'text-rose-500 font-semibold'}>
                              {op.active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {op.active && !isCurrent && (
                                <button
                                  type="button"
                                  onClick={() => void switchActiveOperator(op.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0C3B2E] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  <ArrowRightLeft className="h-3 w-3" />
                                  Switch User
                                </button>
                              )}
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void upsertCounterOperator({
                                        id: op.id,
                                        name: op.name,
                                        roleId: op.roleId,
                                        roleName: op.roleName,
                                        branchName: op.branchName,
                                        active: !op.active,
                                      })
                                    }
                                    className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] cursor-pointer"
                                  >
                                    {op.active ? 'Suspend' : 'Enable'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteCounterOperator(op.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                    aria-label="Remove counter user"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Sales Volume</th>
                    {isAdmin && <th className="px-4 py-3 font-medium text-right">Manage Access</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {mergedStaff.map((u) => {
                    const perf = staffPerf.get(u.uid) ?? { count: 0, total: 0 };
                    return (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 font-medium">{u.roleName}</td>
                        <td className="px-4 py-3">
                          <span className={u.active ? 'text-emerald-600 font-semibold' : 'text-red-500 font-semibold'}>
                            {u.active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {formatPKR(perf.total, settings.currency)} ({perf.count})
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <select
                                value={u.roleId}
                                onChange={(e) => {
                                  const r = roles.find((x) => x.id === e.target.value);
                                  if (r && 'email' in u && u.email !== '—') {
                                    void updateEmployeeRole(u as typeof users[number], r.id, r.name, u.active);
                                  }
                                }}
                                className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-xs"
                              >
                                {roles.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if ('email' in u && u.email !== '—') {
                                    void updateEmployeeRole(u as typeof users[number], u.roleId, u.roleName, !u.active);
                                  }
                                }}
                                className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] cursor-pointer"
                              >
                                {u.active ? 'Suspend' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {employeeInvites.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-4">
              <h4 className="font-display text-xs font-bold mb-2">Pending Staff Invitations</h4>
              <div className="space-y-1.5 text-xs">
                {employeeInvites.map((inv) => (
                  <div key={inv.id} className="flex justify-between">
                    <span>{inv.name} ({inv.email})</span>
                    <span className="font-semibold text-[#B59449]">{inv.roleName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Roles & Permissions Tab */}
      {tab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#B59449]" />
                    <h3 className="font-display text-sm font-bold">{r.name}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.description || 'Custom access role'}</p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditingRole(r)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Permissions
                  </button>
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                Enabled Modules:{' '}
                {ALL_MODULES.filter((m) => r.permissions?.[m.key]?.view)
                  .map((m) => m.label)
                  .join(', ') || 'None'}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Attendance Tab */}
      {tab === 'attendance' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Check In</th>
                <th className="px-4 py-3 font-medium">Check Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {attendance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No attendance logs recorded yet. Click Clock In / Out above to log today&apos;s shift.
                  </td>
                </tr>
              ) : (
                attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-semibold">{a.userName}</td>
                    <td className="px-4 py-2.5 font-mono">{a.date}</td>
                    <td className="px-4 py-2.5 capitalize text-emerald-600">{a.status}</td>
                    <td className="px-4 py-2.5 font-mono">{formatDateTimeKarachi(a.checkIn)}</td>
                    <td className="px-4 py-2.5 font-mono">{a.checkOut ? formatDateTimeKarachi(a.checkOut) : 'Active Shift'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Activity Logs Tab */}
      {tab === 'activity' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Module</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {activityLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    {can('employees', 'view') ? 'No activity logs yet.' : 'Admin permission required to inspect audit logs.'}
                  </td>
                </tr>
              ) : (
                activityLogs.slice(0, 50).map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-semibold">{log.userName}</td>
                    <td className="px-4 py-2.5 uppercase font-mono text-[11px]">{log.module}</td>
                    <td className="px-4 py-2.5">{log.action}</td>
                    <td className="px-4 py-2.5 text-slate-500">{log.details}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{log.deviceId}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Invite Modal */}
      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleInvite(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Invite Staff Member</h3>
              <button type="button" onClick={() => setShowInvite(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Full Name *</label>
                <input
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Google Email Address *</label>
                <input
                  type="email"
                  required
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                  placeholder="staff@gmail.com"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Assigned Role</label>
                <select
                  value={invRoleId}
                  onChange={(e) => setInvRoleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInvite(false)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Send Invite
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Role Permission Matrix Modal */}
      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSaveRole(e)}
            className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold">
                {editingRole.isSystem ? `Configure Role: ${editingRole.name}` : 'Custom Role Permissions'}
              </h3>
              <button type="button" onClick={() => setEditingRole(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="Role Name"
                value={editingRole.name}
                disabled={editingRole.isSystem}
                onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
              <input
                placeholder="Role Description"
                value={editingRole.description ?? ''}
                onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
              />
            </div>

            <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0E1520] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2">Module</th>
                    <th className="px-3 py-2 text-center">View</th>
                    <th className="px-3 py-2 text-center">Create</th>
                    <th className="px-3 py-2 text-center">Edit</th>
                    <th className="px-3 py-2 text-center">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {ALL_MODULES.map((m) => (
                    <tr key={m.key}>
                      <td className="px-3 py-2 font-medium">{m.label}</td>
                      {(['view', 'create', 'edit', 'delete'] as PermissionAction[]).map((act) => (
                        <td key={act} className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(editingRole.permissions?.[m.key]?.[act])}
                            onChange={() => togglePerm(m.key, act)}
                            className="h-4 w-4 accent-[#0C3B2E] cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingRole(null)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                Save Role
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Add Counter Staff PIN Modal */}
      {showCounterModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleCreateCounterStaff(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Add Counter Staff User &amp; PIN</h3>
              <button type="button" onClick={() => setShowCounterModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Staff Name *</label>
                <input
                  required
                  value={opName}
                  onChange={(e) => setOpName(e.target.value)}
                  placeholder="e.g. Bilal Cashier"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium mb-1">Role Access</label>
                  <select
                    value={opRoleId}
                    onChange={(e) => setOpRoleId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Branch</label>
                  <select
                    value={opBranch}
                    onChange={(e) => setOpBranch(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Counter Access PIN (4–8 digits) *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  value={opPin}
                  onChange={(e) => setOpPin(e.target.value)}
                  placeholder="e.g. 1234"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCounterModal(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Create User
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
