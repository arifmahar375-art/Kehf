import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useErp } from '../../context/ErpContext.tsx';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { notifyToast } = useErp();

  if (isInstalled) {
    return null;
  }

  // Only show in browsers/contexts where direct native install is ready, OR on iOS Safari, OR inside top-level window when waiting for prompt
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  if (!isInstallable && !isIOS && isInIframe) {
    return null;
  }

  const handleDirectInstall = async () => {
    const result = await install();
    if (result === 'accepted') {
      notifyToast('success', 'App Installed', 'Kahf Traders POS & ERP is installed for offline use.');
      return;
    }
    if (result === 'unavailable' && isIOS) {
      notifyToast('info', 'Install on iPhone / iPad', 'Tap Share in Safari and select "Add to Home Screen".');
    }
  };

  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void handleDirectInstall()}
      title="Install Kahf Traders App"
      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] border border-[#C6A24B]/40 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Download className="h-3.5 w-3.5 text-[#E5C158]" />
      <span>{compact ? 'Install' : 'Install App'}</span>
    </button>
  );
};
