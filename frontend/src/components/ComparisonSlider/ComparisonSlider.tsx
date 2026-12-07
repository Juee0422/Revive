import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Columns2, Eye, Maximize2, Minimize2, MoveHorizontal, Sparkles } from 'lucide-react';

export type ComparisonViewMode = 'split' | 'original' | 'processed';

interface ComparisonSliderProps {
  originalSrc: string;
  processedSrc: string;
  originalLabel?: string;
  processedLabel?: string;
  viewMode?: ComparisonViewMode;
  onViewModeChange?: (mode: ComparisonViewMode) => void;
  zoom?: number;
  darkSurface?: boolean;
  className?: string;
  allowFullscreen?: boolean;
}

export const ComparisonSlider: React.FC<ComparisonSliderProps> = ({
  originalSrc,
  processedSrc,
  originalLabel = 'Original',
  processedLabel = 'Digitized',
  viewMode: controlledMode,
  onViewModeChange,
  zoom = 1,
  darkSurface = false,
  className = '',
  allowFullscreen = true,
}) => {
  const [internalMode, setInternalMode] = useState<ComparisonViewMode>('split');
  const viewMode = controlledMode ?? internalMode;
  const setViewMode = onViewModeChange ?? setInternalMode;

  const [position, setPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(2, Math.min(98, pct)));
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      await document.exitFullscreen();
    } else if (el.requestFullscreen) {
      await el.requestFullscreen();
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (viewMode !== 'split') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || viewMode !== 'split') return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (viewMode !== 'split') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((p) => Math.max(2, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((p) => Math.min(98, p + 4));
    }
  };

  const btnBase = darkSurface
    ? 'text-[#C9B79F] hover:text-[#F8F5EF] hover:bg-[#3B3025]'
    : 'text-[#5E4732] hover:bg-[#F1E9DC]';
  const btnActive = darkSurface
    ? 'bg-[#8D7662] text-[#F8F5EF]'
    : 'bg-[#5E4732] text-[#F8F5EF]';

  return (
    <div
      ref={containerRef}
      className={`flex flex-col ${isFullscreen ? 'bg-[#1D1712] p-4' : ''} ${className}`}
    >
      {/* Top Mode Controls */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Comparison view mode"
          className={`inline-flex rounded-full border p-0.5 ${
            darkSurface
              ? 'border-[#3B3025] bg-[#251E17]'
              : 'border-[#B8A795]/60 bg-[#F8F5EF]'
          }`}
        >
          <button
            type="button"
            onClick={() => setViewMode('original')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-medium transition-colors ${
              viewMode === 'original' ? btnActive : btnBase
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {originalLabel}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-medium transition-colors ${
              viewMode === 'split' ? btnActive : btnBase
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Split
          </button>
          <button
            type="button"
            onClick={() => setViewMode('processed')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-medium transition-colors ${
              viewMode === 'processed' ? btnActive : btnBase
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {processedLabel}
          </button>
        </div>

        {allowFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit full-screen comparison' : 'Enter full-screen comparison'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-label text-xs font-medium transition-colors ${
              darkSurface
                ? 'border-[#3B3025] bg-[#251E17] text-[#C9B79F] hover:text-[#F8F5EF]'
                : 'border-[#B8A795]/60 bg-[#F8F5EF] text-[#5E4732] hover:bg-[#F1E9DC]'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          </button>
        )}
      </div>

      {/* Comparison Viewport */}
      <div
        ref={stageRef}
        data-cursor="photo"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative select-none overflow-hidden rounded-xl border ${
          darkSurface
            ? 'border-[#3B3025] bg-[#16110D]'
            : 'border-[#B8A795]/70 bg-[#EAE0CE]'
        } ${isFullscreen ? 'flex-1' : 'aspect-[4/3] w-full'} touch-none`}
      >
        <div
          className="relative h-full w-full transition-transform duration-150 ease-out"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          {/* Processed (Right / Full base) */}
          <img
            src={processedSrc}
            alt={processedLabel}
            draggable={false}
            className={`h-full w-full object-contain transition-opacity duration-150 ${
              viewMode === 'original' ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Original (Left clipped overlay) */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              clipPath:
                viewMode === 'original'
                  ? 'inset(0 0 0 0)'
                  : viewMode === 'processed'
                    ? 'inset(0 100% 0 0)'
                    : `inset(0 ${100 - position}% 0 0)`,
            }}
          >
            <img
              src={originalSrc}
              alt={originalLabel}
              draggable={false}
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Corner Badges */}
        {viewMode !== 'processed' && (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#32291A]/80 px-2.5 py-1 font-label text-[11px] font-medium text-[#F8F5EF] backdrop-blur-xs">
            {originalLabel}
          </span>
        )}
        {viewMode !== 'original' && (
          <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-[#5E4732]/85 px-2.5 py-1 font-label text-[11px] font-medium text-[#F8F5EF] backdrop-blur-xs">
            {processedLabel}
          </span>
        )}

        {/* Draggable Divider */}
        {viewMode === 'split' && (
          <div
            role="slider"
            tabIndex={0}
            aria-label="Before and after comparison divider"
            aria-valuemin={2}
            aria-valuemax={98}
            aria-valuenow={Math.round(position)}
            onKeyDown={handleKeyDown}
            className="absolute inset-y-0 z-10 flex w-8 -translate-x-1/2 cursor-ew-resize items-center justify-center focus-visible:outline-none"
            style={{ left: `${position}%` }}
          >
            <div className="h-full w-0.5 bg-[#F8F5EF] shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
            <div className="absolute flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#F8F5EF] bg-[#5E4732] text-[#F8F5EF] shadow-lg">
              <MoveHorizontal className="h-4 w-4" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
