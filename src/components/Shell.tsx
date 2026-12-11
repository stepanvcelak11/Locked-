import { AnimatePresence, motion } from 'framer-motion';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const SearchSheet = lazy(() => import('./SearchSheet'));
import { useStore } from '../store/AppStore';
import { Icon, isIconName } from './Icon';
import type { TabId } from '../types';
import { Button, GroupLabel, IconTile, ListGroup, ListRow, Segmented, Sheet, Switch } from './ui';
import { IOS } from '../lib/colors';
import { layerCount } from '../lib/backstack';
import { exportFile, importFile, solvesToCsv } from '../lib/storage';
import { backupDue, isPersisted, lastBackup, markBackup } from '../lib/backup';
import { relativeDay } from '../lib/format';
import { GoalSheet } from './GoalSheet';
import { sound } from '../lib/audio';
import { ETHICS } from '../data/library';

/** Every tap clicks like a pin setting at the shear line (when sounds are on). */
export function TapSounds() {
  const { data } = useStore();
  const on = data.settings.sound && data.settings.tapSounds !== false;
  useEffect(() => {
    if (!on) return;
    const down = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (!el?.closest?.('button, a, [role="button"], [role="switch"], [role="tab"], select, input[type="checkbox"]')) return;
      if (el.closest('[data-no-tap-sound]')) return;
      sound.unlock();
      sound.pinSet(0.3);
    };
    document.addEventListener('pointerdown', down, { capture: true, passive: true });
    return () => document.removeEventListener('pointerdown', down, { capture: true });
  }, [on]);
  return null;
}

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="96 64 320 384" aria-hidden="true">
      <defs>
        <linearGradient id="lm-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#f0962c" />
        </linearGradient>
      </defs>
      <path d="M180 236V172a76 76 0 0 1 152 0v64" fill="none" stroke="#a1a1a6" strokeWidth="34" />
      <rect x="118" y="226" width="276" height="202" rx="40" fill="url(#lm-g)" />
      <g fill="#1b1528">
        {[
          [158, 256, 384],
          [214, 270, 364],
          [270, 250, 396],
          [326, 264, 372],
        ].map(([x, top, tip]) => (
          <g key={x}>
            <rect x={x} y={top} width={34} height={313 - top} rx={6} />
            <path d={`M${x + 6} 323h22a6 6 0 0 1 6 6V${tip - 13}L${x + 17} ${tip}L${x} ${tip - 13}V329a6 6 0 0 1 6-6z`} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Page width per section: reading pages stay narrow, the desk and the timer use the screen. */
export const WIDTH: Record<TabId, string> = {
  home: 'max-w-2xl wide:max-w-5xl',
  timer: 'max-w-2xl wide:max-w-5xl',
  gear: 'max-w-2xl wide:max-w-4xl',
  arcade: 'max-w-2xl wide:max-w-4xl',
  stats: 'max-w-2xl wide:max-w-3xl',
  library: 'max-w-2xl wide:max-w-3xl',
};

const TITLES: Record<TabId, string> = { home: 'Dílna', timer: 'Stopky', arcade: 'Trénink', library: 'Návody', gear: 'Výbava', stats: 'Statistiky' };

/** Top bar: transparent over the large title, solid with a compact title once scrolled. */
export function TopBar() {
  const { tab, navigate, data } = useStore();
  const [open, setOpen] = useState(false);
  const [search, setSearchState] = useState(false);
  const [searched, setSearched] = useState(false);
  const setSearch = (v: boolean) => {
    if (v) setSearched(true);
    setSearchState(v);
  };
  const closeSearch = useCallback(() => setSearchState(false), []);
  const [backupTick, setBackupTick] = useState(0);
  useEffect(() => {
    const on = () => setBackupTick((n) => n + 1);
    window.addEventListener('locked:backup', on);
    return () => window.removeEventListener('locked:backup', on);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const due = useMemo(() => backupDue(data), [data, backupTick]);
  // Keyboard: Esc goes back (closes a sub-page, then returns to Dílna); 1–5 open sections from the desk
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch(true);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return; // sheets handle their own keys
      if (e.key === '/') {
        e.preventDefault();
        setSearch(true);
        return;
      }
      if (e.key === 'Escape') {
        if (layerCount() > 0) history.back();
        else if (tab !== 'home') navigate('home');
        return;
      }
      if (tab === 'home') {
        const go = (['timer', 'library', 'arcade', 'stats', 'gear'] as TabId[])[Number(e.key) - 1];
        if (go) navigate(go);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, navigate]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <>
      <header
        data-topbar
        className={`sticky top-0 z-30 pt-[var(--safe-top)] transition-colors duration-200 ${scrolled ? 'border-b border-edge bg-ink-950' : 'border-b border-transparent'}`}
      >
        <div className={`relative mx-auto flex h-12 items-center justify-between px-3 ${WIDTH[tab]}`}>
          {tab !== 'home' ? (
            <button
              type="button"
              onClick={() => navigate('home')}
              className="press mt-1 flex h-10 items-center gap-1 rounded-[10px] border border-edge bg-card pl-1.5 pr-3 font-display text-[16px] font-medium text-slate-200 shadow-[0_1px_0_var(--color-edge)]"
              aria-label="Zpět do Dílny"
            >
              <Icon name="chevronLeft" size={20} strokeWidth={3} className="text-brass-500" />
              Dílna
            </button>
          ) : (
            <span />
          )}
          <motion.span
            className="pointer-events-none absolute inset-x-28 truncate text-center font-display text-[19px] font-medium text-slate-50"
            animate={{ opacity: scrolled || tab === 'timer' ? 1 : 0, y: scrolled || tab === 'timer' ? 0 : 4 }}
            transition={{ duration: 0.15 }}
          >
            {TITLES[tab]}
          </motion.span>
          <div className="mt-1 flex items-center gap-2">
            <button onClick={() => setSearch(true)} className="press flex h-10 w-10 items-center justify-center rounded-[10px] border border-edge bg-card text-slate-400 shadow-[0_1px_0_var(--color-edge)]" aria-label="Hledat (Ctrl+K)" title="Hledat (/)">
              <Icon name="search" size={20} strokeWidth={2.4} />
            </button>
            <button onClick={() => setOpen(true)} className="press relative flex h-10 w-10 items-center justify-center rounded-[10px] border border-edge bg-card text-slate-400 shadow-[0_1px_0_var(--color-edge)]" aria-label={due ? 'Nastavení – je čas na zálohu' : 'Nastavení'}>
              <Icon name="settings" size={21} strokeWidth={2.4} />
              {due && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#e2a92a] ring-2 ring-card" />}
            </button>
          </div>
        </div>
      </header>
      <SettingsSheet open={open} onClose={() => setOpen(false)} />
      {searched && (
        <Suspense fallback={null}>
          <SearchSheet open={search} onClose={closeSearch} />
        </Suspense>
      )}
    </>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings, replaceData, resetData, toast } = useStore();
  const s = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState<null | 'empty' | 'samples'>(null);
  const [showEthics, setShowEthics] = useState(false);
  const [last, setLast] = useState(lastBackup);
  const [goalOpen, setGoalOpen] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    if (open) void isPersisted().then(setPersisted);
  }, [open]);

  const downloadCsv = () => {
    const blob = new Blob([solvesToCsv(data)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `locked-casy-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Nastavení">
      <GroupLabel>Vzhled</GroupLabel>
      <ListGroup className="p-3">
        <Segmented
          value={s.theme}
          onChange={(v) => updateSettings({ theme: v })}
          options={[
            { id: 'light', label: 'Světlý' },
            { id: 'dark', label: 'Tmavý' },
            { id: 'system', label: 'Podle systému' },
          ]}
        />
      </ListGroup>

      <GroupLabel>Zvuk a odezva</GroupLabel>
      <ListGroup>
        <ListRow icon="volume" color={IOS.pink} title="Zvukové efekty" sub="Klikání stavítek, stopky">
          <Switch checked={s.sound} onChange={(v) => updateSettings({ sound: v })} label="Zvukové efekty" />
        </ListRow>
        {s.sound && (
          <div className="relative flex items-center gap-3 px-4 py-3">
            <Icon name="mute" size={16} className="text-slate-500" />
            <input type="range" aria-label="Hlasitost" className="slider flex-1" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => updateSettings({ volume: +e.target.value })} />
            <Icon name="volume" size={18} className="text-slate-500" />
            <button className="text-[15px] font-semibold text-brass-500" onClick={() => sound.pinSet()}>
              Test
            </button>
            <span className="absolute bottom-0 left-4 right-0 h-px bg-sep" />
          </div>
        )}
        {s.sound && (
          <ListRow icon="pin" color={IOS.indigo} title="Cvakání při klepnutí" sub="Každé tlačítko cvakne jako stavítko">
            <Switch checked={s.tapSounds !== false} onChange={(v) => updateSettings({ tapSounds: v })} label="Cvakání při klepnutí" />
          </ListRow>
        )}
        <ListRow icon="zap" color={IOS.orange} title="Vibrace" sub="Hmatová odezva" last>
          <Switch checked={s.haptics} onChange={(v) => updateSettings({ haptics: v })} label="Vibrace" />
        </ListRow>
      </ListGroup>

      <GroupLabel>Cíl</GroupLabel>
      <ListGroup>
        <ListRow
          icon="target"
          color={IOS.orange}
          title="Týdenní cíl"
          sub={`${s.weekGoalMin ?? 30} min a ${s.weekGoalDays ?? 3} ${(s.weekGoalDays ?? 3) < 5 ? 'dny' : 'dní'} tréninku týdně`}
          onClick={() => setGoalOpen(true)}
          last
        />
      </ListGroup>
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />

      <GroupLabel>Stopky</GroupLabel>
      <ListGroup>
        <div className="relative px-4 py-3">
          <div className="mb-2 flex justify-between text-[16px] font-semibold text-slate-50">
            <span>Podržení pro start</span>
            <span className="font-mono text-slate-400">{(s.holdToStartMs / 1000).toFixed(2)} s</span>
          </div>
          <input type="range" aria-label="Doba podržení" className="slider w-full" min={0} max={1500} step={50} value={s.holdToStartMs} onChange={(e) => updateSettings({ holdToStartMs: +e.target.value })} />
          <span className="absolute bottom-0 left-4 right-0 h-px bg-sep" />
        </div>
        <ListRow title="Vyžadovat 2 prsty" sub="Start až po položení dvou prstů">
          <Switch checked={s.requireTwoFingers} onChange={(v) => updateSettings({ requireTwoFingers: v })} label="Vyžadovat 2 prsty" />
        </ListRow>
        <div className="relative px-4 py-3">
          <div className="mb-2 text-[16px] font-semibold text-slate-50">Prohlídka zámku před startem</div>
          <Segmented
            value={String(s.inspectionSec)}
            onChange={(v) => updateSettings({ inspectionSec: +v })}
            options={[
              { id: '0', label: 'Vyp' },
              { id: '5', label: '5 s' },
              { id: '10', label: '10 s' },
              { id: '15', label: '15 s' },
            ]}
          />
          <span className="absolute bottom-0 left-4 right-0 h-px bg-sep" />
        </div>
        <ListRow title="Skrýt čas během měření" sub="Menší stres, lepší soustředění" last>
          <Switch checked={s.hideTimeWhileRunning} onChange={(v) => updateSettings({ hideTimeWhileRunning: v })} label="Skrýt čas" />
        </ListRow>
      </ListGroup>

      <GroupLabel>Simulátor</GroupLabel>
      <ListGroup>
        <div className="relative px-4 py-3">
          <div className="mb-2 text-[16px] font-semibold text-slate-50">Obtížnost fyziky</div>
          <Segmented
            value={s.simDifficulty}
            onChange={(v) => updateSettings({ simDifficulty: v })}
            options={[
              { id: 'easy', label: 'Lehká' },
              { id: 'normal', label: 'Normální' },
              { id: 'hard', label: 'Těžká' },
            ]}
          />
          <span className="absolute bottom-0 left-4 right-0 h-px bg-sep" />
        </div>
        <ListRow title="Zvýraznit binding pin" sub="V průhledném režimu" last>
          <Switch checked={s.showBindingHint} onChange={(v) => updateSettings({ showBindingHint: v })} label="Zvýraznit binding pin" />
        </ListRow>
      </ListGroup>

      <GroupLabel>Data a záloha</GroupLabel>
      <ListGroup>
        <ListRow
          icon="download"
          color={IOS.blue}
          title="Exportovat zálohu"
          sub={last ? `Naposledy ${relativeDay(last).toLowerCase()} · .json soubor` : 'Zatím nikdy · .json soubor'}
          onClick={() => {
            exportFile(data);
            markBackup();
            setLast(Date.now());
          }}
        />
        <ListRow icon="upload" color={IOS.green} title="Nahrát zálohu" onClick={() => fileRef.current?.click()} />
        <ListRow icon="list" color={IOS.gray} title="Exportovat časy do CSV" onClick={downloadCsv} last />
      </ListGroup>
      {backupDue(data) && (
        <p className="mt-2 rounded-lg border border-[#e2a92a]/40 bg-[#e2a92a]/10 px-3 py-2 text-[13px] font-medium text-slate-200">
          Máš tu {data.solves.length} pokusů a {data.locks.length} zámků jen v tomhle prohlížeči. Ulož si zálohu – při vymazání dat prohlížeče by zmizely.
        </p>
      )}
      <p className="mt-1.5 px-4 text-[13px] font-medium text-slate-400">
        Vše je uloženo jen v tomto zařízení a funguje offline.
        {persisted === true && ' Prohlížeč má data uložená natrvalo.'}
        {persisted === false && ' Prohlížeč je může při nedostatku místa smazat – záloha se vyplatí.'}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const d = await importFile(f);
            replaceData({ ...d, ethicsAccepted: true });
            toast({ icon: 'check', title: 'Záloha nahrána', body: `${d.locks.length} zámků, ${d.tools.length} nástrojů, ${d.solves.length} časů`, tone: 'ok' });
          } catch (err) {
            toast({ icon: 'info', title: 'Import selhal', body: (err as Error).message, tone: 'bad' });
          }
        }}
      />

      <ListGroup className="mt-6">
        <ListRow title={<span className="text-brass-500">Vyzkoušet ukázková data</span>} onClick={() => setConfirmReset('samples')} chevron={false} />
        <ListRow title={<span className="text-red-300">Smazat všechna data</span>} onClick={() => setConfirmReset('empty')} chevron={false} last />
      </ListGroup>
      {confirmReset && (
        <div className="mt-3 rounded-xl bg-bad/10 p-3 text-[15px]">
          <p className="mb-2 text-slate-100">
            {confirmReset === 'empty' ? 'Opravdu smazat všechna data? ' : 'Nahradit tvoje data vymyšlenou ukázkovou historií (časy, hry)? '}
            Tuto akci nelze vrátit – doporučujeme nejdřív export.
          </p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                resetData(confirmReset === 'samples');
                setConfirmReset(null);
                toast({ icon: 'refresh', title: 'Data obnovena' });
              }}
            >
              Ano, potvrdit
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmReset(null)}>
              Zrušit
            </Button>
          </div>
        </div>
      )}

      <GroupLabel>O aplikaci</GroupLabel>
      <ListGroup>
        <ListRow icon="shield" color={IOS.indigo} title="Zlatá pravidla locksportu" onClick={() => setShowEthics((v) => !v)} chevron={false} last />
      </ListGroup>
      {showEthics && (
        <ul className="mt-2 space-y-2 text-[15px] text-slate-300">
          {ETHICS.filter((e) => e.golden).map((e) => (
            <li key={e.title} className="card p-3">
              <b className="text-slate-50">{e.title}.</b> {e.text}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 pb-2 text-center text-[13px] font-medium text-slate-500">Locked 2.0 · funguje offline</p>
    </Sheet>
  );
}

export function EthicsGate() {
  const { data, acceptEthics } = useStore();
  const [checked, setChecked] = useState(false);
  const golden = ETHICS.filter((e) => e.golden);
  return (
    <AnimatePresence>
      {!data.ethicsAccepted && (
        <motion.div
          className="fixed inset-0 z-[100] overflow-y-auto bg-ink-950 px-6 pb-[calc(1.5rem+var(--safe-bottom))] pt-[calc(3rem+var(--safe-top))]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: 40 }}
        >
          <div className="mx-auto flex min-h-full max-w-md flex-col">
            <div className="flex flex-col items-center text-center">
              <img src="./icons/icon-192.png" alt="" width={84} height={84} className="rounded-[12px] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)]" />
              <h1 className="mt-5 font-display text-[36px] font-semibold leading-tight text-slate-50">Vítej v Locked!</h1>
              <p className="mt-2 text-[16px] font-medium text-slate-400">Locksport je sport a vzdělávání. Než začneš, potvrď prosím dvě zlatá pravidla.</p>
            </div>
            <ul className="mt-8 space-y-6">
              {golden.map((r) => (
                <li key={r.title} className="flex gap-4">
                  <IconTile icon={r.icon} color={r.color} size={44} />
                  <div>
                    <div className="font-display text-[19px] font-medium text-slate-50">{r.title}</div>
                    <p className="mt-0.5 text-[15px] font-medium leading-snug text-slate-400">{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex-1" />
            <p className="mt-6 text-center text-[13px] text-slate-500">Celý etický kodex a přehled zákonů najdeš v Encyklopedii.</p>
            <button type="button" onClick={() => setChecked((v) => !v)} className="card press mt-3 flex w-full items-center gap-3 p-3.5 text-left text-[15px] font-semibold text-slate-100">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border transition ${checked ? 'border-brass-500 bg-brass-500 text-white' : 'border-slate-600'}`}>
                {checked && <Icon name="check" size={14} strokeWidth={3.2} />}
              </span>
              Budu otevírat pouze zámky, které vlastním a které nejsou v provozu.
            </button>
            <Button
              variant="brass"
              size="lg"
              className="mt-3 w-full"
              disabled={!checked}
              onClick={() => {
                sound.unlock();
                sound.open();
                acceptEthics();
              }}
            >
              Rozumím a souhlasím
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Pop-up notifications. */
export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(0.5rem+var(--safe-top))] z-[90] flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={() => dismissToast(t.id)}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[14px] border border-edge bg-card px-3.5 py-3 text-left shadow-[0_1px_0_var(--color-edge),0_14px_30px_-12px_rgba(23,24,28,0.35)]"
          >
            {isIconName(t.icon) ? (
              <IconTile icon={t.icon} color={t.tone === 'bad' ? IOS.red : t.tone === 'ok' ? IOS.green : t.tone === 'brass' ? IOS.orange : IOS.blue} size={36} />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] bg-fill text-xl">{t.icon}</span>
            )}
            <span className="min-w-0">
              <span className="block font-display text-[16px] font-medium text-slate-50">{t.title}</span>
              {t.body && <span className="block text-[13px] font-medium text-slate-400">{t.body}</span>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Shown when a new deploy has been installed in the background, and when storage is full. */
export function SystemBanners() {
  const { toast } = useStore();
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    const onUpdate = () => setUpdate(true);
    let lastFull = 0;
    const onFull = () => {
      if (Date.now() - lastFull < 15000) return;
      lastFull = Date.now();
      toast({ icon: 'info', title: 'Úložiště je plné', body: 'Poslední změna se neuložila. Odeber pár fotek nebo si udělej zálohu.', tone: 'bad' });
    };
    window.addEventListener('locked:update', onUpdate);
    window.addEventListener('locked:storage-full', onFull);
    return () => {
      window.removeEventListener('locked:update', onUpdate);
      window.removeEventListener('locked:storage-full', onFull);
    };
  }, [toast]);
  return (
    <AnimatePresence>
      {update && (
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 30, opacity: 0 }}
          className="fixed inset-x-3 bottom-[calc(1rem+var(--safe-bottom))] z-[80] mx-auto flex max-w-md items-center gap-3 rounded-[14px] border border-edge bg-card px-3.5 py-3 shadow-[0_1px_0_var(--color-edge),0_14px_30px_-12px_rgba(23,24,28,0.35)]"
          role="status"
        >
          <IconTile icon="sparkles" color={IOS.blue} size={34} />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[16px] font-medium text-slate-50">Je tu nová verze</span>
            <span className="block text-[13px] font-medium text-slate-400">Obnov aplikaci a máš ji. Data zůstanou.</span>
          </span>
          <button type="button" onClick={() => location.reload()} className="press rounded-full px-3.5 py-1.5 text-[14px] font-semibold text-white" style={{ background: IOS.blue, boxShadow: '0 1px 0 #2f3bb0' }}>
            Obnovit
          </button>
          <button type="button" onClick={() => setUpdate(false)} className="p-1 text-slate-500" aria-label="Později">
            <Icon name="x" size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
