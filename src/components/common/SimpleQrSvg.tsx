import React, { useMemo } from 'react';

interface SimpleQrSvgProps {
  value: string;
  size?: number;
  label?: string;
}

// Version 3-L (29x29, 55 data bytes, 15 EC codewords) pure-TS ISO QR encoder for offline Raast/Bank QR invoices
const VERSION = 3;
const GRID_SIZE = 29;
const DATA_CODEWORDS = 55;
const EC_CODEWORDS = 15;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeEcBytes(data: number[], ecLen: number): number[] {
  const gen = buildRsGenerator(ecLen);
  const res = [...data, ...new Array<number>(ecLen).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
}

function encodeFormatInfo(maskId: number): number {
  // Error correction level L = 01
  const data = (0b01 << 3) | (maskId & 0x7);
  let rem = data << 10;
  const g = 0x537;
  for (let bit = 14; bit >= 10; bit--) {
    if (rem & (1 << bit)) {
      rem ^= g << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function buildQrMatrix(text: string): boolean[][] {
  const utf8 = Array.from(new TextEncoder().encode(text)).slice(0, DATA_CODEWORDS - 2);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode: Byte (0100), Length (8 bits for V3)
  pushBits(0b0100, 4);
  pushBits(utf8.length, 8);
  for (const b of utf8) pushBits(b, 8);
  // Terminator
  for (let i = 0; i < 4 && bits.length < DATA_CODEWORDS * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    codewords.push(byte);
  }
  let padToggle = true;
  while (codewords.length < DATA_CODEWORDS) {
    codewords.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  const ec = computeEcBytes(codewords, EC_CODEWORDS);
  const allCodewords = [...codewords, ...ec];
  const bitStream: number[] = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((cw >> b) & 1);
  }
  // Remainder bits for Version 3 = 7
  for (let r = 0; r < 7; r++) bitStream.push(0);

  const modules: number[][] = Array.from({ length: GRID_SIZE }, () => new Array<number>(GRID_SIZE).fill(-1));
  const reserved: boolean[][] = Array.from({ length: GRID_SIZE }, () => new Array<boolean>(GRID_SIZE).fill(false));

  const setFixed = (r: number, c: number, val: boolean) => {
    if (r < 0 || c < 0 || r >= GRID_SIZE || c >= GRID_SIZE) return;
    modules[r][c] = val ? 1 : 0;
    reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= GRID_SIZE || cc >= GRID_SIZE) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(rr, cc, inOuter && (onBorder || inCore));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, GRID_SIZE - 7);
  placeFinder(GRID_SIZE - 7, 0);

  // Alignment pattern for V3 at (22, 22)
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setFixed(22 + r, 22 + c, dark);
    }
  }

  // Timing patterns
  for (let i = 8; i < GRID_SIZE - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Dark module
  setFixed(4 * VERSION + 9, 8, true);

  // Reserve format info strips
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][GRID_SIZE - 1 - i] = true;
    reserved[GRID_SIZE - 1 - i][8] = true;
  }

  // Zigzag placement
  let bitIdx = 0;
  let upward = true;
  for (let col = GRID_SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < GRID_SIZE; i++) {
      const row = upward ? GRID_SIZE - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[row][c]) {
          modules[row][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate mask 0 and mask 2 and pick lowest dark-imbalance score
  const applyMask = (maskId: number): boolean[][] => {
    const out = modules.map((row, r) =>
      row.map((val, c) => {
        if (reserved[r][c]) return val === 1;
        const flip =
          maskId === 0
            ? (r + c) % 2 === 0
            : maskId === 1
            ? r % 2 === 0
            : maskId === 2
            ? c % 3 === 0
            : (r + c) % 3 === 0;
        return (val === 1) !== flip;
      })
    );

    const fmt = encodeFormatInfo(maskId);
    const getBit = (idx: number) => ((fmt >> idx) & 1) === 1;
    // Place format info around top-left finder
    const coordsA: [number, number][] = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const [rr, cc] = coordsA[i];
      out[rr][cc] = getBit(14 - i);
    }
    for (let i = 0; i < 7; i++) {
      out[GRID_SIZE - 1 - i][8] = getBit(i);
    }
    for (let i = 0; i < 8; i++) {
      out[8][GRID_SIZE - 8 + i] = getBit(7 + i);
    }
    return out;
  };

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = applyMask(0);
  for (const m of [0, 1, 2, 3]) {
    const grid = applyMask(m);
    let dark = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c]) dark++;
      }
    }
    const diff = Math.abs((dark * 100) / (GRID_SIZE * GRID_SIZE) - 50);
    if (diff < bestScore) {
      bestScore = diff;
      bestMask = m;
      bestGrid = grid;
    }
  }
  void bestMask;
  return bestGrid;
}

export const SimpleQrSvg: React.FC<SimpleQrSvgProps> = ({ value, size = 84, label }) => {
  const matrix = useMemo(() => buildQrMatrix(value || 'KAHF-TRADERS'), [value]);
  const quiet = 2;
  const total = GRID_SIZE + quiet * 2;

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        className="bg-white rounded border border-slate-300 shrink-0"
        role="img"
        aria-label={label || `QR code for ${value}`}
      >
        <rect x="0" y="0" width={total} height={total} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((cell, c) =>
            cell ? <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0f172a" /> : null
          )
        )}
      </svg>
      {label && <span className="text-[9px] font-mono text-slate-600 text-center leading-tight">{label}</span>}
    </div>
  );
};
