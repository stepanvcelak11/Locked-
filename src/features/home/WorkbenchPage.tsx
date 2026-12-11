import { createContext, startTransition, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore, type NavIntent } from '../../store/AppStore';
import { Icon } from '../../components/Icon';
import { WIDTH } from '../../components/Shell';
import { LockArt } from '../../components/svg/LockArt';
import { KitFan } from '../../components/svg/ToolArt';
import { SECTION } from '../../lib/colors';
import { summarize } from '../../lib/stats';
import { formatTime, plural } from '../../lib/format';
import { GUIDES } from '../../data/guides';
import { camera, flyIn, flyOut, reducedMotion } from '../../lib/camera';
import type { Belt, TabId, ToolProfile } from '../../types';
import { BeltKnot } from '../../components/BeltCard';
import { beltProgress } from '../../lib/belts';
import { beltOf } from '../../data/labels';
import { useDeskGadgets } from './Gadgets';
import type { Peek } from './Loupe';

/**
 * Dílna – the home screen is a workbench seen from above. Every object on it is a
 * door into a section: the vise holds your lock (Stopky), the notebook is Návody,
 * the acrylic practice lock is Trénink, the trophy shelf is Statistiky, the wall
 * board and the cutting mat are your locks and tools. The desk fills up as you do.
 */
/* ─────────────── camera ───────────────
 * Tapping an object moves the camera into it until the object is the page (see
 * lib/camera). The desk stays mounted the whole time, only hidden while you are in a
 * section, so neither direction has to rebuild it. */

type Go = { tab: TabId; extra?: Omit<NavIntent, 'tab' | 'stamp'> };
const CameraCtx = createContext<(el: HTMLElement, key: string, go: Go) => void>(() => {});
let lastKey: string | null = null;
const FROM_TAB: Partial<Record<TabId, string>> = { timer: 'timer', library: 'library', arcade: 'arcade', stats: 'stats', gear: 'gear-locks' };
const KEEP_LAYOUT = typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');
const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;

export function WorkbenchPage({ tab }: { tab: TabId }) {
  const { data, updateSettings, navigate } = useStore();
  const sceneRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLElement>(null);
  const flying = useRef(false);
  const prevTab = useRef(tab);
  const [startHidden] = useState(tab !== 'home');

  const park = useCallback(() => {
    const wrap = wrapRef.current;
    const scene = sceneRef.current;
    flying.current = false;
    if (!wrap || !scene) return;
    scene.getAnimations().forEach((a) => a.cancel());
    wrap.removeAttribute('style');
    if (KEEP_LAYOUT) {
      // skipped from rendering but its layout is kept, so coming back is a repaint, not a rebuild
      Object.assign(wrap.style, { contentVisibility: 'hidden', padding: '0', pointerEvents: 'none' });
    } else wrap.hidden = true;
  }, []);

  const fly = useCallback(
    (el: HTMLElement, key: string, go: Go) => {
      const scene = sceneRef.current;
      const wrap = wrapRef.current;
      if (flying.current || camera.flight || camera.returning) return;
      if (!scene || !wrap || reducedMotion()) {
        navigate(go.tab, go.extra);
        return;
      }
      flying.current = true;
      lastKey = key;
      // lift the desk out of the page exactly where it is, so the section can be laid over it
      const r = wrap.getBoundingClientRect();
      Object.assign(wrap.style, { position: 'fixed', top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, margin: '0', maxWidth: 'none', zIndex: '20', pointerEvents: 'none' });
      flyIn(scene, el, key, go.tab, radiusOf(el), () => {
        // let the flight's first frames reach the compositor, then build the section
        requestAnimationFrame(() => requestAnimationFrame(() => startTransition(() => navigate(go.tab, go.extra))));
      }, park);
    },
    [navigate, park],
  );

  useLayoutEffect(() => {
    const prev = prevTab.current;
    prevTab.current = tab;
    if (prev === tab) return;
    const wrap = wrapRef.current;
    const scene = sceneRef.current;
    if (!wrap || !scene) return;
    if (tab !== 'home') {
      // left by the keyboard, a post-it link or a deep link: no flight, just step aside
      if (!flying.current) park();
      return;
    }
    // coming back: the desk is still here, unhide it and pull out of the object you were in
    scene.getAnimations().forEach((a) => a.cancel());
    flying.current = false;
    wrap.removeAttribute('style');
    wrap.hidden = false;
    // the screen changed while away (rotation): refit once the camera has landed
    if (refit.current) window.setTimeout(() => fit(), 700);
    const key = lastKey && (lastKey.startsWith(prev) || (prev === 'gear' && lastKey.startsWith('gear'))) ? lastKey : FROM_TAB[prev];
    const el = key ? scene.querySelector(`[data-desk="${key}"]`) : null;
    flyOut(scene, el, key ?? prev, el ? radiusOf(el) : 12);
  }, [tab, park]);

  useEffect(
    () => () => {
      document.documentElement.style.overflow = '';
    },
    [],
  );

  const refit = useRef(false);
  // the desk fits the screen: when it would need scrolling, its big objects get a little shorter
  const fit = useCallback(() => {
    const scene = sceneRef.current;
    const wrap = wrapRef.current;
    if (!scene || !wrap || wrap.hidden || wrap.style.contentVisibility || flying.current || camera.flight || camera.returning || location.hash.replace('#', '') !== 'home') {
      refit.current = true;
      return;
    }
    refit.current = false;
    const items = [...scene.querySelectorAll<HTMLElement>('[data-fit]')];
    items.forEach((el) => (el.style.height = ''));
    const over = document.documentElement.scrollHeight - window.innerHeight;
    if (over <= 2) return;
    // objects side by side share a row: count each row once
    const rows = new Map<number, number>();
    for (const el of items) {
      const r = el.getBoundingClientRect();
      const top = Math.round(r.top);
      rows.set(top, Math.max(rows.get(top) ?? 0, r.height));
    }
    const total = [...rows.values()].reduce((a, b) => a + b, 0);
    if (!total) return;
    const k = Math.max(0.62, (total - over - 2) / total);
    for (const el of items) el.style.height = `${Math.floor(el.getBoundingClientRect().height * k)}px`;
  }, []);
  useLayoutEffect(() => {
    if (tab === 'home') fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    window.addEventListener('resize', on);
    document.fonts?.ready.then(on).catch(() => {});
    return () => {
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
  }, [fit]);

  const cfg = data.timerConfig;
  const lock = data.locks.find((l) => l.id === cfg.lockId) ?? data.locks[0] ?? null;

  const opened = useMemo(() => {
    const s = new Set<string>();
    data.solves.forEach((x) => x.lockId && x.penalty !== 'DNF' && s.add(x.lockId));
    return s;
  }, [data.solves]);
  const best = useMemo(() => (lock ? summarize(data.solves.filter((s) => s.lockId === lock.id)).best : null), [data.solves, lock]);
  const badges = Object.keys(data.badges).length;
  const belt = useMemo(() => beltProgress(data).current, [data]);
  const guidesRead = readGuides();
  const toolProfiles = useMemo(() => {
    const own = data.tools.filter((t) => t.category !== 'tension').map((t) => t.profile);
    return (own.length ? own : (['short-hook', 'half-diamond', 'bogota', 'city-rake', 'deep-hook'] as ToolProfile[])).slice(0, 7);
  }, [data.tools]);

  const theme = data.settings.theme ?? 'light';
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const next = (() => {
    if (!data.locks.length) return { text: 'Pověs na nástěnku svůj první zámek', tab: 'gear' as TabId, extra: { gear: 'locks' as const } };
    if (!data.solves.length) return { text: 'Upni zámek do svěráku a změř první čas', tab: 'timer' as TabId };
    if (guidesRead < 3) return { text: 'Dočti si v sešitě základy', tab: 'library' as TabId };
    // a record only means something on its own lock
    if (lock && best != null && Number.isFinite(best)) return { text: `Překonej ${formatTime(best)} na ${lock.name}`, tab: 'timer' as TabId };
    return { text: 'Změř si čas na zámku ve svěráku', tab: 'timer' as TabId };
  })();

  // what the magnifying glass shows over each object: a glimpse of the page behind it
  const peek = useMemo<Record<string, Peek>>(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    const todayCount = data.solves.filter((x) => x.date >= today).length;
    const nextPeek: Peek = { go: { tab: next.tab, extra: next.extra }, title: 'Kam dál', surface: 'home', color: '#e2a92a', icon: 'flag', lines: [['', next.text]] };
    return {
      timer: { title: 'Stopky', go: { tab: 'timer' },  surface: 'timer', color: SECTION.timer, icon: 'timer', lines: [['Zámek', lock ? `${lock.brand} ${lock.name}` : 'bez zámku'], ['Rekord', best != null && Number.isFinite(best) ? formatTime(best) : '—'], ['Dnes', `${todayCount} ${plural(todayCount, 'pokus', 'pokusy', 'pokusů')}`]] },
      library: { title: 'Návody', go: { tab: 'library' },  surface: 'library', color: SECTION.library, icon: 'book', lines: [['Přečteno', `${guidesRead} z ${GUIDES.length} návodů`], ['', 'Příručka, slovník, rady když něco nejde']] },
      arcade: { title: 'Trénink', go: { tab: 'arcade' },  surface: 'arcade', color: SECTION.arcade, icon: 'gamepad', lines: [['', 'Simulátor, kvíz, výzva na čas'], ['Odznaky', String(badges)]] },
      stats: { title: 'Statistiky', go: { tab: 'stats' },  surface: 'stats', color: SECTION.stats, icon: 'chart', lines: [['Pás', belt ? beltOf(belt).label.toLowerCase() : 'zatím žádný'], ['Pokusů', String(data.solves.length)], ['Odznaky', String(badges)]] },
      'gear-locks': { title: 'Moje zámky', go: { tab: 'gear', extra: { gear: 'locks' } },  surface: 'gear-locks', color: SECTION.gear, icon: 'lock', lines: [['Zámků', String(data.locks.length)], ['Otevřeno', `${opened.size} z ${data.locks.length}`]] },
      'gear-tools': { title: 'Moje nástroje', go: { tab: 'gear', extra: { gear: 'tools' } },  surface: 'gear-tools', color: SECTION.gear, icon: 'pick', lines: [['Nástrojů', String(data.tools.length)], ['', 'Planžety, hrábě a napínáky']] },
      [`${next.tab}-postit`]: nextPeek,
    };
  }, [data.solves, data.locks.length, data.tools.length, lock, best, guidesRead, badges, belt, opened, next.text, next.tab]);

  const g = useDeskGadgets(peek);

  return (
    <CameraCtx.Provider value={fly}>
    <main ref={wrapRef} hidden={startHidden} className={`relative mx-auto px-4 pb-[calc(1rem+var(--safe-bottom))] ${WIDTH.home}`}>
    <div ref={sceneRef} className="origin-top-left pt-1 short:grid short:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)] short:items-start short:gap-4">
      <div>
      {/* header: title + a post-it with the next step */}
      <div className="mb-3 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] font-semibold leading-[1.05] text-slate-50">Dílna</h1>
          <p className="mt-0.5 text-[15px] font-medium text-slate-400">{greeting()} Na co si dnes posvítíme?</p>
        </div>
        <PostIt text={next.text} go={{ tab: next.tab, extra: next.extra }} />
      </div>

      {/* the wall: pegboard with your locks + trophy shelf */}
      <div className="grid grid-cols-[1.55fr_1fr] gap-3 wide:grid-cols-[2fr_1fr] short:grid-cols-1">
        <DeskItem desk="gear-locks" tab="gear" extra={{ gear: 'locks' }} label="Zámky" className="h-[124px] short:h-[104px] roomy:h-[180px]" aria-label={`Moje zámky, ${data.locks.length}`}>
          <WallBoard locks={data.locks.map((l) => ({ id: l.id, formFactor: l.formFactor, mechanism: l.mechanism, belt: l.belt, open: opened.has(l.id) }))} />
        </DeskItem>
        <DeskItem desk="stats" tab="stats" label="Statistiky" className="h-[124px] short:h-[104px] roomy:h-[180px]" aria-label={`Statistiky, ${belt ? `${beltOf(belt).label.toLowerCase()} pás, ` : ''}${badges} odznaků`}>
          <TrophyShelf count={badges} belt={belt} />
        </DeskItem>
      </div>
      </div>

      {/* the desk */}
      <div className="wood relative mt-3.5 rounded-[18px] p-3 wide:p-4 short:mt-0 short:p-3">
        <div className="desk-grid grid gap-3">
          <div data-fit className="relative [grid-area:vise] h-[178px] wide:h-[210px] short:h-[150px] roomy:h-[360px]">
            <Lamp on={dark} onToggle={() => updateSettings({ theme: dark ? 'light' : 'dark' })} />
            <DeskItem
              desk="timer"
              tab="timer"
              label="Stopky"
              className="absolute! inset-y-0 left-[58px] right-[50px] w-auto!"
              aria-label={`Stopky, ${lock ? `${lock.brand} ${lock.name}` : 'bez zámku'}`}
            >
              <Vise lock={lock ? { formFactor: lock.formFactor, mechanism: lock.mechanism, belt: lock.belt } : null} name={lock ? `${lock.brand} ${lock.name}` : null} best={best} />
            </DeskItem>
            {/* radio, phone and a mug stand on the right of the vise */}
            <Side className="right-0">
              {g.radio}
              {g.phone}
              {g.mug}
            </Side>
          </div>
          <DeskItem fit desk="library" tab="library" label="Návody" className="[grid-area:book] h-[150px] wide:h-[210px] short:h-[150px] roomy:h-[360px]" aria-label="Návody">
            <Notebook read={guidesRead} total={GUIDES.length} />
          </DeskItem>
          <div data-fit className="relative [grid-area:acryl] h-[150px] wide:h-[210px] short:h-[150px] roomy:h-[360px]">
            <DeskItem desk="arcade" tab="arcade" label="Trénink" className="absolute! inset-y-0 left-0 right-[46px] h-auto! w-auto!" aria-label="Trénink">
              <AcrylicLock />
            </DeskItem>
            <Side className="right-0 w-[44px]! justify-around!">
              {g.calendar}
              {g.dice}
            </Side>
          </div>
          <div data-fit className="relative [grid-area:mat] h-[104px] wide:h-[112px] short:h-[92px] roomy:h-[180px]">
            <Side className="left-0 justify-center!">{g.hourglass}</Side>
            <DeskItem desk="gear-tools" tab="gear" extra={{ gear: 'tools' }} label="Nástroje" className="absolute! inset-y-0 left-[52px] right-[52px] h-auto! w-auto!" aria-label={`Nástroje, ${data.tools.length}`}>
              <div className="mat absolute inset-0 overflow-hidden rounded-[12px]">
                <span className="absolute inset-x-0 top-0 flex h-2.5 justify-between px-3 opacity-60" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, i) => (
                    <span key={i} className="w-px bg-white" style={{ height: i % 4 === 0 ? 10 : 5 }} />
                  ))}
                </span>
                <KitFan profiles={toolProfiles} className="absolute inset-x-0 bottom-0 top-2 mx-auto h-[calc(100%-8px)] w-full max-w-[360px]" />
              </div>
            </DeskItem>
            <Side className="right-0 justify-center!">{g.loupe}</Side>
          </div>
          {g.sheets}
        </div>
      </div>
      <p className="mt-3 text-center font-hand text-[19px] text-slate-400 short:hidden">
        klepni na cokoli na stole
        <span className="hidden [@media(hover:hover)_and_(pointer:fine)]:inline"> · klávesy 1–5, Esc zpět</span>
      </p>
    </div>
    </main>
    </CameraCtx.Provider>
  );
}

function readGuides(): number {
  try {
    const done: string[] = JSON.parse(localStorage.getItem('locked.read') || '[]');
    return done.filter((r) => r.startsWith('g:')).length;
  } catch {
    return 0;
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Ještě vzhůru?';
  if (h < 10) return 'Dobré ráno!';
  if (h < 18) return 'Ahoj!';
  if (h < 22) return 'Dobrý večer!';
  return 'Noční směna?';
}

/* ─────────────── building blocks ─────────────── */

function DeskItem({
  fit,
  desk,
  tab,
  extra,
  label,
  className = '',
  children,
  'aria-label': ariaLabel,
}: {
  fit?: boolean;
  desk: string;
  tab: TabId;
  extra?: Omit<NavIntent, 'tab' | 'stamp'>;
  label: string;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const fly = useContext(CameraCtx);
  return (
    <button
      ref={ref}
      type="button"
      data-desk={desk}
      data-fit={fit ? '' : undefined}
      aria-label={ariaLabel ?? label}
      className={`desk-item group relative block w-full rounded-[14px] text-left outline-none focus-visible:ring-4 focus-visible:ring-[var(--tint-soft)] ${className}`}
      onClick={() => fly(ref.current!, desk, { tab, extra })}
    >
      {children}
    </button>
  );
}

function PostIt({ text, go }: { text: string; go: Go }) {
  const ref = useRef<HTMLButtonElement>(null);
  const fly = useContext(CameraCtx);
  return (
    <button
      ref={ref}
      type="button"
      data-desk={`${go.tab}-postit`}
      className="desk-item postit mt-1 w-[136px] shrink-0 rotate-[3deg] rounded-[4px] px-3 pb-2.5 pt-4 text-left wide:w-[200px] [@media(hover:hover)]:hover:rotate-0"
      onClick={() => fly(ref.current!, `${go.tab}-postit`, go)}
    >
      <span className="tape -top-2.5 left-1/2 -translate-x-1/2 rotate-[-4deg]" style={{ width: 52, height: 16 }} />
      <span className="block font-hand text-[13px] font-semibold uppercase tracking-wide opacity-60">Kam dál</span>
      <span className="block font-hand text-[19px] leading-[1.05]">{text} →</span>
    </button>
  );
}

/* Pegboard on the wall with your locks hanging on hooks. */
function WallBoard({ locks }: { locks: { id: string; formFactor: Parameters<typeof LockArt>[0]['formFactor']; mechanism: Parameters<typeof LockArt>[0]['mechanism']; belt: Parameters<typeof LockArt>[0]['belt']; open: boolean }[] }) {
  const shown = locks.slice(-6);
  return (
    <div className="pegboard absolute inset-0 flex items-start justify-center gap-1.5 overflow-hidden rounded-[14px] border border-[var(--peg-edge)] px-2 pt-2 shadow-[0_1px_0_var(--peg-edge)]">
      {shown.length === 0 &&
        [0, 1, 2].map((i) => (
          <span key={i} className="mt-3 flex h-[66px] w-12 items-center justify-center rounded-xl border border-dashed border-[var(--peg-edge)] text-[var(--peg-edge)]">
            <Icon name="plus" size={18} strokeWidth={3} />
          </span>
        ))}
      {shown.map((l, i) => (
        <span
          key={l.id}
          className={`hang ${i % 2 ? 'hang-l' : ''} relative flex w-[46px] shrink-0 flex-col items-center wide:w-[56px] roomy:w-[84px] ${i >= 4 ? 'hidden wide:flex' : ''}`}
          style={{ animationDelay: `${0.2 + i * 0.12}s` }}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#7d8594] shadow-[inset_0_-1px_0_rgba(0,0,0,0.25)]" />
          <span className="h-2 w-[3px] bg-[#9aa1ad]" />
          <LockArt formFactor={l.formFactor} mechanism={l.mechanism} belt={l.belt} open={l.open} className="-mt-0.5 h-[64px] roomy:h-[110px] w-full" />
        </span>
      ))}
    </div>
  );
}

const CUPS = ['#e2a92a', '#c9d1dd', '#c98a5a', '#e2a92a'];

function TrophyShelf({ count, belt }: { count: number; belt: Belt | null }) {
  const cups = Math.min(count, belt ? 2 : 3);
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-x-1 top-[18px] flex items-end justify-center gap-1">
        {/* your belt, folded on the shelf */}
        {belt && (
          <span className="mb-0.5 mr-0.5" title={`${beltOf(belt).label} pás`}>
            <BeltKnot belt={belt} size={46} />
          </span>
        )}
        {cups === 0 &&
          [0, 1].map((i) => (
            <span key={i} className="h-[58px] w-9 rounded-t-[10px] border border-dashed border-slate-600" />
          ))}
        {Array.from({ length: cups }, (_, i) => (
          <Trophy key={i} color={CUPS[i]} big={i === 0} />
        ))}
        {count > cups && <span className="stamp mb-1 ml-0.5 text-[15px] text-slate-400">+{count - cups}</span>}
      </div>
      <div className="plank absolute inset-x-0 top-[82px] h-3 rounded-[4px]" />
      <span className="absolute left-[18%] top-[94px] h-3 w-1.5 bg-[var(--wood-edge)]" />
      <span className="absolute right-[18%] top-[94px] h-3 w-1.5 bg-[var(--wood-edge)]" />
    </div>
  );
}

function Trophy({ color, big }: { color: string; big?: boolean }) {
  const shade = `color-mix(in srgb, ${color} 68%, #17181c)`;
  return (
    <svg viewBox="0 0 40 60" className={big ? 'h-[64px] w-[43px]' : 'h-[50px] w-[33px]'} aria-hidden="true">
      <path d="M8 10c-7 0-7 14 4 15M32 10c7 0 7 14-4 15" fill="none" stroke={shade} strokeWidth="3" />
      <path d="M8 6h24v8c0 9-5 15-12 15S8 23 8 14z" fill={color} stroke={shade} strokeWidth="2" />
      <path d="M13 9v6c0 5 2 8 4 9" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="17" y="29" width="6" height="9" fill={shade} />
      <rect x="10" y="38" width="20" height="8" rx="2" fill={color} stroke={shade} strokeWidth="2" />
      <rect x="7" y="46" width="26" height="8" rx="2.5" fill="#4e4769" />
    </svg>
  );
}

/* Bench vise clamping the lock you train on, with a stopwatch showing its record. */
function Vise({ lock, name, best }: { lock: { formFactor: Parameters<typeof LockArt>[0]['formFactor']; mechanism: Parameters<typeof LockArt>[0]['mechanism']; belt: Parameters<typeof LockArt>[0]['belt'] } | null; name: string | null; best: number | null }) {
  const body = SECTION.timer;
  const shade = 'color-mix(in srgb, #3a62c9 62%, #17181c)';
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-x-0 bottom-0 top-1 mx-auto aspect-[200/150] max-h-full max-w-full">
        <svg viewBox="0 0 200 150" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <ellipse cx="100" cy="146" rx="84" ry="5" fill="#000" opacity="0.18" />
          <rect x="30" y="126" width="140" height="16" rx="6" fill="#5b6372" />
          <circle cx="42" cy="134" r="3.5" fill="#2f3542" />
          <circle cx="158" cy="134" r="3.5" fill="#2f3542" />
          <rect x="62" y="100" width="76" height="30" rx="7" fill={shade} />
        </svg>
        <div className="absolute left-[31%] top-[2%] h-[64%] w-[38%]">
          {lock ? (
            <LockArt {...lock} className="h-full w-full" />
          ) : (
            <LockArt formFactor="padlock" mechanism="pin-tumbler" belt="white" className="h-full w-full opacity-60" />
          )}
        </div>
        <svg viewBox="0 0 200 150" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* jaws */}
          <rect x="18" y="82" width="56" height="30" rx="6" fill={body} stroke={shade} strokeWidth="2.5" />
          <rect x="126" y="82" width="56" height="30" rx="6" fill={body} stroke={shade} strokeWidth="2.5" />
          <rect x="66" y="78" width="10" height="26" rx="2" fill="#c9d1dd" stroke="#7d8594" strokeWidth="1.5" />
          <rect x="124" y="78" width="10" height="26" rx="2" fill="#c9d1dd" stroke="#7d8594" strokeWidth="1.5" />
          <path d="M68 84h6M68 90h6M68 96h6M126 84h6M126 90h6M126 96h6" stroke="#7d8594" strokeWidth="1.2" />
          <rect x="24" y="86" width="40" height="5" rx="2.5" fill="#fff" opacity="0.3" />
          <rect x="136" y="86" width="40" height="5" rx="2.5" fill="#fff" opacity="0.3" />
          {/* screw + T handle */}
          <rect x="182" y="93" width="14" height="7" rx="2" fill="#9aa1ad" />
          <rect x="192" y="66" width="6" height="58" rx="3" fill="#b9c0cc" stroke="#7d8594" strokeWidth="1.5" />
          <circle cx="195" cy="64" r="5" fill="#7d8594" />
          <circle cx="195" cy="126" r="5" fill="#7d8594" />
        </svg>
      </div>
      {/* stopwatch with the record */}
      <div className="absolute right-0.5 top-0.5 z-10 flex flex-col items-center">
        <span className="h-2 w-3 rounded-t-[3px] bg-[#7d8594]" />
        <span className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full roomy:h-[78px] roomy:w-[78px] border-2 border-[#7d8594] bg-card shadow-[0_1px_0_rgba(23,24,28,0.25)]">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">rekord</span>
          <span className="stamp text-[13px] leading-none text-slate-50">{best != null && Number.isFinite(best) ? formatTime(best) : '—'}</span>
        </span>
      </div>
      {name && (
        <span className="absolute left-0 top-0.5 z-20 max-w-[58%] truncate rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold text-white">{name}</span>
      )}
    </div>
  );
}

/* Desk lamp: switching it on turns the app into night mode. */
function Lamp({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      data-peek={`Lampa|${on ? 'Svítí: tmavý vzhled. Pusť a zhasneš.' : 'Zhasnutá: světlý vzhled. Pusť a rozsvítíš.'}`}
      className="desk-item absolute bottom-0 left-0 top-0 z-10 w-[56px] outline-none focus-visible:ring-4 focus-visible:ring-[var(--tint-soft)]"
      aria-label={on ? 'Zhasnout lampu (světlý režim)' : 'Rozsvítit lampu (tmavý režim)'}
      aria-pressed={on}
    >
      <svg viewBox="0 0 56 170" className="h-full w-full overflow-visible" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        {on && <path d="M40 30L120 150H-4z" fill="#ffd36e" opacity="0.18" />}
        <ellipse cx="22" cy="162" rx="18" ry="6" fill="#2f3542" />
        <path d="M22 158L10 92L40 34" fill="none" stroke="#5b6372" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="10" cy="92" r="5" fill="#7d8594" />
        <g transform="rotate(28 40 34)">
          <path d="M28 22h24l8 22H20z" fill={on ? '#e2a92a' : '#9a3b36'} stroke="#17181c" strokeOpacity="0.25" strokeWidth="2" />
          <ellipse cx="40" cy="44" rx="16" ry="4" fill={on ? '#fff6c8' : '#4e4769'} />
        </g>
        {on && <circle cx="34" cy="52" r="10" fill="#fff3b0" opacity="0.7" />}
      </svg>
    </button>
  );
}

/* Graph-paper notebook with tape and a handwritten title. */
function Notebook({ read, total }: { read: number; total: number }) {
  return (
    <div className="absolute inset-1.5 -rotate-[3deg]">
      <div className="paper absolute inset-0 overflow-hidden rounded-[7px] shadow-[0_1px_0_rgba(23,24,28,0.22)]">
        {/* spiral */}
        <span className="absolute inset-x-3 top-1.5 flex justify-between" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#4e4769]" />
          ))}
        </span>
        <div className="absolute left-[34px] right-2 top-6">
          <span className="block font-hand text-[30px] font-semibold leading-none text-[#17181c]">Návody</span>
          <span className="mt-1 block font-hand text-[18px] leading-none text-[#c0392b]">přečteno {read}/{total}</span>
          <svg viewBox="0 0 90 20" className="mt-1.5 h-4 w-[70px]" aria-hidden="true">
            <path d="M2 12h60l8-8 4 3-5 5h18" fill="none" stroke="#3a62c9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <span className="tape -right-3 top-3 rotate-[38deg]" />
    </div>
  );
}

/* Clear practice lock: you can see the pins inside. They bob gently. */
function AcrylicLock() {
  const keys = [18, 26, 14, 22, 30];
  return (
    <div className="absolute inset-0 flex items-start justify-center pt-1.5">
      <svg viewBox="0 0 120 112" className="h-[calc(100%-30px)] max-w-full overflow-visible" aria-hidden="true">
        <ellipse cx="60" cy="108" rx="48" ry="4" fill="#000" opacity="0.18" />
        <rect x="14" y="98" width="92" height="9" rx="3" fill="#4e4769" />
        <rect x="10" y="6" width="100" height="62" rx="12" fill="rgba(170,215,255,0.35)" stroke="rgba(110,160,220,0.95)" strokeWidth="2.5" />
        <rect x="10" y="62" width="100" height="36" rx="14" fill="rgba(170,215,255,0.45)" stroke="rgba(110,160,220,0.95)" strokeWidth="2.5" />
        <path d="M48 78h24v6H56v8h-8z" fill="rgba(60,90,140,0.5)" />
        {keys.map((k, i) => {
          const x = 20 + i * 18;
          return (
            <g key={i} className="pin-pop" style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
              <path d={`M${x + 5} 10l-4 3 8 3-8 3 8 3-4 3`} fill="none" stroke="#7d8594" strokeWidth="1.4" />
              <rect x={x} y={26} width={10} height={22} rx={2.5} fill="#b9c0cc" stroke="#7d8594" strokeWidth="1" />
              <path d={`M${x} 49h10v${k}l-5 4-5-4z`} fill="#f2b437" stroke="#b07a12" strokeWidth="1" />
            </g>
          );
        })}
        <line x1="12" x2="108" y1="64" y2="64" stroke="#c0392b" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.8" />
        <path d="M22 12l22 40" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* a narrow column of small things standing beside a desk object */
function Side({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`absolute inset-y-0 z-10 flex w-[48px] flex-col justify-between gap-1 py-1 ${className}`}>{children}</div>;
}
