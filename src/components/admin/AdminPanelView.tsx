import React, { useState } from 'react';
import { Bell, LayoutDashboard, Smartphone } from 'lucide-react';
import type { NavKey } from '../../types/erp.ts';
import { DashboardView } from '../dashboard/DashboardView.tsx';
import { DevicesSyncView } from './DevicesSyncView.tsx';
import { NotificationsView } from './NotificationsView.tsx';

interface AdminPanelViewProps {
  onNavigate: (nav: NavKey) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({ onNavigate }) => {
  const [subTab, setSubTab] = useState<'overview' | 'devices' | 'notifications'>('overview');

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('overview')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            subTab === 'overview' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          Executive Dashboard (All Overview)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('devices')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            subTab === 'devices' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          Multi-Device Sync &amp; Conflicts
        </button>
        <button
          type="button"
          onClick={() => setSubTab('notifications')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            subTab === 'notifications' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          Alerts &amp; Announcements
        </button>
      </div>

      {subTab === 'overview' && (
        <DashboardView
          onNavigateNav={onNavigate}
          onNavigate={(mod) => {
            if (mod === 'pos') onNavigate('mart_pos');
            else if (mod === 'sales') onNavigate('sales');
            else if (mod === 'inventory') onNavigate('products');
            else if (mod === 'purchases') onNavigate('purchases');
            else if (mod === 'customers') onNavigate('party');
            else if (mod === 'suppliers') onNavigate('party');
            else if (mod === 'accounting') onNavigate('accounts');
            else if (mod === 'expenses') onNavigate('expenses');
            else if (mod === 'reports') onNavigate('reports');
            else if (mod === 'employees') onNavigate('hr');
            else if (mod === 'settings') onNavigate('settings');
            else if (mod === 'devices') setSubTab('devices');
            else if (mod === 'notifications') setSubTab('notifications');
            else onNavigate('admin_panel');
          }}
        />
      )}
      {subTab === 'devices' && <DevicesSyncView />}
      {subTab === 'notifications' && <NotificationsView />}
    </div>
  );
};
