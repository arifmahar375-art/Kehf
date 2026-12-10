import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Paperclip,
  RefreshCw,
  ScanBarcode,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import type { Product } from '../../types/erp.ts';
import { compressImageFileToDataUrl, playPosBeep } from '../../lib/localMedia.ts';

interface CameraGalleryModalProps {
  initialTab: 'camera' | 'gallery';
  products: Product[];
  onClose: () => void;
  onBarcodeDetected: (code: string) => boolean;
  onAttachSalePhoto: (dataUrl: string) => void;
  onAssignProductPhoto: (productId: string, dataUrl: string) => Promise<void>;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<{ rawValue: string }[]>;
}

export const CameraGalleryModal: React.FC<CameraGalleryModalProps> = ({
  initialTab,
  products,
  onClose,
  onBarcodeDetected,
  onAttachSalePhoto,
  onAssignProductPhoto,
}) => {
  const [tab, setTab] = useState<'camera' | 'gallery'>(initialTab);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [saving, setSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraFileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (tab !== 'camera' || capturedUrl) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let scanTimer: number | undefined;

    const startCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera stream is not supported in this browser. Use the Capture / Photo upload button below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        // Live BarcodeDetector scanning when browser supports it
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (BarcodeDetectorCtor) {
          const detector = new BarcodeDetectorCtor({
            formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
          });
          const tick = async () => {
            if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                const raw = codes[0].rawValue.trim();
                setScanResult(raw);
                const matched = onBarcodeDetected(raw);
                playPosBeep(matched);
                if (matched) {
                  stopCamera();
                  onClose();
                  return;
                }
              }
            } catch {
              // Ignore single-frame detection errors
            }
            if (!cancelled) {
              scanTimer = window.setTimeout(tick, 450);
            }
          };
          scanTimer = window.setTimeout(tick, 600);
        }
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Camera access blocked or unavailable (${err.message}). You can still capture or pick a photo directly.`
            : 'Camera unavailable. Use the Capture Photo button below.'
        );
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (scanTimer) window.clearTimeout(scanTimer);
      stopCamera();
    };
  }, [tab, facingMode, capturedUrl]);

  const handleCaptureFrame = () => {
    const vid = videoRef.current;
    if (!vid || !vid.videoWidth) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 640 / vid.videoWidth);
    canvas.width = Math.round(vid.videoWidth * scale);
    canvas.height = Math.round(vid.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setCapturedUrl(dataUrl);
    playPosBeep(true);
    stopCamera();
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 640, 0.8);
      setCapturedUrl(dataUrl);
      playPosBeep(true);

      // Try scanning barcode from selected gallery/camera photo if BarcodeDetector exists
      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;
      if (BarcodeDetectorCtor && typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(file);
          const detector = new BarcodeDetectorCtor({
            formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
          });
          const found = await detector.detect(bitmap);
          if (found.length > 0 && found[0].rawValue) {
            setScanResult(found[0].rawValue.trim());
          }
        } catch {
          // Non-fatal
        }
      }
    } catch {
      setCameraError('Could not load selected image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAttachToOrder = () => {
    if (!capturedUrl) return;
    onAttachSalePhoto(capturedUrl);
    onClose();
  };

  const handleAssignToProduct = async () => {
    if (!capturedUrl || !selectedProductId) return;
    setSaving(true);
    try {
      await onAssignProductPhoto(selectedProductId, capturedUrl);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101720] shadow-2xl overflow-hidden card-3d-surface">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#0C3B2E] via-[#135340] to-[#0C3B2E] text-white">
          <div className="flex items-center gap-2.5">
            {tab === 'camera' ? <Camera className="w-5 h-5 text-[#E5C158]" /> : <ImageIcon className="w-5 h-5 text-[#E5C158]" />}
            <div>
              <h3 className="font-display text-sm font-bold">POS Camera &amp; Gallery Studio</h3>
              <p className="text-[11px] text-emerald-100/80">
                Scan barcodes, snap order receipts, or pick product photos from gallery
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCapturedUrl(null);
              setTab('camera');
            }}
            className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'camera'
                ? 'bg-[#0C3B2E] text-white shadow-md'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Camera className="w-4 h-4" />
            Live Camera &amp; Scanner
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setTab('gallery');
            }}
            className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'gallery'
                ? 'bg-[#C6A24B] text-[#090E14] shadow-md'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Device Gallery
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {capturedUrl ? (
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 flex items-center justify-center max-h-64">
                <img src={capturedUrl} alt="Captured POS media" className="max-h-64 object-contain" />
                <button
                  type="button"
                  onClick={() => setCapturedUrl(null)}
                  className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold hover:bg-black cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retake
                </button>
              </div>

              {scanResult && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
                  <span>
                    Detected Barcode: <strong className="font-mono">{scanResult}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const found = onBarcodeDetected(scanResult);
                      if (found) onClose();
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    Add to Cart
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleAttachToOrder}
                  className="btn-3d inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C3B2E] hover:bg-[#135340] px-4 py-3 text-xs font-bold text-white cursor-pointer"
                >
                  <Paperclip className="w-4 h-4 text-[#E5C158]" />
                  Attach to Current Sale / Slip
                </button>

                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-2.5 py-2.5 text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={saving || !selectedProductId}
                    onClick={() => void handleAssignToProduct()}
                    className="btn-3d inline-flex items-center gap-1 rounded-xl bg-[#C6A24B] hover:bg-[#b5913c] px-3 py-2.5 text-xs font-bold text-[#090E14] whitespace-nowrap cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Set Item Photo
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'camera' ? (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-20'}`}
                />
                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-56 h-32 rounded-xl border-2 border-[#E5C158]/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)] flex items-end justify-center pb-1.5">
                      <span className="text-[10px] font-mono text-[#E5C158] bg-black/60 px-2 py-0.5 rounded">
                        Align Barcode or Receipt
                      </span>
                    </div>
                  </div>
                )}
                {!cameraActive && !cameraError && (
                  <p className="absolute text-xs text-slate-300">Starting camera...</p>
                )}
                {cameraError && (
                  <div className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center bg-slate-950/90 text-xs text-slate-300 space-y-3">
                    <Camera className="w-8 h-8 text-[#E5C158]" />
                    <p>{cameraError}</p>
                  </div>
                )}
              </div>

              {scanResult && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs">
                  <span>
                    Scanned code <strong className="font-mono">{scanResult}</strong> not matched to any SKU yet.
                  </span>
                  <ScanBarcode className="w-4 h-4 text-amber-500" />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4" />
                    Flip Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Native Camera App
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!cameraActive}
                  onClick={handleCaptureFrame}
                  className="btn-3d inline-flex items-center gap-2 rounded-xl bg-[#0C3B2E] hover:bg-[#135340] disabled:opacity-40 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#E5C158]" />
                  Capture Photo
                </button>
              </div>
              <input
                ref={cameraFileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleFilePicked(e)}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => galleryFileRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-[#C6A24B]/60 hover:border-[#C6A24B] bg-gradient-to-br from-amber-500/5 via-emerald-500/5 to-transparent p-10 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition"
              >
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0C3B2E] to-[#1a6b54] text-[#E5C158] flex items-center justify-center shadow-lg">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Choose Photo from Device Gallery
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Attach bank/JazzCash transfer slips, customer orders, product photos, or scan barcodes from gallery images
                  </p>
                </div>
                <span className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-[#C6A24B] px-4 py-2 text-xs font-bold text-[#090E14]">
                  <Upload className="w-3.5 h-3.5" />
                  Browse Gallery
                </span>
              </button>
              <input
                ref={galleryFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFilePicked(e)}
                className="hidden"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
