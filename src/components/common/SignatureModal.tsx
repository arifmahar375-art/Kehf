import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, Trash2, Upload, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { processSignatureImageToPng } from '../../lib/localMedia.ts';

interface SignatureModalProps {
  onClose: () => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ onClose }) => {
  const { settings, mediaMap, saveBusinessSignature, notifyToast } = useErp();
  const currentSignature = mediaMap['business_signature'] || settings.signatureDataUrl || '';

  const [tab, setTab] = useState<'upload' | 'draw'>('upload');
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string>(currentSignature);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);

  useEffect(() => {
    if (tab !== 'draw' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0F172A';
    hasDrawnRef.current = false;
  }, [tab]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawingRef.current = true;
    hasDrawnRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processSignatureImageToPng(file, removeWhiteBg);
      setPreviewUrl(processed);
    } catch (err) {
      notifyToast('error', 'Upload Failed', err instanceof Error ? err.message : 'Invalid signature file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let dataToSave = previewUrl;
      if (tab === 'draw' && canvasRef.current && hasDrawnRef.current) {
        dataToSave = canvasRef.current.toDataURL('image/png');
      }
      if (!dataToSave) {
        notifyToast('warning', 'No Signature', 'Upload a signature image or draw one on the pad first.');
        setSaving(false);
        return;
      }
      await saveBusinessSignature(dataToSave);
      notifyToast('success', 'Signature Saved', 'Authorized signature updated for all VIP invoices and PDFs.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await saveBusinessSignature(null);
      setPreviewUrl('');
      notifyToast('info', 'Signature Removed', 'Authorized signature cleared.');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#C6A24B]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Authorized Signature ({settings.ownerName})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-[#090E14] p-1">
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer transition ${
                tab === 'upload'
                  ? 'bg-[#0C3B2E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Image
            </button>
            <button
              type="button"
              onClick={() => setTab('draw')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold cursor-pointer transition ${
                tab === 'draw'
                  ? 'bg-[#0C3B2E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Draw Signature
            </button>
          </div>

          {tab === 'upload' ? (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={removeWhiteBg}
                  onChange={(e) => setRemoveWhiteBg(e.target.checked)}
                  className="rounded accent-[#0C3B2E]"
                />
                Remove white paper background automatically (transparent PNG)
              </label>

              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] p-6 text-center cursor-pointer hover:border-[#C6A24B] transition">
                <Upload className="w-6 h-6 text-[#0C3B2E] dark:text-[#E5C158] mb-2" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Choose Signature Photo or PNG
                </span>
                <span className="text-[11px] text-slate-500 mt-1">
                  PNG, JPG, WEBP — automatically sized for VIP invoices
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
              </label>

              {previewUrl && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-4 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
                    Invoice Signature Preview
                  </p>
                  <img
                    src={previewUrl}
                    alt="Authorized Signature"
                    className="mx-auto max-h-24 object-contain"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Sign inside the box below using mouse, touch, or stylus</span>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
              <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={440}
                  height={160}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-40 touch-none cursor-crosshair block"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            {currentSignature ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleRemove()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-5 py-2 text-xs font-bold text-white hover:bg-[#125240] cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5 text-[#E5C158]" />
                {saving ? 'Saving...' : 'Save Signature'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
