import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Laptop,
  Plus,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi } from '../../utils/formatters.ts';

export const DevicesSyncView: React.FC = () => {
  const {
    devices,
    syncQueue,
    syncConflicts,
    syncLogs,
    deviceId,
    isOnline,
    isSyncing,
    syncProgress,
    lastSyncAt,
    lastSyncError,
    currentUser,
    settings,
    branches,
    activeBranch,
    addBranch,
    setActiveBranch,
    syncNow,
    toggleDeviceRevoke,
    resolveConflict,
    notifyToast,
  } = useErp();

  const [branchName, setBranchName] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const isAdmin = currentUser?.roleId === 'admin';
  const unresolvedConflicts = syncConflicts.filter((c) => !c.resolved);

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) return;
    const created = addBranch(branchName.trim(), branchCity.trim() || settings.location);
    setActiveBranch(created.name);
    setBranchName('');
    setBranchCity('');
    notifyToast('success', 'Branch Added', `${created.name} is now active on this terminal.`);
  };

  return (
    <div className="space-y-6">
      {/* Shop Branches */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#C6A24B]" />
            <div>
              <h3 className="font-display text-sm font-bold">Shop Branches &amp; Counters</h3>
              <p className="text-xs text-slate-500">Select which branch this terminal is billing under or add a new branch.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBranch(b.name)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  activeBranch === b.name
                    ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {b.name} · {b.city}
              </button>
            ))}
          </div>
        </div>

        {isAdmin && (
          <form onSubmit={handleAddBranch} className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <input
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="New branch name (e.g. Grain Market)"
              className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
            <input
              value={branchCity}
              onChange={(e) => setBranchCity(e.target.value)}
              placeholder="City / Area (e.g. Jampur)"
              className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3.5 py-2 font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Branch
            </button>
          </form>
        )}
      </div>

      {/* Sync Health Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Wifi className="h-4 w-4 text-emerald-500" />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-500" />
            )}
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isOnline ? 'ONLINE — Cloud Sync Connected' : 'OFFLINE — Local IndexedDB Mode'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            This Terminal: <span className="font-mono">{deviceId}</span> &middot; Last Successful Sync:{' '}
            <span className="font-mono">{lastSyncAt ? formatDateTimeKarachi(lastSyncAt, settings.timezone) : 'Pending initial sync'}</span>
          </p>
          {syncProgress && (
            <p className="text-xs font-semibold text-emerald-600">
              Synchronizing {syncProgress.done} of {syncProgress.total} queued operation(s)...
            </p>
          )}
          {lastSyncError && (
            <p className="text-xs text-red-500">Sync Error: {lastSyncError}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] text-slate-500">Pending Queue</p>
            <p className="font-mono text-lg font-bold text-slate-900 dark:text-white">{syncQueue.length}</p>
          </div>
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={() => void syncNow()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0C3B2E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#125240] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : syncQueue.length > 0 ? 'Retry / Sync Now' : 'Sync Cloud Snapshot'}
          </button>
        </div>
      </div>

      {/* Stock Conflict Resolution (Admin Controlled) */}
      {unresolvedConflicts.length > 0 && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            <h3 className="font-display text-sm font-bold">
              Inventory Sync Conflicts Requiring Resolution ({unresolvedConflicts.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {unresolvedConflicts.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-white dark:bg-[#131C28] p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{c.productName}</p>
                  <p className="text-slate-500 font-mono">
                    Expected Pre-Sale Qty: {c.localExpectedQty} &middot; Server Qty: {c.serverActualQty} &middot; Local Delta: {c.localDelta}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void resolveConflict(c, 'accept_local')}
                      className="rounded-lg bg-[#0C3B2E] px-3 py-1.5 font-semibold text-white cursor-pointer"
                    >
                      Apply Local Delta
                    </button>
                    <button
                      type="button"
                      onClick={() => void resolveConflict(c, 'discard_local')}
                      className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-600 cursor-pointer"
                    >
                      Discard Queued Item
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Queued Offline Operations */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">Local Offline Synchronization Queue</h3>
          <span className="font-mono text-xs text-slate-500">{syncQueue.length} item(s)</span>
        </div>
        {syncQueue.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            All offline operations are synchronized with the cloud database.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {syncQueue.map((q) => (
              <div key={q.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white">
                    {q.operation.toUpperCase()} &middot; {q.documentId}
                  </p>
                  <p className="text-slate-500">
                    Queued: {formatDateTimeKarachi(q.createdAtIso)} {q.lastError ? `· Error: ${q.lastError}` : ''}
                  </p>
                </div>
                <span className="font-mono uppercase text-[11px] font-semibold text-amber-600">{q.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Registered Business Devices */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-bold">Authorized Multi-Device Terminals</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Device &amp; ID</th>
                <th className="px-4 py-3 font-medium">Platform</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Last Sync</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {isAdmin && <th className="px-4 py-3 font-medium text-right">Access Control</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {devices.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Laptop className="h-3.5 w-3.5 text-[#B59449]" />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {d.deviceName} {d.id === deviceId ? '(This Device)' : ''}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-400">{d.id}</p>
                  </td>
                  <td className="px-4 py-3">{d.platform}</td>
                  <td className="px-4 py-3">{d.ownerEmail}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {formatDateTimeKarachi(d.lastSyncAt, settings.timezone)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={d.revoked ? 'text-red-500 font-semibold' : 'text-emerald-600 font-semibold'}>
                      {d.revoked ? 'Revoked' : 'Authorized'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleDeviceRevoke(d)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          d.revoked
                            ? 'border-emerald-300 text-emerald-600 hover:bg-emerald-50'
                            : 'border-red-300 text-red-600 hover:bg-red-50'
                        }`}
                      >
                        {d.revoked ? <ShieldCheck className="h-3 w-3" /> : <ShieldBan className="h-3 w-3" />}
                        {d.revoked ? 'Restore' : 'Revoke'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sync History Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
        <h3 className="font-display text-sm font-bold">Synchronization Log</h3>
        {syncLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No synchronization events logged yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {[...syncLogs]
              .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
              .slice(0, 15)
              .map((l) => (
                <div key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <span className="font-semibold">{l.deviceName}</span> &middot;{' '}
                    <span className="text-slate-500">{l.details}</span>
                  </div>
                  <span className="font-mono text-slate-400">{formatDateTimeKarachi(l.occurredAt)}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
