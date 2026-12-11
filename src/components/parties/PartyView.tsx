import React, { useMemo, useState } from 'react';
import { Truck, Users, Wallet } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatPKR } from '../../utils/formatters.ts';
import { CustomersView } from './CustomersView.tsx';
import { SuppliersView } from './SuppliersView.tsx';
import { Tilt3DCard } from '../common/Tilt3DCard.tsx';

export const PartyView: React.FC<{ initialTab?: 'customers' | 'suppliers' }> = ({
  initialTab = 'customers',
}) => {
  const { customers, suppliers, settings } = useErp();
  const [subTab, setSubTab] = useState<'customers' | 'suppliers'>(initialTab);
  React.useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  const totalReceivable = useMemo(
    () => customers.reduce((s, c) => s + Math.max(0, c.outstandingBalance), 0),
    [customers]
  );
  const totalPayable = useMemo(
    () => suppliers.reduce((s, sup) => s + Math.max(0, sup.outstandingBalance), 0),
    [suppliers]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Tilt3DCard
          onClick={() => setSubTab('customers')}
          className="cursor-pointer rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-700 p-4 text-white shadow-lg"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Customers</p>
              <p className="text-2xl font-extrabold font-mono mt-1">{customers.length}</p>
              <p className="text-xs text-white/85 mt-1">
                Receivable: {formatPKR(totalReceivable, settings.currency)}
              </p>
            </div>
            <Users className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>

        <Tilt3DCard
          onClick={() => setSubTab('suppliers')}
          className="cursor-pointer rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 p-4 text-white shadow-lg"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Suppliers</p>
              <p className="text-2xl font-extrabold font-mono mt-1">{suppliers.length}</p>
              <p className="text-xs text-white/85 mt-1">
                Payable: {formatPKR(totalPayable, settings.currency)}
              </p>
            </div>
            <Truck className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-purple-700 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Net Party Position</p>
              <p className="text-2xl font-extrabold font-mono mt-1">
                {formatPKR(totalReceivable - totalPayable, settings.currency)}
              </p>
              <p className="text-xs text-white/85 mt-1">Receivables minus Payables</p>
            </div>
            <Wallet className="w-8 h-8 text-white/80" />
          </div>
        </Tilt3DCard>
      </div>

      <div className="inline-flex rounded-xl bg-white dark:bg-[#101720] border border-slate-200 dark:border-slate-800 p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('customers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            subTab === 'customers' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Customers ({customers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('suppliers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            subTab === 'suppliers' ? 'bg-[#0C3B2E] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          Suppliers ({suppliers.length})
        </button>
      </div>

      {subTab === 'customers' ? <CustomersView /> : <SuppliersView />}
    </div>
  );
};
