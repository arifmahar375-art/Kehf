import React, { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 rounded-lg bg-[#0C3B2E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#125240] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        {compact ? 'Install' : 'Install App'}
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <MonitorSmartphone className="h-3.5 w-3.5 text-[#B59449]" />
        {compact ? 'Install' : isIOS ? 'Install on iOS' : 'Install App'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/image_2a30d315.png"
                  alt="Kahf Traders"
                  className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Install Kahf Traders POS &amp; ERP
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Standalone desktop &amp; mobile offline application
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200 dark:border-slate-800">
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">iPhone &amp; iPad (Safari)</p>
                  <p className="text-xs leading-relaxed">
                    1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.<br />
                    2. Scroll down and select <strong>Add to Home Screen</strong>.<br />
                    3. Launch Kahf Traders directly from your home screen with full offline support.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200 dark:border-slate-800">
                    <p className="font-semibold text-slate-900 dark:text-white mb-1">Windows / macOS (Chrome or Edge)</p>
                    <p className="text-xs leading-relaxed">
                      Click the <strong>Install</strong> icon in the right side of the browser address bar, or open Browser Menu &rarr; <strong>Apps / Save &amp; Share &rarr; Install Kahf Traders POS &amp; ERP</strong>.
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3.5 border border-slate-200 dark:border-slate-800">
                    <p className="font-semibold text-slate-900 dark:text-white mb-1">Android Mobile &amp; Tablets</p>
                    <p className="text-xs leading-relaxed">
                      Open Chrome menu (&vellip;) and tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
