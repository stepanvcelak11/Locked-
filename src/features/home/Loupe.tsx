import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../../components/Icon';
import { useStore, type NavIntent } from '../../store/AppStore';
import { sound } from '../../lib/audio';
import { vibrate } from '../../lib/haptics';
import { PEEK } from '../../lib/peek';
import type { TabId } from '../../types';

export interface Peek {
  title: string;
  /** material of the page behind it (same as the section's background) */
  surface: string;
  color: string;
  icon: IconName;
  lines: [string, string][];
  /** the page this object opens: the lens shows it for real */
  go?: { tab: TabId; extra?: Omit<NavIntent, 'tab' | 'stamp'> };
}

const R = 112; // lens radius (px)
const D = R * 2;
// the lens floats up-left of the finger, the finger holds the handle
const OFF_X = -70;
const OFF_Y = -136;

type PeekWin = Window & { __peek?: (t: TabId, extra?: Omit<NavIntent, 'tab' | 'stamp'>) => void };

/**
 * A magnifying glass resting on the desk. Drag it over anything: the lens shows the page
 * that object opens (a live, scaled copy of the app), and letting go over it opens it.
 */
export function Loupe({ peek, caption }: { peek: Record<string, Peek>; caption: string }) {
  const { toast } = useStore();
  const [drag, setDrag] = useState(false);
  const [target, setTarget] = useState<{ key: string; el: HTMLElement } | null>(null);
  // the preview app is loaded once (on first touch, or quietly when the desk is idle) and kept
  const [armed, setArmed] = useState(false);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  // what the glass shows: the last object it was over in this drag (stays while crossing gaps)
  const [view, setView] = useState<{ key: string; el: HTMLElement } | null>(null);
  const [switching, setSwitching] = useState(false);
  const pan = useRef({ want: 0, cur: 0, content: 0 });
  const pageBox = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const start = useRef({ x: 0, y: 0, moved: false });
  const hit = useRef<HTMLElement | null>(null);
  const [size] = useState(() => ({ w: Math.min(window.innerWidth, 430), h: Math.min(window.innerHeight, 900) }));
  const scale = (D * 0.98) / size.w;

  // warm up when the desk has been idle for a moment (never inside the preview itself)
  useEffect(() => {
    if (PEEK || armed) return;
    const t = window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(() => setArmed(true), { timeout: 3000 });
      else setArmed(true);
    }, 2500);
    return () => window.clearTimeout(t);
  }, [armed]);

  const onFrameLoad = () => {
    // wait for the copy's store to come up
    let n = 0;
    const poll = () => {
      const w = frame.current?.contentWindow as PeekWin | null;
      if (w?.__peek) setReady(true);
      else if (n++ < 60) window.setTimeout(poll, 100);
    };
    poll();
  };

  // over an object that opens a page: drive the copy there; the previous page stays (dimmed)
  // until the new one has painted, so the glass never flashes
  const key = view?.key ?? null;
  const go = key ? peek[key]?.go : undefined;
  useEffect(() => {
    if (!key || !go || !ready) return;
    const w = frame.current?.contentWindow as PeekWin | null;
    if (!w?.__peek) return;
    setSwitching(true);
    w.__peek(go.tab, go.extra);
    let raf = 0;
    let n = 0;
    const settle = () => {
      // a few frames: React commits, the copy lays out, the copy paints
      if (++n < 5) raf = requestAnimationFrame(settle);
      else {
        pan.current.content = w.document.documentElement.scrollHeight;
        setShown(key);
        setSwitching(false);
      }
    };
    raf = requestAnimationFrame(settle);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  // like a real magnifier: sliding over an object slides through its page, top to bottom
  useEffect(() => {
    if (!drag) return;
    let raf = 0;
    const tick = () => {
      const pn = pan.current;
      pn.cur += (pn.want - pn.cur) * 0.18;
      const w = frame.current?.contentWindow;
      const box = pageBox.current;
      if (w && box && pn.content) {
        const visible = (D - 24) / scale; // page pixels the glass can show at once
        const off = pn.cur * Math.max(0, pn.content - visible);
        const sc = Math.min(off, Math.max(0, pn.content - size.h));
        if (Math.abs(w.scrollY - sc) > 0.5) w.scrollTo(0, sc);
        box.style.transform = `translate(-50%, ${14 - (off - sc) * scale}px) scale(${scale})`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drag, scale, size.h]);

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
    if (el) {
      const r = el.getBoundingClientRect();
      pan.current.want = Math.min(1, Math.max(0, (cy - r.top - r.height * 0.15) / (r.height * 0.7)));
    }
    if (el === hit.current) return;
    hit.current?.classList.remove('loupe-hit');
    hit.current = el;
    if (el) {
      el.classList.add('loupe-hit');
      vibrate(6);
      sound.pinSet(0.22);
      const t = { key: el.dataset.desk ?? `peek:${el.dataset.peek}`, el };
      setTarget(t);
      setView(t);
    } else setTarget(null);
  };

  // keep the lens in step with every pointer move without re-rendering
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
    setView(null);
    if (lens.current) lens.current.style.transform = 'translate(-9999px,-9999px)';
    if (!start.current.moved) {
      toast({ icon: 'search', title: 'Chyť lupu a táhni ji po stole', body: 'V lupě uvidíš stránku, která se pod věcí skrývá. Když ji pustíš, otevře se.', ms: 6000 });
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

  const p = view ? (peek[view.key] ?? fromLabel(view.el)) : null;
  // a page object shows the live page (the old one, dimmed, while the new one loads)
  const page = !!p?.go && shown != null;
  const pageOpacity = !page ? 0 : switching || shown !== view?.key ? 0.35 : target ? 1 : 0.6;
  const base = `${location.pathname}?peek=1#home`;

  return (
    <>
      <button
        type="button"
        aria-label="Lupa: táhni ji po stole a uvidíš stránku, která se pod věcí skrývá. Puštěním ji otevřeš."
        title="Lupa – táhni po stole"
        className={`desk-item loupe-grip flex min-w-0 max-w-[56px] flex-1 select-none flex-col items-center gap-0.5 rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-[var(--tint-soft)] ${drag ? 'opacity-30' : ''}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, y: e.clientY, moved: false };
          setArmed(true);
          setDrag(true);
          place(e.clientX, e.clientY);
          if (lens.current) lens.current.style.transform = 'translate(-9999px,-9999px)';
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

      {/* the lens stays mounted once armed, so the preview app inside it is loaded only once */}
      {(armed || drag) &&
        createPortal(
          <div
            ref={lens}
            className="pointer-events-none fixed left-0 top-0 z-[95]"
            style={{ width: D, height: D, transform: 'translate(-9999px,-9999px)', visibility: drag ? 'visible' : 'hidden' }}
            aria-hidden="true"
          >
            <div data-handle className="absolute left-1/2 top-1/2 h-[18px] origin-left -translate-y-1/2 rounded-r-full bg-[linear-gradient(180deg,#4a3524,#2c1f14)] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.5)]" style={{ width: 60 }}>
              <span className="absolute left-0 top-0 h-full w-5 bg-[linear-gradient(180deg,#e6c27e,#a8803f)]" />
            </div>
            <div className={`absolute inset-0 overflow-hidden rounded-full border-[7px] border-[#2a2d33] bg-ink-950 shadow-[0_0_0_1.5px_#e2a92a_inset,0_16px_34px_-10px_rgba(0,0,0,0.55)] ${drag ? 'loupe-in' : ''}`}>
              {/* the real page, scaled down: top of the page at the top of the glass */}
              <div
                ref={pageBox}
                className="absolute left-1/2 top-0 origin-top transition-opacity duration-150"
                // nudged down so the page title sits where the glass is wide, not in the narrow top
                style={{ width: size.w, height: size.h, transform: `translate(-50%, 14px) scale(${scale})`, opacity: pageOpacity }}
              >
                {armed && (
                  <iframe
                    ref={frame}
                    src={base}
                    title="Náhled stránky"
                    tabIndex={-1}
                    onLoad={onFrameLoad}
                    className="block border-0"
                    style={{ width: size.w, height: size.h, pointerEvents: 'none' }}
                  />
                )}
              </div>
              {!page &&
                (p ? (
                  <div key={view!.key} className="surface loupe-page absolute inset-0 flex flex-col items-center justify-center px-7 text-center" data-surface={p.surface}>
                    <span className="flex items-center gap-1.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white" style={{ background: p.color }}>
                        <Icon name={p.icon} size={14} strokeWidth={2.6} />
                      </span>
                      <span className="font-display text-[18px] font-semibold leading-tight text-slate-50">{p.title}</span>
                    </span>
                    <span className="mt-1.5 max-w-[160px] space-y-0.5">
                      {p.lines.map(([k, v]) => (
                        <span key={k + v} className="line-clamp-2 block text-[12px] leading-snug text-slate-300">
                          {k && <span className="text-slate-400">{k} </span>}
                          <b className="font-semibold text-slate-50">{v}</b>
                        </span>
                      ))}
                    </span>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[rgba(220,235,245,0.14)] px-8 text-center font-hand text-[19px] leading-tight text-slate-400">
                    najeď na věc na stole
                  </div>
                ))}
              {p && target && (
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#17181c]/85 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white">
                  pusť = {p.go ? 'otevřít' : 'použít'}
                </span>
              )}
              {/* glass glare */}
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),transparent_36%)]" />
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
