import React, { useRef, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import type { CornerPoint } from '../../types/revive';

interface CornerCropOverlayProps {
  imageSrc: string;
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
  onChange: (next: [CornerPoint, CornerPoint, CornerPoint, CornerPoint]) => void;
  onResetAuto?: () => void;
  darkSurface?: boolean;
}

const CORNER_LABELS = ['Top-Left', 'Top-Right', 'Bottom-Right', 'Bottom-Left'];

export const CornerCropOverlay: React.FC<CornerCropOverlayProps> = ({
  imageSrc,
  corners,
  onChange,
  onResetAuto,
  darkSurface = false,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const updateCornerFromPointer = (index: number, clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0.0, Math.min(1.0, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.0, Math.min(1.0, (clientY - rect.top) / rect.height));
    const next = [...corners] as [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
    next[index] = { x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) };
    onChange(next);
  };

  const handleKeyAdjust = (index: number, e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.03 : 0.008;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const next = [...corners] as [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
    next[index] = {
      x: Number(Math.max(0, Math.min(1, corners[index].x + dx)).toFixed(4)),
      y: Number(Math.max(0, Math.min(1, corners[index].y + dy)).toFixed(4)),
    };
    onChange(next);
  };

  const polygonPoints = corners
    .map((pt) => `${pt.x * 100},${pt.y * 100}`)
    .join(' ');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs ${darkSurface ? 'text-[#C9B79F]' : 'text-[#5E4732]'}`}>
          Drag any of the four corner markers to refine the detected photograph edges.
        </p>
        {onResetAuto && (
          <button
            type="button"
            onClick={onResetAuto}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-label text-xs font-medium transition-colors ${
              darkSurface
                ? 'border-[#3B3025] bg-[#251E17] text-[#F8F5EF] hover:bg-[#3B3025]'
                : 'border-[#B8A795] bg-[#F8F5EF] text-[#5E4732] hover:bg-[#F1E9DC]'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            Re-detect Corners
          </button>
        )}
      </div>

      {/* Exact aspect-matched stage so 0..1 coordinates align 1:1 with the image */}
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border p-3 ${
          darkSurface
            ? 'border-[#3B3025] bg-[#16110D]'
            : 'border-[#B8A795]/70 bg-[#EAE0CE]'
        }`}
      >
        <div ref={stageRef} className="relative inline-block max-h-[60vh] max-w-full select-none">
          <img
            src={imageSrc}
            alt="Photograph with adjustable boundary corners"
            draggable={false}
            className="block max-h-[58vh] w-auto max-w-full rounded-sm object-contain"
          />

          {/* Shaded outer mask + crisp boundary polygon */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <mask id="revive-crop-mask">
                <rect x="0" y="0" width="100" height="100" fill="white" />
                <polygon points={polygonPoints} fill="black" />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100"
              height="100"
              fill="rgba(25, 19, 13, 0.56)"
              mask="url(#revive-crop-mask)"
            />
            <polygon
              points={polygonPoints}
              fill="none"
              stroke="#F8F5EF"
              strokeWidth="0.55"
              vectorEffect="non-scaling-stroke"
            />
            <polygon
              points={polygonPoints}
              fill="none"
              stroke="#C9B79F"
              strokeDasharray="1.8 1.4"
              strokeWidth="0.35"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Draggable corner handles */}
          {corners.map((pt, idx) => (
            <button
              key={CORNER_LABELS[idx]}
              type="button"
              aria-label={`${CORNER_LABELS[idx]} photograph boundary corner`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setActiveIndex(idx);
                updateCornerFromPointer(idx, e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (activeIndex === idx) {
                  updateCornerFromPointer(idx, e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => setActiveIndex(null)}
              onPointerCancel={() => setActiveIndex(null)}
              onKeyDown={(e) => handleKeyAdjust(idx, e)}
              className={`absolute z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full border-2 transition-transform ${
                activeIndex === idx
                  ? 'scale-125 border-[#F8F5EF] bg-[#5E4732] shadow-xl'
                  : 'border-[#F8F5EF] bg-[#32291A]/90 shadow-md hover:scale-110'
              }`}
              style={{
                left: `${pt.x * 100}%`,
                top: `${pt.y * 100}%`,
              }}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#F8F5EF]" />
            </button>
          ))}
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-[#8D7662]">
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        Perspective correction preserves the printed photograph&rsquo;s natural aspect ratio without stretching.
      </p>
    </div>
  );
};
