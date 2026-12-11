import React, { useState } from 'react';
import { Check, Languages, LayoutGrid, Monitor, Moon, Palette, Save, Sun } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import {
  getAppearanceConfig,
  saveAppearanceConfig,
  type AppearanceConfig,
} from '../../lib/hardwareConfig.ts';
import type { InvoiceFormat } from '../../types/erp.ts';

export const AppearanceView: React.FC = () => {
  const {
    theme,
    toggleTheme,
    lang,
    setLang,
    settings,
    updateSettings,
    mediaMap,
    notifyToast,
  } = useErp();

  const [cfg, setCfg] = useState<AppearanceConfig>(() => getAppearanceConfig());
  const [invoiceFmt, setInvoiceFmt] = useState<InvoiceFormat>(settings.defaultInvoiceFormat || 'a4');
  const [savingFmt, setSavingFmt] = useState(false);

  const signatureSrc = mediaMap['business_signature'] || settings.signatureDataUrl || '';

  const updateCfg = (patch: Partial<AppearanceConfig>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    saveAppearanceConfig(next);
    notifyToast('success', 'Appearance Updated', 'Display preferences applied immediately on this terminal.');
  };

  const handleSaveReceiptStyle = async () => {
    setSavingFmt(true);
    try {
      await updateSettings({ ...settings, defaultInvoiceFormat: invoiceFmt });
      notifyToast('success', 'Invoice Format Saved', `Default receipt layout set to ${invoiceFmt.toUpperCase()}.`);
    } finally {
      setSavingFmt(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        {/* Theme Mode */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#C6A24B]" />
            <h2 className="font-display text-sm font-bold">Theme &amp; Display Mode</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                if (theme !== 'light') toggleTheme();
              }}
              className={`rounded-xl border p-4 text-start transition cursor-pointer ${
                theme === 'light'
                  ? 'border-[#0C3B2E] bg-emerald-50/70 dark:bg-emerald-950/20 ring-2 ring-[#0C3B2E]/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Sun className="w-4 h-4 text-amber-500" />
                  Daylight Shop Mode
                </span>
                {theme === 'light' && <Check className="w-4 h-4 text-emerald-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                High-contrast bright canvas built for sunlit counters and retail desks.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (theme !== 'dark') toggleTheme();
              }}
              className={`rounded-xl border p-4 text-start transition cursor-pointer ${
                theme === 'dark'
                  ? 'border-[#E5B84B] bg-[#0B2D22]/15 ring-2 ring-[#E5B84B]/25'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Moon className="w-4 h-4 text-[#E5B84B]" />
                  Night Counter Mode
                </span>
                {theme === 'dark' && <Check className="w-4 h-4 text-[#E5B84B]" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Low-glare dark workspace for evening billing and closing shifts.
              </p>
            </button>
          </div>
        </div>

        {/* Accent & Typography Density */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-[#0C3B2E] dark:text-[#E5B84B]" />
            <h3 className="font-display text-sm font-bold">Layout Density &amp; Font Size</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold mb-2">Workspace Density</p>
              <div className="grid grid-cols-2 gap-2">
                {(['comfortable', 'compact'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateCfg({ density: mode })}
                    className={`rounded-lg border px-3 py-2 font-semibold capitalize cursor-pointer ${
                      cfg.density === mode
                        ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-semibold mb-2">Text Readability Scale</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sm', label: 'Small' },
                    { id: 'normal', label: 'Standard' },
                    { id: 'large', label: 'Large' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateCfg({ fontScale: item.id })}
                    className={`rounded-lg border px-2.5 py-2 font-semibold cursor-pointer ${
                      cfg.fontScale === item.id
                        ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <p className="font-semibold">Sidebar &amp; Brand Highlight Palette</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'emerald_gold', label: 'Emerald & Gold', swatch: 'bg-[#0B2D22] border-[#E5B84B]' },
                  { id: 'forest_slate', label: 'Deep Teal', swatch: 'bg-[#0E2326] border-sky-400' },
                  { id: 'midnight_teal', label: 'Charcoal Gold', swatch: 'bg-slate-900 border-amber-500' },
                ] as const
              ).map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => updateCfg({ accentTheme: pal.id })}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold cursor-pointer ${
                    cfg.accentTheme === pal.id
                      ? 'border-[#C6A24B] bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${pal.swatch}`} />
                  <span className="truncate">{pal.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-2 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={cfg.showProductPhotos}
                onChange={(e) => updateCfg({ showProductPhotos: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Show Product Photos in Catalog &amp; POS</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={cfg.sidebarDefaultCollapsed}
                onChange={(e) => updateCfg({ sidebarDefaultCollapsed: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Start Desktop Sidebar Collapsed</span>
            </label>
          </div>
        </div>

        {/* Language & Script */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-[#C6A24B]" />
            <h3 className="font-display text-sm font-bold">Display Language &amp; Script</h3>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(
              [
                { id: 'en', label: 'English (LTR)' },
                { id: 'ur', label: 'اردو (RTL)' },
                { id: 'roman', label: 'Roman Urdu' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLang(opt.id)}
                className={`rounded-xl px-3 py-2.5 font-bold border cursor-pointer ${
                  lang === opt.id
                    ? 'bg-[#0C3B2E] text-white border-[#C6A24B]'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Receipt & Brand Card Preview */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <Monitor className="w-4 h-4 text-[#0C3B2E] dark:text-[#E5B84B]" />
          <h3 className="font-display text-sm font-bold">Invoice &amp; Header Preview</h3>
        </div>

        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] p-4 space-y-3">
          <div className="rounded-lg bg-[#0C3B2E] text-white p-3.5 border-b-2 border-[#C6A24B] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/aistudio/image_2a30d315.png"
                alt={settings.businessName}
                className="w-9 h-9 rounded-lg bg-white object-contain p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{settings.businessName}</p>
                <p className="text-[11px] text-emerald-200/80 truncate">{settings.location}</p>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-white/15">
              {invoiceFmt}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
            <span>Sample Item × 2</span>
            <span className="font-mono font-bold">PKR 1,250</span>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex items-center justify-between text-xs font-bold">
            <span>Grand Total</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">PKR 1,250</span>
          </div>
          {signatureSrc && (
            <div className="pt-1 flex justify-end">
              <img src={signatureSrc} alt="Signature preview" className="h-8 object-contain bg-white rounded px-2 py-0.5" />
            </div>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <label className="block font-semibold">Default Receipt / Invoice Paper Size</label>
          <select
            value={invoiceFmt}
            onChange={(e) => setInvoiceFmt(e.target.value as InvoiceFormat)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3 py-2 uppercase font-semibold"
          >
            <option value="a4">A4 Standard Page</option>
            <option value="a5">A5 Half-Sheet</option>
            <option value="80mm">80mm Thermal Roll</option>
            <option value="58mm">58mm Thermal Roll</option>
          </select>
          <button
            type="button"
            disabled={savingFmt}
            onClick={() => void handleSaveReceiptStyle()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0C3B2E] hover:bg-[#125240] px-4 py-2.5 font-bold text-white cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#E5B84B]" />
            {savingFmt ? 'Saving...' : 'Save Receipt Look'}
          </button>
        </div>
      </div>
    </div>
  );
};
