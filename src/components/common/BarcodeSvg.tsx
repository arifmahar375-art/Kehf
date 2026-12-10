import React from 'react';

// Deterministic Code-like SVG barcode renderer for thermal & A4 invoices and product labels
export const BarcodeSvg: React.FC<{ value: string; height?: number; className?: string }> = ({
  value,
  height = 36,
  className = '',
}) => {
  const clean = value || '000000000000';
  const bars: { x: number; w: number }[] = [];
  let cursor = 4;

  // Start guard
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 1 });
  cursor += 3;

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    const pattern = [
      ((code >> 0) & 1) + 1,
      ((code >> 1) & 1) + 1,
      ((code >> 2) & 1) + 1,
      ((code >> 3) & 1) + 1,
    ];
    for (let j = 0; j < pattern.length; j++) {
      if (j % 2 === 0) {
        bars.push({ x: cursor, w: pattern[j] });
      }
      cursor += pattern[j] + 1;
    }
  }

  // End guard
  bars.push({ x: cursor, w: 1 });
  cursor += 3;
  bars.push({ x: cursor, w: 2 });
  cursor += 6;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${cursor} ${height}`}
        className="h-9 w-auto max-w-full fill-current"
        aria-label={`Barcode ${clean}`}
      >
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={0} width={b.w} height={height} />
        ))}
      </svg>
      <span className="mt-0.5 font-mono text-[10px] tracking-[0.18em]">{clean}</span>
    </div>
  );
};
