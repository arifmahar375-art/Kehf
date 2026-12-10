import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export interface LocalMediaRecord {
  id: string; // e.g., 'prod_<productId>' or 'sale_<saleId>' or 'business_signature'
  kind: 'product' | 'sale_attachment' | 'signature';
  dataUrl: string;
  fileName?: string;
  updatedAt: string;
}

interface MediaDB extends DBSchema {
  media: { key: string; value: LocalMediaRecord };
}

let mediaDbPromise: Promise<IDBPDatabase<MediaDB>> | null = null;

function getMediaDb(): Promise<IDBPDatabase<MediaDB>> {
  if (!mediaDbPromise) {
    mediaDbPromise = openDB<MediaDB>('kahf_media_v1', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media', { keyPath: 'id' });
        }
      },
    });
  }
  return mediaDbPromise;
}

export async function saveLocalMedia(record: LocalMediaRecord): Promise<void> {
  const db = await getMediaDb();
  await db.put('media', record);
}

export async function getLocalMedia(id: string): Promise<LocalMediaRecord | undefined> {
  const db = await getMediaDb();
  return db.get('media', id);
}

export async function getAllLocalMedia(): Promise<Record<string, string>> {
  const db = await getMediaDb();
  const rows = await db.getAll('media');
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.id] = r.dataUrl;
  }
  return map;
}

export async function deleteLocalMedia(id: string): Promise<void> {
  const db = await getMediaDb();
  await db.delete('media', id);
}

export function compressImageFileToDataUrl(
  file: Blob,
  maxWidth = 480,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function processSignatureImageToPng(
  file: Blob,
  removeLightBg = true,
  maxWidth = 380,
  maxHeight = 140
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read signature image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid signature image file.'));
      img.onload = () => {
        const scale = Math.min(
          1,
          maxWidth / Math.max(1, img.width),
          maxHeight / Math.max(1, img.height)
        );
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        if (removeLightBg) {
          const imgData = ctx.getImageData(0, 0, w, h);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            const a = d[i + 3];
            if (a > 0 && r > 220 && g > 220 && b > 220) {
              d[i + 3] = 0;
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 75000) {
          // Fallback resize down slightly so it always fits safely inside Firestore 80KB field rule
          const sCanvas = document.createElement('canvas');
          sCanvas.width = Math.round(w * 0.7);
          sCanvas.height = Math.round(h * 0.7);
          const sCtx = sCanvas.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(canvas, 0, 0, sCanvas.width, sCanvas.height);
            dataUrl = sCanvas.toDataURL('image/png');
          }
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function playPosBeep(ok = true): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(ok ? 1180 : 340, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Ignore audio context restrictions
  }
}
