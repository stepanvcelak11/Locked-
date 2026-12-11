import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../../components/Icon';
import { useStore } from '../../store/AppStore';
import { sound } from '../../lib/audio';
import { vibrate } from '../../lib/haptics';

export interface Peek {
  title: string;
  /** material of the page behind it (same as the section's background) */
  surface: string;
  color: string;
  icon: IconName;
  lines: [string, string][];
}

const R = 96; // lens radius (px)
// the lens floats up-left of the finger, the finger holds the handle
const OFF_X = -62;
const OFF_Y = -116;

/**
 * A magnifying glass resting on the desk. Drag it over anything: the lens shows what is
 * inside (a little preview of the page), and letting go over an object opens it.
 */
export function Loupe({ peek, caption }: { peek: Record<string, Peek>; caption: string }) {
  const { toast } = useStore();
  const [drag, setDrag] = useState(false);
  const [target, setTarget] = useState<{ key: string; el: HTMLElement } | null>(null);
  const lens = useRef<HTMLDivElement>(null);
  const start = useRef({ x: 0, y: 0, moved: false });
  const hit = useRef<HTMLElement | null>(null);

  const place = (x: number, y: number) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cx = Math.min(vw - R - 4, Math.max(R + 4, x + OFF_X));
    const cy = Math.min(vh - R - 4, Math.max(R + 4, y + OFF_Y));
    const el = lens.current;
    if (el) {
      el.style.transform = `translate(${cx - R}px, ${cy - R}px)`;
      // the handle always points from the lens to the finger
      const h = el.querySelector<HTMLElement>('[data-handle]');
      if (h) {
        const a = Math.atan2(y - cy, x - cx);
        const len = Math.max(0, Math.hypot(x - cx, y - cy) - R + 26);
        h.style.transform = `rotate(${a}rad) translateX(${R - 6}px)`;
        h.style.width = `${len}px`;
      }
    }
    return { cx, cy };
  };

  const look = (cx: number, cy: number) => {
    const under = document.elementFromPoint(cx, cy) as HTMLElement | null;
    const el = under?.closest<HTMLElement>('[data-desk], [data-peek]') ?? null;
    if (el === hit.current) return;
    hit.current?.classList.remove('loupe-hit');
    hit.current = el;
    if (el) {
      el.classList.add('loupe-hit');
      vibrate(6);
      sound.pinSet(0.22);
      setTarget({ key: el.dataset.desk ?? `peek:${el.dataset.peek}`, el });
    } else setTarget(null);
  };

  // keep the lens and the glow in sync with every pointer move without re-rendering
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (!start.current.moved && Math.hypot(dx, dy) < 6) return;
    start.current.moved = true;
    const { cx, cy } = place(e.clientX, e.clientY);
    look(cx, cy);
  };

  const end = (open: boolean) => {
    const el = hit.current;
    el?.classList.remove('loupe-hit');
    hit.current = null;
    setDrag(false);
    setTarget(null);
    if (!start.current.moved) {
      toast({ icon: 'search', title: 'Chyť lupu a táhni ji po stole', body: 'V lupě uvidíš, co je uvnitř. Když ji pustíš nad věcí, otevře se.', ms: 6000 });
      return;
    }
    // let the lens disappear first, then the camera flies into the object
    if (open && el) requestAnimationFrame(() => el.click());
  };

  useEffect(() => {
    if (!drag) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && end(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag]);

  const p = target ? (peek[target.key] ?? fromLabel(target.el)) : null;

  return (
    <>
      <button
        type="button"
        aria-label="Lupa: táhni ji po stole a uvidíš, co je uvnitř. Puštěním nad věcí ji otevřeš."
        title="Lupa – táhni po stole"
        className={`desk-item loupe-grip flex min-w-0 max-w-[56px] flex-1 select-none flex-col items-center gap-0.5 rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-[var(--tint-soft)] ${drag ? 'opacity-30' : ''}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, y: e.clientY, moved: false };
          setDrag(true);
          // first placement once the lens exists
          requestAnimationFrame(() => place(e.clientX, e.clientY));
        }}
        onPointerMove={onMove}
        onPointerUp={() => drag && end(true)}
        onPointerCancel={() => drag && end(false)}
        onClick={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toast({ icon: 'search', title: 'Lupa se ovládá tažením', body: 'Na klávesnici použij Tab a Enter přímo na věcech na stole.' });
          }
        }}
      >
        <span className="relative block aspect-[48/46] w-full max-w-[48px]">
          <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <ellipse cx="24" cy="42.5" rx="17" ry="2.2" fill="rgba(0,0,0,0.2)" />
            <path d="M30 30L42 41" stroke="#3a2a1c" strokeWidth="6" strokeLinecap="round" />
            <path d="M30 30L34 33.6" stroke="#c9a36b" strokeWidth="6.4" strokeLinecap="butt" />
            <circle cx="20" cy="20" r="14" fill="rgba(220,235,245,0.4)" stroke="#2a2d33" strokeWidth="3.6" />
            <circle cx="20" cy="20" r="11.8" fill="none" stroke="#e2a92a" strokeWidth="1" opacity="0.8" />
            <path d="M12 15a9 9 0 0 1 7-6" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.8" fill="none" />
          </svg>
        </span>
        <span className="font-hand text-[15px] leading-none text-[var(--wood-ink)]">{caption}</span>
      </button>

      {drag &&
        createPortal(
          <div ref={lens} className="pointer-events-none fixed left-0 top-0 z-[95]" style={{ width: R * 2, height: R * 2, transform: 'translate(-999px,-999px)' }} aria-hidden="true">
            {/* handle (behind the lens) */}
            <div data-handle className="absolute left-1/2 top-1/2 h-[18px] origin-left -translate-y-1/2 rounded-r-full bg-[linear-gradient(180deg,#4a3524,#2c1f14)] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.5)]" style={{ width: 60 }}>
              <span className="absolute left-0 top-0 h-full w-5 bg-[linear-gradient(180deg,#e6c27e,#a8803f)]" />
            </div>
            <div className="loupe-in absolute inset-0 overflow-hidden rounded-full border-[7px] border-[#2a2d33] shadow-[0_0_0_1.5px_#e2a92a_inset,0_16px_34px_-10px_rgba(0,0,0,0.55)]">
              {p ? (
                <div key={target!.key} className="surface loupe-page absolute inset-0 flex flex-col items-center justify-center px-6 text-center" data-surface={p.surface}>
                  <span className="flex items-center gap-1.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white" style={{ background: p.color }}>
                      <Icon name={p.icon} size={14} strokeWidth={2.6} />
                    </span>
                    <span className="font-display text-[18px] font-semibold leading-tight text-slate-50">{p.title}</span>
                  </span>
                  <span className="mt-1.5 max-w-[150px] space-y-0.5">
                    {p.lines.map(([k, v]) => (
                      <span key={k + v} className="line-clamp-2 block text-[12px] leading-snug text-slate-300">
                        {k && <span className="text-slate-400">{k} </span>}
                        <b className="font-semibold text-slate-50">{v}</b>
                      </span>
                    ))}
                  </span>
                  <span className="mt-2 rounded-full bg-[#17181c]/80 px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-wider text-white">pusť = otevřít</span>
                </div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[rgba(220,235,245,0.14)] px-6 text-center font-hand text-[18px] leading-tight text-[var(--wood-ink)]">
                  najeď na věc na stole
                </div>
              )}
              {/* glass glare */}
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_38%)]" />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** lamp and gadgets describe themselves: data-peek="Title|what it does" */
function fromLabel(el: HTMLElement): Peek {
  const [title, body = ''] = (el.dataset.peek ?? el.getAttribute('aria-label') ?? '').split('|');
  return { title, surface: 'home', color: '#5b6372', icon: 'sparkles', lines: body ? [['', body]] : [] };
}
