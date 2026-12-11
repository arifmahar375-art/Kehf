import React, { useState } from 'react';
import { Lock, LogIn, ShieldAlert, Wifi, WifiOff, KeyRound, Sun, Moon, Languages } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { auth } from '../../lib/firebase.ts';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';

export const LoginScreen: React.FC = () => {
  const {
    isOnline,
    offlineHint,
    activeOfflineSession,
    deviceRevoked,
    loginWithGoogle,
    unlockWithOfflinePin,
    resumeOfflineSession,
    activateOfflineMode,
    theme,
    toggleTheme,
    toggleLang,
    t,
    deviceId,
  } = useErp();

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.';
      if (msg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(`UNAUTHORIZED_DOMAIN::${host}`);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const ok = await unlockWithOfflinePin(pin.trim());
      if (!ok) {
        setError('Invalid device PIN or expired offline session. Connect to the internet to re-authenticate.');
      }
    } catch {
      setError('Unable to unlock offline terminal.');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateOffline = async () => {
    setError(null);
    setLoading(true);
    try {
      await activateOfflineMode();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate offline workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-slate-50 dark:bg-[#090E14] text-slate-900 dark:text-slate-100">
      {/* Left Brand Showcase */}
      <div className="lg:w-1/2 bg-gradient-to-br from-[#082c22] via-[#0C3B2E] to-[#145945] text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/image_2a30d315.png"
              alt="Kahf Traders"
              className="h-12 w-12 rounded-full bg-white object-cover border-2 border-[#C6A24B] shadow-lg"
            />
            <div>
              <p className="font-display text-lg font-bold tracking-tight">{t('brandName')}</p>
              <p className="text-xs text-emerald-200/80">
                {t('location')} &middot; {t('brandTagline')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-[#E5C158]" />
              <span>{t('switchLangLabel')}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-white/20 p-2 text-emerald-100 hover:bg-white/10 transition cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-lg">
          <p className="text-xs font-semibold tracking-wider text-[#E5C158] mb-3">
            {t('loginHeroBadge')}
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-bold leading-tight text-balance">
            {t('loginHeroTitle')}
          </h1>
          <p className="mt-4 text-sm text-emerald-100/85 leading-relaxed">
            {t('loginHeroDesc')}
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 text-xs">
            <div>
              <p className="text-emerald-200/70">{t('currencyAndZone')}</p>
              <p className="mt-1 font-mono font-semibold text-white">PKR &middot; Asia/Karachi</p>
            </div>
            <div>
              <p className="text-emerald-200/70">{t('terminalStatus')}</p>
              <p className="mt-1 font-mono font-semibold text-white flex items-center gap-1.5">
                {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5 text-amber-300" />}
                {isOnline ? t('onlineReady') : t('offlineMode')}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-emerald-200/70">
          <span>kahftraders@gmail.com</span>
          <span className="font-mono">Device: {deviceId.slice(0, 12)}</span>
        </div>
      </div>

      {/* Right Authentication Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-7 sm:p-8 card-3d-surface">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {t('loginTitle')}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t('loginSubtitle')}
              </p>
            </div>
            <PWAInstallButton compact />
          </div>

          {deviceRevoked && (
            <div className="mb-5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Device Access Revoked</p>
                <p className="mt-0.5">An administrator revoked this terminal. Sign in online with an authorized account to re-verify.</p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-red-700 dark:text-red-300 space-y-1.5">
              {error.startsWith('UNAUTHORIZED_DOMAIN::') ? (
                <>
                  <p className="font-bold">
                    Domain not authorized: <span className="font-mono">{error.replace('UNAUTHORIZED_DOMAIN::', '')}</span>
                  </p>
                  <p>
                    Open Firebase Console &rarr; Authentication &rarr; Settings &rarr; Authorized domains and add{' '}
                    <span className="font-mono font-semibold">{error.replace('UNAUTHORIZED_DOMAIN::', '')}</span>.
                  </p>
                  <a
                    href={`https://console.firebase.google.com/project/${auth.app.options.projectId || ''}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block font-semibold underline text-red-800 dark:text-red-200"
                  >
                    Open Firebase Authorized Domains &rarr;
                  </a>
                </>
              ) : (
                <p>{error}</p>
              )}
            </div>
          )}

          {/* Online Google Auth */}
          <button
            type="button"
            disabled={!isOnline || loading}
            onClick={() => void handleGoogleLogin()}
            className="btn-3d w-full flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-4 py-3 text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            {loading ? t('authenticating') : isOnline ? t('googleLoginBtn') : t('googleOfflineBtn')}
          </button>

          {/* Direct Offline Mode Resume / Activation without needing internet or Firebase domain auth */}
          <div className="mt-4">
            {activeOfflineSession ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => void resumeOfflineSession()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200 transition cursor-pointer"
              >
                <WifiOff className="h-4 w-4" />
                Continue in Offline Mode ({activeOfflineSession.name})
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleActivateOffline()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#C6A24B]/60 bg-[#C6A24B]/15 hover:bg-[#C6A24B]/25 px-4 py-2.5 text-xs font-bold text-amber-900 dark:text-[#E5C158] transition cursor-pointer"
              >
                <WifiOff className="h-4 w-4" />
                Activate Offline Mode (No Internet Required)
              </button>
            )}
          </div>

          {/* Encrypted Offline PIN Unlock */}
          {offlineHint && (
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                <KeyRound className="h-3.5 w-3.5 text-[#C6A24B]" />
                <span>{t('offlinePinTitle')}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                Cached session for <strong>{offlineHint.name}</strong> ({offlineHint.roleName} &middot; {offlineHint.email})
              </p>
              <form onSubmit={(e) => void handlePinUnlock(e)} className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={t('enterPinPlaceholder')}
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090E14] px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0C3B2E]"
                />
                <button
                  type="submit"
                  disabled={loading || !pin.trim()}
                  className="btn-3d inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {t('unlockBtn')}
                </button>
              </form>
            </div>
          )}

          {!offlineHint && !activeOfflineSession && (
            <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-[11px] text-slate-600 dark:text-slate-300">
              Offline Mode saves all bills, stock, and khata locally on this device and works without internet. You can sign in with Google anytime later to sync to cloud.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
