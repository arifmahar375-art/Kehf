import React, { useState } from 'react';
import { Download, FileSpreadsheet, KeyRound, Languages, PenTool, Save, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useErp } from '../../context/ErpContext.tsx';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';
import { SignatureModal } from '../common/SignatureModal.tsx';
import type { InvoiceFormat } from '../../types/erp.ts';

export const SettingsView: React.FC = () => {
  const {
    settings,
    currentUser,
    updateSettings,
    setupDevicePin,
    exportBackupJson,
    restoreBackupJson,
    importExternalDataset,
    notifyToast,
    mediaMap,
    lang,
    setLang,
  } = useErp();

  const [form, setForm] = useState(settings);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [importKind, setImportKind] = useState<'products' | 'customers' | 'suppliers'>('products');
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  const signatureSrc = mediaMap['business_signature'] || settings.signatureDataUrl || '';

  const isAdmin = currentUser?.roleId === 'admin';

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
      notifyToast('success', 'Settings Saved', 'Kahf Traders configuration updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      notifyToast('warning', 'PIN Too Short', 'Enter at least 4 digits/characters for offline device unlock.');
      return;
    }
    await setupDevicePin(pin.trim());
    setPin('');
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KahfTraders_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('success', 'Backup Exported', 'Full business database archive downloaded.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      await restoreBackupJson(text);
    } catch (err) {
      notifyToast('error', 'Restore Failed', err instanceof Error ? err.message : 'Invalid JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleImportExternalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let rows: Record<string, unknown>[] = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(await file.text());
        if (Array.isArray(parsed)) {
          rows = parsed;
        } else if (parsed && Array.isArray(parsed[importKind])) {
          rows = parsed[importKind];
        } else if (parsed && Array.isArray(parsed.data)) {
          rows = parsed.data;
        }
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      }

      if (rows.length === 0) {
        notifyToast('warning', 'Empty File', 'No valid rows found in the uploaded file.');
        return;
      }

      const count = await importExternalDataset({ kind: importKind, rows });
      notifyToast('success', 'Data Imported', `Imported ${count} ${importKind} record(s) into Kahf Traders.`);
    } catch (err) {
      notifyToast('error', 'Import Error', err instanceof Error ? err.message : 'Could not parse uploaded CSV/Excel/JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Business & Invoice Configuration */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h3 className="font-display text-base font-bold">Business &amp; Invoice Settings</h3>
          <PWAInstallButton compact />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Business Name</label>
            <input
              disabled={!isAdmin}
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Owner / Proprietor</label>
            <input
              disabled={!isAdmin}
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email</label>
            <input
              disabled={!isAdmin}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Phone</label>
            <input
              disabled={!isAdmin}
              value={form.phone ?? ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Location</label>
            <input
              disabled={!isAdmin}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Currency &amp; Timezone</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                disabled={!isAdmin}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
              <input
                disabled={!isAdmin}
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Default Tax Rate (%)</label>
            <input
              disabled={!isAdmin}
              type="number"
              min="0"
              step="0.1"
              value={form.defaultTaxRate}
              onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Default Invoice Format</label>
            <select
              disabled={!isAdmin}
              value={form.defaultInvoiceFormat}
              onChange={(e) => setForm({ ...form, defaultInvoiceFormat: e.target.value as InvoiceFormat })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 uppercase"
            >
              <option value="a4">A4 Standard</option>
              <option value="a5">A5 Half-Sheet</option>
              <option value="80mm">80mm Thermal Receipt</option>
              <option value="58mm">58mm Thermal Receipt</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium mb-1">Invoice &amp; Receipt Footer Note</label>
            <textarea
              disabled={!isAdmin}
              rows={2}
              value={form.invoiceFooter ?? ''}
              onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2"
            />
          </div>

          <div className="sm:col-span-2 pt-1">
            <label className="block font-medium mb-1.5">Authorized Invoice Signature ({form.ownerName})</label>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] p-3">
              {signatureSrc ? (
                <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                  <img src={signatureSrc} alt="Authorized Signature" className="h-10 max-w-[160px] object-contain" />
                </div>
              ) : (
                <span className="text-slate-500">No signature uploaded yet. Upload a PNG/photo or draw live.</span>
              )}
              <button
                type="button"
                onClick={() => setShowSignatureModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer"
              >
                <PenTool className="h-3.5 w-3.5 text-[#E5C158]" />
                {signatureSrc ? 'Change / Remove Signature' : 'Upload or Draw Signature'}
              </button>
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0C3B2E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125240] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>

      {/* Right Column: Language + Offline Security PIN + Base44 Import + Backup */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-[#C6A24B]" />
            <h3 className="font-display text-sm font-bold">Application Language (English / اردو)</h3>
          </div>
          <p className="text-xs text-slate-500">
            Switch between English (LTR) and Urdu (RTL) across the POS terminal, dashboard, and navigation.
          </p>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold border transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              English (LTR)
            </button>
            <button
              type="button"
              onClick={() => setLang('ur')}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold border transition cursor-pointer ${
                lang === 'ur'
                  ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              اردو (RTL)
            </button>
          </div>
        </div>

        {/* Migrate / Import CSV, Excel or JSON Data (e.g. Kahf Ledger Pro / Base44 exports) */}
        <div className="rounded-xl border border-emerald-500/30 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
            <h3 className="font-display text-sm font-bold">Import Data (Kahf Ledger Pro / CSV / Excel / JSON)</h3>
          </div>
          <p className="text-xs text-slate-500">
            Export Products, Customers, or Suppliers as CSV, Excel (.xlsx), or JSON from your Base44 / Kahf Ledger Pro app and import them directly here.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={importKind}
              onChange={(e) => setImportKind(e.target.value as 'products' | 'customers' | 'suppliers')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 font-semibold"
            >
              <option value="products">Products Catalog</option>
              <option value="customers">Customers / Party</option>
              <option value="suppliers">Suppliers</option>
            </select>
            <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 font-semibold text-white cursor-pointer hover:bg-[#125240]">
              <Upload className="h-3.5 w-3.5 text-[#E5C158]" />
              Upload CSV / XLSX / JSON
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.json"
                onChange={(e) => void handleImportExternalFile(e)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSetPin(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#B59449]" />
            <h3 className="font-display text-sm font-bold">Offline Terminal Security PIN</h3>
          </div>
          <p className="text-xs text-slate-500">
            Encrypts your authorized credentials locally (AES-GCM + PBKDF2) so you can unlock this terminal even when the internet is completely disconnected.
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Set 4–8 digit PIN"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 text-xs font-mono"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Set PIN
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <h3 className="font-display text-sm font-bold">Backup &amp; Data Protection</h3>
          <p className="text-xs text-slate-500">
            Cloud records sync automatically to Firestore. Export a full JSON archive for local safekeeping or restore from an archive file.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Full Backup
            </button>
            {isAdmin && (
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Restore Backup JSON
                <input type="file" accept="application/json" onChange={(e) => void handleRestoreFile(e)} className="hidden" />
              </label>
            )}
          </div>
        </div>
      </div>

      {showSignatureModal && <SignatureModal onClose={() => setShowSignatureModal(false)} />}
    </div>
  );
};

