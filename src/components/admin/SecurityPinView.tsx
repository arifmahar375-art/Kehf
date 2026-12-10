import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { formatDateTimeKarachi } from '../../utils/formatters.ts';
import { Tilt3DCard } from '../common/Tilt3DCard.tsx';

export const SecurityPinView: React.FC = () => {
  const {
    currentUser,
    deviceId,
    offlineHint,
    lastSyncAt,
    settings,
    setupDevicePin,
    lockTerminal,
    notifyToast,
  } = useErp();

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      notifyToast('warning', 'PIN Too Short', 'Please enter at least 4 digits for terminal lock.');
      return;
    }
    if (pin !== confirmPin) {
      notifyToast('error', 'Mismatch', 'Entered PIN and confirmation PIN do not match.');
      return;
    }
    setSaving(true);
    try {
      await setupDevicePin(pin.trim());
      setPin('');
      setConfirmPin('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-[#0C3B2E] via-[#135442] to-[#0A2B22] border border-[#C6A24B]/40 p-5 text-white shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5C158]">Encrypted PIN Vault</p>
              <h3 className="text-xl font-extrabold mt-1">
                {offlineHint ? 'Terminal PIN Active' : 'No Offline PIN Configured'}
              </h3>
              <p className="text-xs text-white/80 mt-2">
                AES-GCM 256-bit + PBKDF2 local vault lets you lock &amp; unlock this POS offline anytime.
              </p>
            </div>
            <ShieldCheck className="w-9 h-9 text-[#E5C158] shrink-0" />
          </div>
          <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
            <span className="text-white/75">Operator: {currentUser?.name}</span>
            <button
              type="button"
              disabled={!offlineHint}
              onClick={() => {
                if (!offlineHint) {
                  notifyToast('info', 'Set a PIN First', 'Configure a 4-8 digit PIN on the right before locking.');
                  return;
                }
                lockTerminal();
              }}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-[#C6A24B] text-[#090E14] px-3.5 py-2 font-extrabold cursor-pointer disabled:opacity-40"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Terminal Now
            </button>
          </div>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl bg-gradient-to-br from-slate-800 via-slate-900 to-[#090E14] border border-slate-700 p-5 text-white shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Authorized Device ID</p>
              <p className="font-mono text-base font-bold mt-1">{deviceId}</p>
              <p className="text-xs text-slate-400 mt-2">
                Session Timeout: {settings.sessionTimeoutMinutes || 480} minutes
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Last Cloud Sync: {lastSyncAt ? formatDateTimeKarachi(lastSyncAt, settings.timezone) : 'Never'}
              </p>
            </div>
            <Smartphone className="w-8 h-8 text-sky-400 shrink-0" />
          </div>
        </Tilt3DCard>
      </div>

      <form
        onSubmit={(e) => void handleSetPin(e)}
        className="card-3d-surface rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-6 space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <KeyRound className="w-4 h-4 text-[#C6A24B]" />
          <h3 className="text-sm font-bold">
            {offlineHint ? 'Update Terminal Security PIN' : 'Configure Terminal Security PIN'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">New Security PIN (4–8 Digits)</label>
            <input
              type="password"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={12}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter 4–8 digit PIN"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Confirm Security PIN</label>
            <input
              type="password"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={12}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Re-enter PIN"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2.5 font-mono text-sm"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {offlineHint ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              PIN configured for {offlineHint.email}
            </span>
          ) : (
            <span className="text-slate-500">Required once to enable offline unlock &amp; quick terminal lock</span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="btn-3d rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-5 py-2.5 font-bold text-white cursor-pointer"
          >
            {saving ? 'Encrypting...' : 'Save Encrypted PIN'}
          </button>
        </div>
      </form>
    </div>
  );
};
