import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LockItem } from '../../types';
import { LockArt } from '../../components/svg/LockArt';
import { BeltBadge } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { sound } from '../../lib/audio';

const ITEM = 96;

/**
 * Pick the lock by turning a shelf: locks stand on a plank in a row, the one in the
 * middle faces you, the others turn away in 3D. Swipe (or tap one) to choose.
 */
export function LockShelf({ locks, value, onChange }: { locks: LockItem[]; value: string | null; onChange: (id: string | null) => void }) {
  const items: (LockItem | null)[] = [null, ...locks];
  const scroller = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const centered = useRef(Math.max(0, items.findIndex((l) => (l?.id ?? null) === value)));
  const [shown, setShown] = useState(centered.current);
  const settle = useRef<number | undefined>(undefined);

  const paint = () => {
    const el = scroller.current;
    if (!el) return;
    const mid = el.scrollLeft / ITEM;
    cells.current.forEach((c, i) => {
      if (!c) return;
      const d = Math.max(-2.5, Math.min(2.5, i - mid));
      const a = Math.abs(d);
      c.style.transform = `perspective(520px) rotateY(${-d * 38}deg) scale(${1 - Math.min(a, 2) * 0.16}) translateZ(${-a * 18}px)`;
      c.style.opacity = String(1 - Math.min(a, 2) * 0.28);
      c.style.zIndex = String(10 - Math.round(a * 2));
    });
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(mid)));
    if (idx !== centered.current) {
      centered.current = idx;
      setShown(idx);
      sound.pinSet(0.22);
    }
  };

  // start with the current lock in the middle
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = centered.current * ITEM;
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  const onScroll = () => {
    paint();
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const l = items[centered.current];
      const id = l?.id ?? null;
      if (id !== value) onChange(id);
    }, 140);
  };

  const cur = items[shown];
  return (
    <div className="select-none">
      <div className="relative">
        <div ref={scroller} onScroll={onScroll} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto pb-1 pt-3" data-no-tap-sound>
          <span className="shrink-0" style={{ width: `calc(50% - ${ITEM / 2}px)` }} />
          {items.map((l, i) => (
            <button
              key={l?.id ?? 'none'}
              ref={(n) => {
                cells.current[i] = n;
              }}
              type="button"
              className="flex h-[112px] shrink-0 snap-center items-end justify-center will-change-transform"
              style={{ width: ITEM }}
              aria-label={l ? `${l.brand} ${l.name}` : 'Bez zámku'}
              aria-pressed={i === shown}
              onClick={() => scroller.current?.scrollTo({ left: i * ITEM, behavior: 'smooth' })}
            >
              {l ? (
                <LockArt formFactor={l.formFactor} mechanism={l.mechanism} belt={l.belt} className="h-[100px] w-[80px] drop-shadow-[0_4px_0_rgba(27,21,51,0.22)]" />
              ) : (
                <span className="mb-1 flex h-[84px] w-[66px] items-center justify-center rounded-[18px] border-[3px] border-dashed border-slate-600 text-slate-500">
                  <Icon name="x" size={26} strokeWidth={2.8} />
                </span>
              )}
            </button>
          ))}
          <span className="shrink-0" style={{ width: `calc(50% - ${ITEM / 2}px)` }} />
        </div>
        {/* the plank the locks stand on */}
        <div className="plank pointer-events-none mx-1 h-3.5 rounded-[5px]" />
        <div className="pointer-events-none mx-8 flex justify-between">
          <span className="h-3 w-2 bg-[var(--wood-edge)]" />
          <span className="h-3 w-2 bg-[var(--wood-edge)]" />
        </div>
        {/* centre marker */}
        <span className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 text-brass-500" aria-hidden="true">
          <Icon name="chevronDown" size={18} strokeWidth={3.2} />
        </span>
      </div>
      <div className="mt-1 flex min-h-[28px] items-center justify-center gap-2 text-center">
        <span className="truncate font-display text-[18px] font-semibold text-slate-50">{cur ? `${cur.brand} ${cur.name}` : 'Bez zámku'}</span>
        {cur && <BeltBadge belt={cur.belt} size="sm" />}
      </div>
    </div>
  );
}
