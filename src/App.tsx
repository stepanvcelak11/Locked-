import { motion } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import { AppStoreProvider, useStore } from './store/AppStore';
import { EthicsGate, SystemBanners, TapSounds, Toasts, TopBar, WIDTH, ZoomOverlay } from './components/Shell';
import { WorkbenchPage } from './features/home/WorkbenchPage';
import { TimerPage } from './features/timer/TimerPage';

const ArcadePage = lazy(() => import('./features/sim/ArcadePage').then((m) => ({ default: m.ArcadePage })));
const EncyclopediaPage = lazy(() => import('./features/encyclopedia/EncyclopediaPage').then((m) => ({ default: m.EncyclopediaPage })));
const GearPage = lazy(() => import('./features/gear/GearPage').then((m) => ({ default: m.GearPage })));
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));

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
      <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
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
      <ZoomOverlay />
      <Toasts />
      <SystemBanners />
      <EthicsGate />
    </AppStoreProvider>
  );
}
