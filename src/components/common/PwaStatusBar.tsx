import React, { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { DownloadCloud, RefreshCw, X } from 'lucide-react';

export const PwaStatusBar: React.FC = () => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onOfflineReady() {
          setOfflineReady(true);
          setTimeout(() => setOfflineReady(false), 6000);
        },
      });
      updateFnRef.current = updateSW;
    } catch {
      // Service worker unavailable in restricted contexts
    }
  }, []);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-[55] max-w-sm print:hidden">
      {needRefresh ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0C3B2E] text-white shadow-xl border border-[#C6A24B]/40">
          <RefreshCw className="w-5 h-5 text-[#E5C158] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold">App Update Available</p>
            <p className="text-[11px] text-emerald-100/80">
              A newer version of Kahf Traders POS is ready.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void updateFnRef.current?.(true)}
            className="px-3 py-1.5 rounded-lg bg-[#C6A24B] hover:bg-[#b8943e] text-[#090E14] text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Update
          </button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            className="p-1 text-emerald-200 hover:text-white cursor-pointer"
            aria-label="Dismiss update notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#101720] text-slate-900 dark:text-slate-100 shadow-xl border border-emerald-500/30">
          <DownloadCloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold">Ready for Offline Use</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Kahf Traders POS assets cached locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close offline notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
