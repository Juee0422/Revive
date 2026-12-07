import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

type CursorMode = 'default' | 'interactive' | 'photo';

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [mode, setMode] = useState<CursorMode>('default');

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);
    document.body.classList.add('has-custom-cursor');

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      setPos({ x: e.clientX, y: e.clientY });
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (!target) {
        setMode('default');
        return;
      }
      if (target.closest('[data-cursor="photo"]')) {
        setMode('photo');
      } else if (
        target.closest('button, a, [role="button"], [role="slider"], input[type="range"], label[for]')
      ) {
        setMode('interactive');
      } else {
        setMode('default');
      }
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    return () => {
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  if (!enabled || !visible) return null;

  const size = mode === 'photo' ? 38 : mode === 'interactive' ? 30 : 18;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[9999] flex items-center justify-center rounded-full transition-[width,height,background-color,border-color] duration-150 ease-out"
      style={{
        width: size,
        height: size,
        transform: `translate3d(${pos.x - size / 2}px, ${pos.y - size / 2}px, 0)`,
        backgroundColor:
          mode === 'photo'
            ? 'rgba(94, 71, 50, 0.88)'
            : mode === 'interactive'
              ? 'rgba(141, 118, 98, 0.25)'
              : 'rgba(94, 71, 50, 0.55)',
        border:
          mode === 'interactive'
            ? '1.5px solid #5E4732'
            : mode === 'photo'
              ? '1.5px solid #F8F5EF'
              : '1px solid rgba(248, 245, 239, 0.5)',
      }}
    >
      {mode === 'photo' && <Search className="w-4 h-4 text-[#F8F5EF]" strokeWidth={2} />}
    </div>
  );
};
