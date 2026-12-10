import { motion } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import { AppStoreProvider, useStore } from './store/AppStore';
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
  // (Statistiky carry the big chart library, so they load on demand)
  const warm = () => [loadTimer, loadLibrary, loadArcade, loadGear].forEach((f) => f().catch(() => {}));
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
        <motion.span
          key={i}
          className="h-9 w-3.5 rounded-[5px] bg-brass-500 shadow-[0_3px_0_var(--tint-shade)]"
          animate={{ y: [0, -14, 0] }}
          transition={{ repeat: Infinity, duration: 0.7, delay: i * 0.12, ease: 'easeInOut' }}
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
  useEffect(() => {
    document.documentElement.dataset.section = tab;
  }, [tab]);
  return (
    <>
    {/* soft wash of the section colour behind the large title */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-80 overflow-hidden">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--tint) 20%, transparent), transparent)' }} />
      <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full" style={{ background: 'color-mix(in srgb, var(--tint) 22%, transparent)' }} />
      <div className="absolute -right-4 top-24 h-16 w-16 rounded-full" style={{ background: 'color-mix(in srgb, var(--tint) 14%, transparent)' }} />
    </div>
    <main className={`relative mx-auto px-4 pb-[calc(1rem+var(--safe-bottom))] pt-0 ${WIDTH[tab]}`}>
      <motion.div
        key={tab}
        // a section arrives as the close-up of the desk object the camera flew into
        initial={tab === 'home' ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={tab === 'home' ? { duration: 0.12 } : { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ transformOrigin: '50% 30%' }}
      >
          <Suspense fallback={<Loading />}>
            {tab === 'home' && <WorkbenchPage />}
            {tab === 'timer' && <TimerPage />}
            {tab === 'arcade' && <ArcadePage />}
            {tab === 'library' && <EncyclopediaPage />}
            {tab === 'gear' && <GearPage />}
            {tab === 'stats' && <StatsPage />}
          </Suspense>
      </motion.div>
    </main>
    </>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <ThemeSync />
      <TopBar />
      <Screens />
      <TapSounds />
      <Toasts />
      <SystemBanners />
      <EthicsGate />
    </AppStoreProvider>
  );
}
