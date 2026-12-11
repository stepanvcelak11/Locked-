import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { attachSection, camera, reducedMotion } from './lib/camera';
import type { TabId } from './types';
import { AppStoreProvider, useStore } from './store/AppStore';
import { PEEK } from './lib/peek';
import { EthicsGate, SystemBanners, TapSounds, Toasts, TopBar, WIDTH } from './components/Shell';
import { WorkbenchPage } from './features/home/WorkbenchPage';

const loadTimer = () => import('./features/timer/TimerPage');
const loadArcade = () => import('./features/sim/ArcadePage');
const loadLibrary = () => import('./features/encyclopedia/EncyclopediaPage');
const loadGear = () => import('./features/gear/GearPage');
const loadStats = () => import('./features/stats/StatsPage');
const TimerPage = lazy(() => loadTimer().then((m) => ({ default: m.TimerPage })));
// the desk loads first; every section is fetched quietly right after, so opening one never waits
if (typeof window !== 'undefined') {
  const warm = () => [loadTimer, loadLibrary, loadArcade, loadGear, loadStats].forEach((f) => f().catch(() => {}));
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  window.addEventListener('load', () => (ric ? ric(warm, { timeout: 2500 }) : window.setTimeout(warm, 1200)), { once: true });
}
const ArcadePage = lazy(() => loadArcade().then((m) => ({ default: m.ArcadePage })));
const EncyclopediaPage = lazy(() => loadLibrary().then((m) => ({ default: m.EncyclopediaPage })));
const GearPage = lazy(() => loadGear().then((m) => ({ default: m.GearPage })));
const StatsPage = lazy(() => loadStats().then((m) => ({ default: m.StatsPage })));

/** Lazy-page loader: four pins bouncing to the shear line. */
function Loading() {
  return (
    <div className="flex h-64 items-end justify-center gap-2 pb-24" role="status" aria-label="Načítám">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="loading-pin h-9 w-3.5 rounded-[5px] bg-brass-500 shadow-[0_1px_0_var(--tint-shade)]"
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </div>
  );
}

/** Applies the chosen appearance to <html data-theme> and the browser chrome colour. */
function ThemeSync() {
  const { data } = useStore();
  const theme = data.settings.theme ?? 'light';
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#120f1f' : '#f4f1fb');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  return null;
}

function Screens() {
  const { tab } = useStore();
  // the section on screen: while the camera pulls back to the desk, the one you left
  const [shown, setShown] = useState<TabId>(tab);
  const [prevTab, setPrevTab] = useState<TabId>(tab);
  if (prevTab !== tab) {
    setPrevTab(tab);
    if (tab !== 'home' || reducedMotion()) setShown(tab);
  }
  const sec = tab !== 'home' ? tab : shown;
  useEffect(() => {
    camera.onReturnDone = () => startTransition(() => setShown('home'));
    return () => {
      camera.onReturnDone = null;
    };
  }, []);
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.section = tab;
    // the background material follows once a flight has landed (camera sets it then)
    if (!('fly' in html.dataset)) html.dataset.bg = tab;
  }, [tab]);
  // a section built while the camera flies in joins the flight
  useLayoutEffect(() => {
    if (sec !== 'home' && tab === sec) attachSection(sec);
  }, [sec, tab]);
  const layerRef = useCallback((el: HTMLDivElement | null) => {
    camera.layer = el;
  }, []);
  // timer, gear and library have their own desk material as the page background
  const wash = tab === 'home' || tab === 'arcade' || tab === 'stats';
  return (
    <>
    {wash && (
      /* a faint wash of the section colour behind the large title */
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-64" style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--tint) 7%, transparent), transparent)' }} />
    )}
    {/* the desk is never unmounted: flying into an object and back costs no rebuild */}
    <WorkbenchPage tab={tab} />
    {sec !== 'home' && (
      <div ref={layerRef}>
        <main className={`relative mx-auto px-4 pb-[calc(1rem+var(--safe-bottom))] pt-0 ${WIDTH[sec]}`}>
          {/* arriving without a flight (keyboard, deep link): a short CSS fade-in */}
          <div key={sec} className="section-in">
            <Suspense fallback={<Loading />}>
              {sec === 'timer' && <TimerPage />}
              {sec === 'arcade' && <ArcadePage />}
              {sec === 'library' && <EncyclopediaPage />}
              {sec === 'gear' && <GearPage />}
              {sec === 'stats' && <StatsPage />}
            </Suspense>
          </div>
        </main>
      </div>
    )}
    </>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <ThemeSync />
      <TopBar />
      <Screens />
      {!PEEK && (
        <>
          <TapSounds />
          <Toasts />
          <SystemBanners />
          <EthicsGate />
        </>
      )}
    </AppStoreProvider>
  );
}
