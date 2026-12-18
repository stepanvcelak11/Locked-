import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store/AppStore';
import { formatSolve, formatTime, relativeDay } from '../../lib/format';
import { effectiveTime, summarize } from '../../lib/stats';
import { sound } from '../../lib/audio';
import { vibrate } from '../../lib/haptics';
import { BeltBadge, Button, Card, GroupLabel, IconTile, ListGroup, ListRow, SectionTitle, Segmented, SelectRow, Sheet, Switch } from '../../components/ui';
import { IOS } from '../../lib/colors';
import { Icon, type IconName } from '../../components/Icon';
import { TagChips } from '../../components/TagChips';
import { tagById } from '../../data/solveTags';
import { TECHNIQUES } from '../../data/labels';
import type { Penalty, SolveRecord, Technique, ToolItem } from '../../types';
import { useAudioTrigger } from './useAudioTrigger';
import { HistorySheet, SolveSheet } from './SolveEditor';
import { shareRecord } from '../../lib/shareCard';
import { useWakeLock } from './useWakeLock';
import { LockShelf } from './LockShelf';
import { useBackLayer } from '../../lib/backstack';

type Phase = 'idle' | 'inspect' | 'holding' | 'ready' | 'running' | 'stopped';

export function TimerPage() {
  const { data, addSolve, updateSolve, deleteSolve, navigate } = useStore();
  const { settings, timerConfig: cfg } = data;
  const [phase, setPhase] = useState<Phase>('idle');
  const [display, setDisplay] = useState(0);
  const [inspectLeft, setInspectLeft] = useState(0);
  const [lastId, setLastId] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [detail, setDetail] = useState<SolveRecord | null>(null);
  const [noteFor, setNoteFor] = useState<SolveRecord | null>(null);

  const startAt = useRef(0);
  const inspectStart = useRef(0);
  const holdTimer = useRef<number | undefined>(undefined);
  const pointers = useRef(new Set<number>());
  const phaseRef = useRef<Phase>('idle');
  const prevPhase = useRef<Phase>('idle');
  const inspectionPenalty = useRef<Penalty>('none');
  const needRelease = useRef(false);
  phaseRef.current = phase;

  const required = settings.requireTwoFingers ? 2 : 1;

  const lock = data.locks.find((l) => l.id === cfg.lockId) ?? null;

  const scoped = useMemo(() => {
    const list = cfg.lockId ? data.solves.filter((s) => s.lockId === cfg.lockId) : data.solves;
    return [...list].sort((a, b) => a.date - b.date);
  }, [data.solves, cfg.lockId]);
  const stats = useMemo(() => summarize(scoped), [scoped]);
  const last = lastId ? (data.solves.find((s) => s.id === lastId) ?? null) : null;
  // how you pick (rubber band, scrubbing) usually stays the same between attempts, so those tags carry over
  const carry = useRef<string[]>([]);
  carry.current = (last?.tags ?? []).filter((t) => tagById(t)?.method);

  useWakeLock(phase === 'running' || phase === 'inspect' || phase === 'ready');

  // ── timing loop: the running time is written straight into the DOM, so the
  // page does not re-render 60× a second; inspection updates 10× a second.
  const liveRef = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (phase !== 'running') {
      setArmed(false);
      return;
    }
    const id = window.setTimeout(() => setArmed(true), 600);
    return () => window.clearTimeout(id);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'running' && phase !== 'inspect') return;
    let raf = 0;
    let lastQ = NaN;
    let lastText = '';
    const tick = () => {
      const now = performance.now();
      if (phaseRef.current === 'running') {
        const el = liveRef.current;
        if (el) {
          const txt = settings.hideTimeWhileRunning ? '••.••' : formatTime(now - startAt.current);
          if (txt !== lastText) {
            el.textContent = txt;
            lastText = txt;
          }
        }
      } else if (phaseRef.current === 'inspect') {
        const left = settings.inspectionSec * 1000 - (now - inspectStart.current);
        const q = Math.ceil(left / 100);
        if (q !== lastQ) {
          lastQ = q;
          setInspectLeft(left);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, settings.inspectionSec, settings.hideTimeWhileRunning]);

  // inspection beeps at 8s / 12s like WCA
  const beeped = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (phase !== 'inspect' && phase !== 'holding' && phase !== 'ready') return;
    if (!settings.inspectionSec) return;
    const elapsed = settings.inspectionSec * 1000 - inspectLeft;
    for (const mark of [settings.inspectionSec * 1000 - 7000, settings.inspectionSec * 1000 - 3000]) {
      if (mark > 0 && elapsed >= mark && !beeped.current.has(mark)) {
        beeped.current.add(mark);
        sound.countdown(false);
      }
    }
  }, [inspectLeft, phase, settings.inspectionSec]);

  const begin = useCallback(() => {
    startAt.current = performance.now();
    setDisplay(0);
    setPhase('running');
    sound.timerStart();
    vibrate(15);
    if (settings.inspectionSec) {
      const over = performance.now() - inspectStart.current - settings.inspectionSec * 1000;
      inspectionPenalty.current = over > 2000 ? 'DNF' : over > 0 ? '+2' : 'none';
    } else inspectionPenalty.current = 'none';
  }, [settings.inspectionSec]);

  const stop = useCallback(
    (source: 'timer' | 'audio' = 'timer') => {
      if (phaseRef.current !== 'running') return;
      const t = Math.round(performance.now() - startAt.current);
      phaseRef.current = 'stopped';
      setPhase('stopped');
      setDisplay(t);
      needRelease.current = false;
      sound.timerStop();
      vibrate([20, 30, 20]);
      const rec = addSolve({
        time: t,
        penalty: inspectionPenalty.current,
        lockId: cfg.lockId,
        pickId: cfg.pickId,
        tensionId: cfg.tensionId,
        technique: cfg.technique,
        note: '',
        date: Date.now(),
        source,
        ...(carry.current.length ? { tags: carry.current } : {}),
      });
      setLastId(rec.id);
    },
    [addSolve, cfg],
  );

  // Back while the clock runs stops it rather than leaving Stopky
  useBackLayer(phase === 'running', () => stop());

  const mic = useAudioTrigger({
    enabled: settings.audioTrigger,
    threshold: settings.audioThreshold,
    armed,
    onTrigger: () => stop('audio'),
  });

  // ── Stackmat-style hold & release
  const press = useCallback(() => {
    sound.unlock();
    const p = phaseRef.current;
    if (needRelease.current) return;
    if (p === 'idle' || p === 'stopped' || p === 'inspect') {
      if (pointers.current.size < required) return;
      prevPhase.current = p === 'stopped' ? 'idle' : p;
      setPhase('holding');
      window.clearTimeout(holdTimer.current);
      holdTimer.current = window.setTimeout(() => {
        if (phaseRef.current === 'holding') {
          setPhase('ready');
          sound.timerReady();
          vibrate(8);
        }
      }, settings.holdToStartMs);
    }
  }, [required, settings.holdToStartMs]);

  const release = useCallback(() => {
    const p = phaseRef.current;
    if (needRelease.current && pointers.current.size === 0) {
      needRelease.current = false;
      return;
    }
    if (p === 'holding' && pointers.current.size < required) {
      window.clearTimeout(holdTimer.current);
      // a quick tap in idle starts inspection (if enabled)
      if (prevPhase.current === 'idle' && settings.inspectionSec > 0) {
        inspectStart.current = performance.now();
        beeped.current = new Set();
        setInspectLeft(settings.inspectionSec * 1000);
        setPhase('inspect');
      } else setPhase(prevPhase.current);
    } else if (p === 'ready' && pointers.current.size < required) {
      begin();
    }
  }, [begin, required, settings.inspectionSec]);

  // keyboard (space) — desktop
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (phaseRef.current === 'running') {
        e.preventDefault();
        stop();
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        pointers.current.add(-1);
        press();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        pointers.current.delete(-1);
        release();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [press, release, stop]);

  const onPadDown = (e: React.PointerEvent) => {
    pointers.current.add(e.pointerId);
    press();
  };
  const onPadUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    release();
  };

  const setPenalty = (s: SolveRecord, p: Penalty) => updateSolve(s.id, { penalty: s.penalty === p ? 'none' : p });

  // the whole pad changes colour: laminated steel = idle, red = keep holding, green = let go, orange = inspection
  const padBg =
    phase === 'ready' ? IOS.green : phase === 'holding' ? IOS.red : phase === 'inspect' ? IOS.orange : 'repeating-linear-gradient(180deg, rgba(255,255,255,0.045) 0 1px, transparent 1px 15px), linear-gradient(160deg, #40444c, #2a2d33 55%, #1f2125)';
  const padLip = phase === 'ready' ? '#14883f' : phase === 'holding' ? '#c2303d' : phase === 'inspect' ? '#c4600e' : '#141518';

  const mainText = (() => {
    if (phase === 'inspect' || ((phase === 'holding' || phase === 'ready') && prevPhase.current === 'inspect')) {
      const s = Math.ceil(inspectLeft / 1000);
      return s > 0 ? String(s) : s > -2 ? '+2' : 'DNF';
    }
    if (phase === 'stopped' && last) return formatSolve(last.time, last.penalty);
    if (phase === 'idle' && last) return formatSolve(last.time, last.penalty);
    return formatTime(display);
  })();

  const recent = [...scoped].reverse().slice(0, 50);
  // ring: last result relative to the record (full = new record); inspection counts down
  const ringProgress = (() => {
    if (phase === 'ready' || phase === 'holding') return 1;
    if (phase === 'inspect') return Math.max(0, inspectLeft / Math.max(1, settings.inspectionSec * 1000));
    if (last && stats.best != null && Number.isFinite(stats.best) && Number.isFinite(effectiveTime(last))) return Math.min(1, stats.best / effectiveTime(last));
    return 0;
  })();

  const avg5 = stats.averages[0];
  const shown = recent.slice(0, 5);
  const pick = data.tools.find((t) => t.id === cfg.pickId);

  return (
    <div className="pt-1 wide:grid wide:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] wide:grid-rows-[auto_1fr] wide:items-start wide:gap-x-6">

      {/* What am I training on – one row, details in a sheet */}
      <button type="button" onClick={() => setSetupOpen(true)} className="card press flex w-full items-center gap-3 px-3.5 py-3 text-left active:shadow-none wide:col-start-2 wide:row-start-1">
        <IconTile icon="lock" color={IOS.orange} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold uppercase tracking-wider text-slate-500">Trénuješ na</span>
          <span className="block truncate font-display text-[19px] font-medium leading-tight text-slate-50">{lock ? `${lock.brand} ${lock.name}` : 'Vyber zámek'}</span>
          <span className="block truncate text-[13px] font-medium text-slate-400">
            {pick ? pick.name : 'bez planžety'} · {cfg.technique}
            {settings.audioTrigger ? ' · mikrofon' : ''}
          </span>
        </span>
        {lock && <BeltBadge belt={lock.belt} size="sm" />}
        <Icon name="chevronRight" size={18} strokeWidth={3} className="shrink-0 text-slate-600" />
      </button>

      {/* The pad is a padlock: shackle on top, cylinder face in the middle */}
      <div className="relative mt-[84px] wide:sticky wide:top-[calc(var(--safe-top)+3.5rem)] wide:col-start-1 wide:row-span-2 wide:row-start-1 wide:mt-[70px] short:mt-[66px]">
      <Shackle open={phase === 'stopped'} />
      <div
        className="no-select touch-none relative z-10 flex h-[42vh] min-h-[320px] cursor-pointer wide:h-[calc(100dvh-170px)] wide:max-h-[600px] short:h-[calc(100dvh-140px)] short:min-h-[200px] flex-col items-center justify-center overflow-hidden rounded-[18px] text-white"
        style={{ background: padBg, boxShadow: `0 1px 0 ${padLip}` }}
        onPointerDown={onPadDown}
        onPointerUp={onPadUp}
        onPointerCancel={onPadUp}
        onPointerLeave={(e) => {
          if (pointers.current.has(e.pointerId)) onPadUp(e);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* playful background bubbles */}
        <div className="absolute left-3 top-3 flex gap-1.5 text-[12px] font-semibold">
          {settings.audioTrigger && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
              <Icon name="mic" size={11} /> {mic.status === 'on' ? 'mikrofon' : mic.status}
            </span>
          )}
          {settings.inspectionSec > 0 && <span className="rounded-full bg-white/20 px-2.5 py-1">prohlídka {settings.inspectionSec} s</span>}
          {required === 2 && <span className="rounded-full bg-white/20 px-2.5 py-1">2 prsty</span>}
        </div>
        <div className="short:[zoom:0.66]">
        <CylinderFace phase={phase} progress={ringProgress} holdMs={settings.holdToStartMs}>
          <div className="rounded-full bg-white/20 px-3 py-0.5 text-[13px] font-semibold uppercase tracking-wider">
            {phase === 'idle' && (last ? 'Poslední pokus' : 'Připraveno')}
            {phase === 'inspect' && 'Prohlídka'}
            {phase === 'holding' && 'Drž…'}
            {phase === 'ready' && 'Pusť!'}
            {phase === 'stopped' && 'Hotovo'}
          </div>
          <motion.div
            key={phase === 'stopped' ? lastId : 'live'}
            initial={phase === 'stopped' ? { scale: 1.08 } : false}
            animate={{ scale: 1 }}
            className={`tabular mt-1 font-mono font-bold leading-none tracking-tight [text-shadow:0_3px_0_rgba(23,24,28,0.18)] ${mainText.length > 6 ? 'text-[46px]' : 'text-[62px]'}`}
          >
            {mainText}
          </motion.div>
          <div className="mt-1.5 flex h-5 items-center gap-1 text-[14px] font-semibold text-white/85">
            {Number.isFinite(stats.best) && (
              <>
                <Icon name="trophy" size={14} strokeWidth={2.6} /> Rekord {formatTime(stats.best)}
              </>
            )}
          </div>
        </CylinderFace>
        </div>
        <div className="mt-4 px-4 text-center text-[16px] font-semibold text-white/90 short:mt-1 short:text-[14px]">
          {phase === 'idle' && (settings.inspectionSec ? 'Klepni pro prohlídku · podrž pro start' : `Podrž ${required === 2 ? 'dvěma prsty' : 'prst'} a pusť pro start`)}
          {phase === 'inspect' && 'Podrž a pusť pro start'}
          {phase === 'holding' && 'Drž, dokud nezapadnou všechna stavítka'}
          {phase === 'ready' && 'Pusť pro start'}
          {phase === 'stopped' && 'Podrž znovu pro další pokus'}
        </div>
        <div className="absolute bottom-3 hidden text-[12px] font-medium text-white/70 [@media(hover:hover)_and_(pointer:fine)]:block">Na počítači: mezerník</div>
      </div>
      </div>

      <div className="wide:col-start-2 wide:row-start-2">
      {/* A new personal record gets a share button */}
      {last && (phase === 'stopped' || phase === 'idle') && scoped.length > 1 && Number.isFinite(effectiveTime(last)) && effectiveTime(last) === stats.best && (
        <motion.button
          type="button"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          onClick={() =>
            shareRecord({ time: effectiveTime(last), lock: lock ? `${lock.brand} ${lock.name}` : 'bez zámku', belt: lock?.belt, technique: last.technique, date: last.date, title: 'Nový rekord!' }).catch(() => {})
          }
          className="press mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#e2a92a]/50 bg-[#24262b] py-3.5 font-display text-[17px] font-medium text-[#f0c45a] shadow-[0_1px_0_#141518]"
        >
          <Icon name="trophy" size={18} /> Nový rekord! Sdílet
        </motion.button>
      )}

      {/* Last solve actions */}
      <AnimatePresence>
        {last && (phase === 'stopped' || phase === 'idle') && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 grid grid-cols-4 gap-2">
            <Button size="sm" variant={last.penalty === '+2' ? 'brass' : 'steel'} onClick={() => setPenalty(last, '+2')}>
              +2
            </Button>
            <Button size="sm" variant={last.penalty === 'DNF' ? 'danger' : 'steel'} onClick={() => setPenalty(last, 'DNF')}>
              DNF
            </Button>
            <Button size="sm" icon="note" onClick={() => setNoteFor(last)} aria-label="Poznámka">
              {last.note ? 'upravit' : ''}
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              onClick={() => {
                deleteSolve(last.id);
                setLastId(null);
                setPhase('idle');
                setDisplay(0);
              }}
              aria-label="Smazat"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {last && (phase === 'stopped' || phase === 'idle') && (
        <div className="mt-3">
          <div className="mb-1.5 text-[12px] font-medium uppercase tracking-wider text-slate-500">Co se dělo? <span className="normal-case tracking-normal">– nepovinné, ukáže se ve Statistikách</span></div>
          <TagChips row tags={last.tags} onChange={(tags) => updateSolve(last.id, { tags })} />
        </div>
      )}

      {/* Three numbers that matter; the rest lives in Statistiky */}
      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <QuickStat label="Rekord" value={formatTime(stats.best)} icon="trophy" color={IOS.orange} />
        <QuickStat label="Průměr z 5" value={formatTime(avg5?.current ?? NaN)} icon="chart" color={IOS.pink} />
        <QuickStat label="Otevřeno" value={`${stats.solved}/${stats.count}`} icon="unlock" color={IOS.green} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Button onClick={() => navigate('library', { library: 'help' })} icon="help">
          Nejde to?
        </Button>
        <Button onClick={() => navigate('stats')} icon="chart">
          Grafy
        </Button>
      </div>

      {/* Recent attempts */}
      <SectionTitle sub={lock ? `${lock.brand} ${lock.name}` : 'Všechny zámky'}>Poslední pokusy</SectionTitle>
      {recent.length === 0 ? (
        <Card className="px-4 py-6 text-center text-[15px] font-medium text-slate-400">Zatím žádné časy. Podrž stopky a jdi na to!</Card>
      ) : (
        <Card className="divide-y-2 divide-sep overflow-hidden">
          {shown.map((s, i) => {
            const n = scoped.length - i;
            const isPb = Number.isFinite(effectiveTime(s)) && effectiveTime(s) === stats.best;
            return (
              <button key={s.id} className="flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-fill" onClick={() => setDetail(s)}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[13px] font-bold ${isPb ? 'bg-[#ffbf1a] text-[#6b4300]' : 'bg-fill text-slate-400'}`}>
                  {isPb ? <Icon name="star" size={15} strokeWidth={2.8} /> : n}
                </span>
                <span className={`stamp w-24 text-[17px] ${s.penalty === 'DNF' ? 'text-red-300' : isPb ? 'text-brass-500' : 'text-slate-50'}`}>{formatSolve(s.time, s.penalty)}</span>
                <span className="flex flex-1 items-center gap-1.5 truncate text-[13px] font-semibold text-slate-400">
                  {s.technique}
                  {s.source === 'audio' && <Icon name="mic" size={13} />}
                  {s.source === 'gauntlet' && <Icon name="flag" size={13} />}
                  {s.note && <Icon name="note" size={13} />}
                  {s.tags?.length ? <span className="truncate font-medium text-slate-500">· {s.tags.map((t) => tagById(t)?.label ?? t).join(', ')}</span> : null}
                </span>
                <span className="text-[13px] font-medium text-slate-500">{relativeDay(s.date)}</span>
              </button>
            );
          })}
          <button className="w-full px-4 py-3.5 text-center text-[15px] font-semibold text-brass-500 active:bg-fill" onClick={() => setHistoryOpen(true)}>
            {recent.length > 5 ? `Všechny pokusy a úpravy (${scoped.length})` : 'Upravit pokusy'}
          </button>
        </Card>
      )}

      </div>

      <SetupSheet open={setupOpen} onClose={() => setSetupOpen(false)} micLevel={mic.level} micStatus={mic.status} />

      {/* Full-screen running hitbox */}
      <AnimatePresence>
        {phase === 'running' && (
          <motion.div
            className="no-select touch-none fixed inset-0 z-[70] flex cursor-pointer flex-col items-center justify-center bg-[#1f2125] text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.08 }}
            onPointerDown={() => stop()}
          >
            <div ref={liveRef} className="font-mono text-[24vw] font-bold leading-none tabular text-white [text-shadow:0_4px_0_rgba(23,24,28,0.2)]">
              {settings.hideTimeWhileRunning ? '••.••' : '0.00'}
            </div>
            <div className="mt-6 rounded-full bg-bad px-10 py-3.5 font-display text-xl font-medium tracking-[0.25em] text-white shadow-[0_1px_0_#c2303d]">STOP</div>
            <div className="absolute bottom-[calc(1.5rem+var(--safe-bottom))] text-center text-sm font-semibold text-white/80">
              Klepni kamkoliv – kloubem, dlaní, loktem
              {settings.audioTrigger && mic.status === 'on' && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <Icon name="mic" size={14} className="text-emerald-400" />
                  <div className="h-1.5 w-32 overflow-hidden rounded-full bg-fill">
                    <div className="h-full bg-emerald-400" style={{ width: `${mic.level * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
            {lock && <div className="absolute top-[calc(1.5rem+var(--safe-top))] rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">{lock.brand} {lock.name}</div>}
          </motion.div>
        )}
      </AnimatePresence>

      <SolveSheet id={detail?.id ?? null} onClose={() => setDetail(null)} />
      <HistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} lockId={cfg.lockId} />
      <NoteSheet solve={noteFor} onClose={() => setNoteFor(null)} />
    </div>
  );
}

function NoteSheet({ solve, onClose }: { solve: SolveRecord | null; onClose: () => void }) {
  const { updateSolve } = useStore();
  const [text, setText] = useState('');
  useEffect(() => setText(solve?.note ?? ''), [solve]);
  const suggestions = ['Spool na pinu ', 'Přemačknuto, reset', 'Lehčí napětí pomohlo', 'False set', 'Raking selhal → SPP', 'Napínák sklouzl'];
  return (
    <Sheet
      open={!!solve}
      onClose={onClose}
      title="Poznámka k pokusu"
      footer={
        <Button
          variant="brass"
          className="w-full"
          onClick={() => {
            if (solve) updateSolve(solve.id, { note: text.trim() });
            onClose();
          }}
        >
          Uložit
        </Button>
      }
    >
      <textarea className="field min-h-[120px]" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="např. 3. stavítko bylo spool, pomohlo povolit napínák" />
      <div className="mt-3 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button key={s} className="rounded-full border border-sep px-3 py-1 text-xs text-slate-300" onClick={() => setText((t) => (t ? `${t} ${s}` : s))}>
            {s}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function QuickStat({ label, value, icon, color }: { label: string; value: string; icon: IconName; color: string }) {
  return (
    <div className="card flex flex-col items-center px-2 pb-2.5 pt-3">
      <span className="mb-1 flex h-8 w-8 items-center justify-center rounded-[8px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
        <Icon name={icon} size={18} strokeWidth={2.5} />
      </span>
      <div className="stamp text-[18px] leading-tight text-slate-50">{value}</div>
      <div className="text-[12px] font-semibold text-slate-400">{label}</div>
    </div>
  );
}

function techniqueFor(t: ToolItem): Technique {
  if (t.profile === 'snap-gun' || t.profile === 'e-pick') return 'Gun';
  if (t.profile === 'bump-key') return 'Bumping';
  if (t.profile === 'bypass-shim' || t.profile === 'comb-pick') return 'Bypass';
  if (t.category === 'rake' || t.profile === 'wafer-jiggler') return 'Raking';
  return 'SPP';
}

/** Lock, tools, technique and the microphone stop – everything that is set once per session. */
function SetupSheet({ open, onClose, micLevel, micStatus }: { open: boolean; onClose: () => void; micLevel: number; micStatus: string }) {
  const { data, setTimerConfig, updateSettings, navigate } = useStore();
  const { settings, timerConfig: cfg } = data;
  const lock = data.locks.find((l) => l.id === cfg.lockId) ?? null;
  const picks = data.tools.filter((t) => t.category === 'pick' || t.category === 'rake' || t.category === 'special');
  const tensions = data.tools.filter((t) => t.category === 'tension');
  return (
    <Sheet open={open} onClose={onClose} title="Na čem trénuješ" footer={<Button variant="brass" className="w-full" onClick={onClose}>Hotovo</Button>}>
      {data.locks.length > 0 && (
        <>
          <GroupLabel>Zámek z poličky</GroupLabel>
          <LockShelf locks={data.locks} value={cfg.lockId} onChange={(id) => setTimerConfig({ lockId: id })} />
          {lock && (
            <div className="-mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 text-[13px] font-medium text-slate-400">
              <span>
                {lock.pins} pinů · {lock.pinConfig.filter((p) => p.type !== 'standard' && p.type !== 'unknown').length} bezpečnostních
              </span>
              {lock.bindingOrder.length > 0 && <span className="font-mono">pořadí {lock.bindingOrder.join('→')}</span>}
            </div>
          )}
          <GroupLabel>Nástroje</GroupLabel>
        </>
      )}
      <ListGroup>
        <SelectRow
          icon="pick"
          color={IOS.blue}
          title="Planžeta"
          value={cfg.pickId ?? ''}
          onChange={(v) => {
            // picking a tool also picks the matching technique (gun → Pistole, rake → Raking…)
            const t = data.tools.find((x) => x.id === v);
            setTimerConfig(t ? { pickId: v, technique: techniqueFor(t) } : { pickId: null });
          }}
          options={picks.map((t) => ({ value: t.id, label: t.profile === 'snap-gun' || t.profile === 'e-pick' ? t.name : `${t.name} · ${t.kit ? `sada ${t.manufacturer}` : `${t.thickness}"`}` }))}
        />
        <SelectRow
          icon="tension"
          color={IOS.green}
          title="Napínák"
          value={cfg.tensionId ?? ''}
          onChange={(v) => setTimerConfig({ tensionId: v || null })}
          options={tensions.map((t) => ({ value: t.id, label: `${t.name.includes(t.position) ? '' : `${t.position} `}${t.name} · ${t.kit ? `sada ${t.manufacturer}` : `${t.thickness}"`}` }))}
          last
        />
      </ListGroup>
      {data.locks.length === 0 && (
        <button
          className="mt-2 px-4 text-[15px] font-semibold text-brass-500"
          onClick={() => {
            onClose();
            navigate('gear');
          }}
        >
          Přidat první zámek ve Výbavě
        </button>
      )}

      <GroupLabel>Technika</GroupLabel>
      <Segmented<Technique> value={cfg.technique} onChange={(v) => setTimerConfig({ technique: v })} options={TECHNIQUES.map((t) => ({ id: t.id, label: t.label }))} />

      <GroupLabel>Zastavení zvukem</GroupLabel>
      <ListGroup>
        <ListRow icon="mic" color={IOS.red} title="Mikrofon" sub="Cvaknutí třmenu stopky zastaví samo" last={!settings.audioTrigger}>
          <Switch checked={settings.audioTrigger} onChange={(v) => updateSettings({ audioTrigger: v })} label="Mikrofon" />
        </ListRow>
        {settings.audioTrigger && (
          <div className="px-4 py-3">
            {micStatus === 'denied' && <p className="mb-2 text-[13px] text-red-300">Přístup k mikrofonu byl odepřen.</p>}
            {micStatus === 'unsupported' && <p className="mb-2 text-[13px] text-red-300">Prohlížeč nepodporuje mikrofon.</p>}
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="text-slate-400">Citlivost (práh)</span>
              <span className="font-mono text-brass-500">{Math.round(settings.audioThreshold * 100)} %</span>
            </div>
            <div className="relative h-3 overflow-hidden rounded-full bg-well">
              <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-ok via-brass-500 to-bad transition-[width] duration-75" style={{ width: `${micLevel * 100}%` }} />
              <div className="absolute inset-y-0 w-0.5 bg-slate-50" style={{ left: `${settings.audioThreshold * 100}%` }} />
            </div>
            <input type="range" aria-label="Práh" className="slider mt-3 w-full" min={0.15} max={0.98} step={0.01} value={settings.audioThreshold} onChange={(e) => updateSettings({ audioThreshold: +e.target.value })} />
          </div>
        )}
      </ListGroup>
    </Sheet>
  );
}

/** Steel shackle sitting on top of the pad; it pops up when the lock is open (attempt stopped). */
function Shackle({ open }: { open: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 200 110"
      className="pointer-events-none absolute -top-[66px] left-1/2 z-0 h-[110px] w-[200px] -translate-x-1/2"
      aria-hidden="true"
      initial={false}
      animate={{ y: open ? -26 : 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: open ? 11 : 26 }}
    >
      <defs>
        <linearGradient id="shackle-steel" x1="0" x2="1">
          <stop offset="0" stopColor="#9aa2b1" />
          <stop offset="0.35" stopColor="#e9edf3" />
          <stop offset="0.7" stopColor="#b8c0cd" />
          <stop offset="1" stopColor="#8a92a1" />
        </linearGradient>
      </defs>
      <path d="M38 110V66a62 62 0 0 1 124 0v44" fill="none" stroke="#6f7787" strokeWidth={30} />
      <path d="M38 110V66a62 62 0 0 1 124 0v44" fill="none" stroke="url(#shackle-steel)" strokeWidth={24} />
      <path d="M44 104V66a56 56 0 0 1 40 -53" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
    </motion.svg>
  );
}

/**
 * Front of the cylinder: the housing ring holds five pin chambers that set one
 * by one while you hold, the plug (with its keyway) turns when the clock runs.
 */
function CylinderFace({ phase, progress, holdMs, children }: { phase: string; progress: number; holdMs: number; children: React.ReactNode }) {
  const size = 240;
  const cx = size / 2;
  const r = 106;
  const c = 2 * Math.PI * r;
  const pinsSet = phase === 'ready' || phase === 'running' || phase === 'stopped';
  const holding = phase === 'holding';
  const turned = phase === 'running' || phase === 'stopped';
  const chambers = [-150, -120, -90, -60, -30];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {/* housing */}
        <circle cx={cx} cy={cx} r={r} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" strokeWidth={18} />
        {/* inspection countdown runs round the housing */}
        {phase === 'inspect' && (
          <motion.circle
            cx={cx}
            cy={cx}
            r={r}
            fill="none"
            stroke="#fff"
            strokeWidth={18}
            strokeLinecap="round"
            strokeDasharray={c}
            transform={`rotate(-90 ${cx} ${cx})`}
            animate={{ strokeDashoffset: c * (1 - progress) }}
            transition={{ duration: 0.3 }}
          />
        )}
        {/* plug edge = the shear line */}
        <circle cx={cx} cy={cx} r={r - 15} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={2.5} strokeDasharray="6 6" />
        {/* pin chambers */}
        {chambers.map((deg, i) => {
          const a = (deg * Math.PI) / 180;
          const x = cx + Math.cos(a) * r;
          const y = cx + Math.sin(a) * r;
          const set = pinsSet || holding;
          return (
            <g key={deg}>
              <circle cx={x} cy={y} r={8.5} fill="rgba(23, 24, 28,0.28)" />
              <motion.circle
                cx={x}
                cy={y}
                r={6.5}
                fill="#fff"
                initial={false}
                animate={{ scale: set ? 1 : 0.35, opacity: set ? 1 : 0.45 }}
                style={{ originX: `${x}px`, originY: `${y}px` }}
                transition={holding && !pinsSet ? { delay: ((i + 1) * holdMs) / 6000, type: 'spring', stiffness: 700, damping: 14 } : { duration: 0.2 }}
              />
            </g>
          );
        })}
        {/* plug + keyway, turns a quarter when the lock opens */}
        <motion.g initial={false} animate={{ rotate: turned ? -55 : 0 }} style={{ originX: `${cx}px`, originY: `${cx}px` }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
          <path
            d={`M${cx - 4} ${cx + 70}h8v6l3 3.5-3 3.5v6h-8v-5l-3-3.5 3-3.5z`}
            fill="rgba(23, 24, 28,0.35)"
          />
        </motion.g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pb-3">{children}</div>
    </div>
  );
}

