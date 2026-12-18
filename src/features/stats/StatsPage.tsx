import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../../store/AppStore';
import { Button, Card, IconTile, ListGroup, ListRow, PageHeader, Rings, SectionTitle, Segmented } from '../../components/ui';
import { SOLVE_TAGS } from '../../data/solveTags';
import { GoalSheet } from '../../components/GoalSheet';
import { PROBLEMS } from '../../data/troubleshoot';
import { IOS } from '../../lib/colors';
import { Icon, type IconName } from '../../components/Icon';
import { ToolArt } from '../../components/svg/ToolArt';
import { HistorySheet } from '../timer/SolveEditor';
import { BeltCard } from '../../components/BeltCard';
import { shareRecord } from '../../lib/shareCard';
import { effectiveTime, median, rollingAverages, summarize } from '../../lib/stats';
import { formatDate, formatDuration, formatTime, plural } from '../../lib/format';
import { TECHNIQUES, beltOf } from '../../data/labels';
import type { Belt, SolveRecord, ToolProfile } from '../../types';

/* Chart palette – validated (dataviz validator) on the white card (light) and #1C1C1E (dark):
   iOS blue #3a62c9 / deep orange #D27000 pass lightness band, chroma, CVD (ΔE 32) and 3:1 contrast in both. */
const C_SINGLE = '#3a62c9';
const C_AVG = '#D27000';
const GRID = 'rgba(120,120,128,0.2)';
const AXIS = '#8E8E93';

const DAY = 86_400_000;
const dayKey = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

function TimeTooltip({ active, payload }: { active?: boolean; payload?: { payload: { idx: number; date: number; single: number | null; ao5: number | null; note?: string } }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-2xl border border-sep bg-ink-900 px-3.5 py-2.5 text-xs shadow-xl">
      <div className="mb-1 text-slate-400">
        Pokus {p.idx} · {formatDate(p.date)}
      </div>
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: C_SINGLE }} />
        <span className="text-slate-300">Čas</span>
        <span className="ml-auto pl-4 font-mono font-semibold text-slate-50">{p.single === null ? 'DNF' : formatTime(p.single)}</span>
      </div>
      {p.ao5 !== null && (
        <div className="flex items-center gap-2">
          <span className="h-[3px] w-3 rounded-full" style={{ background: C_AVG }} />
          <span className="text-slate-300">Průměr z 5</span>
          <span className="ml-auto pl-4 font-mono font-semibold text-slate-50">{formatTime(p.ao5)}</span>
        </div>
      )}
      {p.note && <div className="mt-1 max-w-[190px] text-slate-400">Poznámka: {p.note}</div>}
    </div>
  );
}

const fmtAxis = (v: number) => {
  if (v >= 60000) return `${Math.floor(v / 60000)}:${String(Math.round((v % 60000) / 1000)).padStart(2, '0')}`;
  return `${Math.round(v / 1000)} s`;
};

/** "o 12 % rychlejší" / "o 8 % pomalejší" relative to 1.0 */
function relWords(index: number) {
  const pct = Math.round(Math.abs(1 - index) * 100);
  if (pct === 0) return 'přesně tvůj běžný čas';
  return index < 1 ? `o ${pct} % rychlejší než obvykle` : `o ${pct} % pomalejší než obvykle`;
}

export function StatsPage() {
  const { data, navigate, setTimerConfig } = useStore();
  const solves = useMemo(() => [...data.solves].sort((a, b) => a.date - b.date), [data.solves]);
  const all = useMemo(() => summarize(solves), [solves]);
  const lockIds = useMemo(() => {
    const counts = new Map<string, number>();
    solves.forEach((s) => s.lockId && counts.set(s.lockId, (counts.get(s.lockId) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [solves]);
  const [lockId, setLockId] = useState<string | null>(() => lockIds[0] ?? null);
  // records are only comparable on one lock: a record on an easy lock says nothing about a hard one
  const [recLock, setRecLock] = useState<string | null>(() => {
    const cur = data.timerConfig.lockId;
    return cur && lockIds.includes(cur) ? cur : lockIds[0] ?? null;
  });
  const [view, setView] = useState<'overview' | 'progress' | 'gear'>('overview');
  // keep the chosen lock's chip in view (only the row scrolls sideways, never the page)
  const recRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = recRow.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.max(0, left - 16);
  }, [recLock, view]);
  const [showTable, setShowTable] = useState(false);
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const goalMs = (data.settings.weekGoalMin ?? 30) * 60_000;
  const goalDays = data.settings.weekGoalDays ?? 3;
  const lockOf = (id: string | null) => data.locks.find((x) => x.id === id);
  const lockName = (id: string | null) => {
    const l = lockOf(id);
    return l ? `${l.brand} ${l.name}` : 'Bez zámku';
  };

  // best Ao5/Ao12 across per-lock sessions (averages only make sense on one lock)
  const perLock = useMemo(() => {
    return data.locks
      .map((l) => {
        const ss = solves.filter((s) => s.lockId === l.id);
        return { lock: l, solves: ss, sum: summarize(ss) };
      })
      .filter((x) => x.solves.length > 0);
  }, [data.locks, solves]);
  const bestAo = (n: number) => {
    let best: { v: number; lock: string } | null = null;
    perLock.forEach((p) => {
      const a = p.sum.averages.find((x) => x.n === n)?.best;
      if (a != null && Number.isFinite(a) && (!best || a < best.v)) best = { v: a, lock: `${p.lock.brand} ${p.lock.name}` };
    });
    return best as { v: number; lock: string } | null;
  };
  const recEntry = recLock ? perLock.find((p) => p.lock.id === recLock) ?? null : null;
  const recSolves = recEntry ? recEntry.solves : solves;
  const lockAo = (n: number) => {
    const v = recEntry?.sum.averages.find((x) => x.n === n)?.best;
    return v != null && Number.isFinite(v) ? { v, lock: '' } : null;
  };
  const ao5 = recEntry ? lockAo(5) : bestAo(5);
  const ao12 = recEntry ? lockAo(12) : bestAo(12);
  const pbSolve = recSolves.filter((s) => Number.isFinite(effectiveTime(s))).sort((a, b) => effectiveTime(a) - effectiveTime(b))[0];
  const beltWord = (b?: Belt) => (b ? `${beltOf(b).label.toLowerCase()} pás` : 'bez pásu');

  // practice days & streaks
  const practice = useMemo(() => {
    const days = new Set(solves.map((s) => dayKey(s.date)));
    const today = dayKey(Date.now());
    let current = 0;
    // a streak survives until the end of today even if you haven't practised yet
    let d = days.has(today) ? today : today - DAY;
    while (days.has(d)) {
      current++;
      d -= DAY;
    }
    const sorted = [...days].sort((a, b) => a - b);
    let longest = 0;
    let run = 0;
    sorted.forEach((t, i) => {
      run = i > 0 && Math.round((t - sorted[i - 1]) / DAY) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
    });
    return { days, current, longest };
  }, [solves]);

  // this week (last 7 days, including today)
  const week = useMemo(() => {
    const from = dayKey(Date.now()) - 6 * DAY;
    const ss = solves.filter((x) => x.date >= from);
    const days = new Set(ss.map((x) => dayKey(x.date))).size;
    const solved = ss.filter((x) => Number.isFinite(effectiveTime(x))).length;
    const time = ss.reduce((acc, x) => acc + (Number.isFinite(effectiveTime(x)) ? effectiveTime(x) : x.time), 0);
    return { count: ss.length, solved, days, time };
  }, [solves]);

  // progress chart data
  const progress = useMemo(() => {
    const ss = solves.filter((s) => (lockId ? s.lockId === lockId : true));
    const times = ss.map(effectiveTime);
    const roll = rollingAverages(times, 5);
    return ss.map((s, i) => ({
      idx: i + 1,
      date: s.date,
      single: Number.isFinite(times[i]) ? times[i] : null,
      ao5: roll[i] !== null && Number.isFinite(roll[i]!) ? roll[i] : null,
      note: s.note,
    }));
  }, [solves, lockId]);
  const firstVsLast = useMemo(() => {
    const valid = progress.filter((p) => p.single !== null);
    if (valid.length < 4) return null;
    const k = Math.min(3, Math.floor(valid.length / 2));
    const first = valid.slice(0, k).reduce((a, p) => a + p.single!, 0) / k;
    const last = valid.slice(-k).reduce((a, p) => a + p.single!, 0) / k;
    return { first, last, pct: Math.round((1 - last / first) * 100) };
  }, [progress]);

  // tool usage
  const toolUsage = useMemo(() => {
    const m = new Map<string, number>();
    solves.forEach((s) => {
      if (s.penalty === 'DNF') return;
      [s.pickId, s.tensionId].forEach((id) => id && m.set(id, (m.get(id) ?? 0) + 1));
    });
    return [...m.entries()]
      .map(([id, count]) => {
        const t = data.tools.find((x) => x.id === id);
        return {
          id,
          name: t ? t.name : 'Smazaný nástroj',
          profile: (t?.profile ?? 'other') as ToolProfile,
          count,
          sub: t ? `${t.manufacturer} · ${t.thickness}"` : '',
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [solves, data.tools]);

  // fastest gear combos, normalised by lock difficulty (time / lock median)
  const combos = useMemo(() => {
    const lockMedian = new Map<string, number>();
    perLock.forEach((p) => lockMedian.set(p.lock.id, median(p.solves.map(effectiveTime)) ?? 1));
    const m = new Map<string, { pick: string | null; tension: string | null; rel: number[]; times: number[]; dnf: number }>();
    solves.forEach((s) => {
      if (!s.pickId && !s.tensionId) return;
      const key = `${s.pickId}|${s.tensionId}`;
      const cur = m.get(key) ?? { pick: s.pickId, tension: s.tensionId, rel: [], times: [], dnf: 0 };
      const t = effectiveTime(s);
      if (!Number.isFinite(t)) cur.dnf++;
      else {
        cur.times.push(t);
        const med = s.lockId ? lockMedian.get(s.lockId) : undefined;
        cur.rel.push(med ? t / med : 1);
      }
      m.set(key, cur);
    });
    return [...m.values()]
      .filter((c) => c.times.length > 0)
      .map((c) => ({
        ...c,
        index: c.rel.reduce((a, b) => a + b, 0) / c.rel.length,
        mean: c.times.reduce((a, b) => a + b, 0) / c.times.length,
        best: Math.min(...c.times),
      }))
      .sort((a, b) => a.index - b.index);
  }, [solves, perLock]);
  const toolName = (id: string | null) => data.tools.find((t) => t.id === id)?.name ?? '—';

  // comfort / nemesis
  const ranked = useMemo(
    () =>
      perLock.map((p) => {
        const valid = p.solves.map(effectiveTime).filter(Number.isFinite);
        const meanT = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : Infinity;
        const dnfRate = p.sum.dnf / p.sum.count;
        return { ...p, meanT, dnfRate, nemesis: (Number.isFinite(meanT) ? meanT : 1e7) * (1 + dnfRate * 3) };
      }),
    [perLock],
  );
  // with a small vault, split it so the two lists never show the same lock
  const listSize = Math.min(5, Math.max(1, Math.ceil(ranked.length / 2)));
  const comfort = [...ranked].filter((r) => Number.isFinite(r.meanT)).sort((a, b) => a.meanT - b.meanT).slice(0, listSize);
  const nemesis = [...ranked]
    .filter((r) => ranked.length < 2 || !comfort.includes(r))
    .sort((a, b) => b.nemesis - a.nemesis)
    .slice(0, listSize);

  // techniques
  const tech = TECHNIQUES.map((t) => {
    const ss = solves.filter((s) => s.technique === t.id);
    const valid = ss.map(effectiveTime).filter(Number.isFinite);
    return { name: t.label, count: valid.length, avg: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null };
  }).filter((t) => t.count > 0);
  const techTotal = tech.reduce((a, t) => a + t.count, 0);

  // activity calendar: 12 whole weeks, Monday-first, ending with the current week
  const heat = useMemo(() => {
    const today = dayKey(Date.now());
    const dow = (new Date(today).getDay() + 6) % 7; // 0 = Monday
    const start = today - (dow + 7 * 11) * DAY;
    const counts = new Map<number, number>();
    solves.forEach((s) => counts.set(dayKey(s.date), (counts.get(dayKey(s.date)) ?? 0) + 1));
    const cells: { t: number; c: number; future: boolean }[] = [];
    for (let i = 0; i < 84; i++) {
      // DST-safe: re-normalise each step to local midnight
      const t = dayKey(start + i * DAY + DAY / 2);
      cells.push({ t, c: counts.get(t) ?? 0, future: t > today });
    }
    const max = Math.max(1, ...cells.map((c) => c.c));
    const active = cells.filter((c) => c.c > 0).length;
    return { cells, max, active };
  }, [solves]);

  // games summary
  const sims = data.challenges.filter((c) => c.kind === 'sim' && !c.dnf);
  const quizBest = Math.max(0, ...data.challenges.filter((c) => c.kind.startsWith('quiz')).map((c) => c.score ?? 0));
  const gauntletPb = data.challenges.filter((c) => c.kind === 'gauntlet' && !c.dnf && !c.virtual).sort((a, b) => (a.time ?? 0) - (b.time ?? 0))[0];

  if (!solves.length && !data.challenges.length) {
    return (
      <div>
        <PageHeader title="Statistiky" subtitle="Jak se ti daří a kde máš rezervy" />
        <Card className="flex flex-col items-center px-6 py-9 text-center">
          <svg viewBox="0 0 160 90" className="mb-4 w-44" aria-hidden="true">
            <path d="M10 78H150" stroke="var(--color-slate-700)" strokeWidth="2" strokeLinecap="round" />
            {[18, 30, 24, 44, 38, 56].map((h, i) => (
              <rect key={i} x={20 + i * 21} y={78 - h} width="13" height={h} rx="5" fill={i === 5 ? 'var(--color-brass-500)' : 'var(--color-slate-700)'} opacity={i === 5 ? 1 : 0.55 + i * 0.07} />
            ))}
            <circle cx="132" cy="14" r="9" fill="var(--color-brass-400)" opacity="0.25" />
            <path d="M128 14l3 3 6-6" stroke="var(--color-brass-500)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="font-display text-xl font-medium text-slate-50">Tady bude vidět tvůj pokrok</div>
          <p className="mt-1.5 max-w-xs text-sm text-slate-400">
            Zatím jsi nic neměřil. Jakmile otevřeš první zámek se stopkami nebo zahraješ hru, začnou se tu objevovat tvoje rekordy, průměry a série.
          </p>
          <Button variant="brass" icon="timer" className="mt-5" onClick={() => navigate('timer')}>
            Změřit první otevření
          </Button>
          <button className="mt-3 text-sm font-semibold text-slate-400 hover:text-slate-200" onClick={() => navigate('arcade')}>
            nebo si zahraj v simulátoru
          </button>
        </Card>
      </div>
    );
  }

  const progressLock = lockId ? lockOf(lockId) : null;

  return (
    <div>
      <PageHeader title="Statistiky" subtitle="Jak se ti daří a kde máš rezervy" />
      <Segmented
        className="mb-4"
        value={view}
        onChange={setView}
        options={[
          { id: 'overview', label: 'Přehled' },
          { id: 'progress', label: 'Pokrok' },
          { id: 'gear', label: 'Zámky a nástroje' },
        ]}
      />

      {view === 'overview' && (
        <>
      {/* Summary – Apple Fitness style rings */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-[22px] font-medium text-slate-50">Tento týden</span>
          <span className="text-[13px] font-semibold text-slate-400">
            celkem {all.solved}/{all.count} otevřeno
          </span>
        </div>
        <div className="mt-3 flex items-center gap-5">
          <Rings
            size={128}
            rings={[
              { label: 'Úspěšnost', value: week.count ? week.solved / week.count : 0, color: IOS.green },
              { label: 'Čas tréninku', value: week.time / goalMs, color: IOS.orange },
              { label: 'Dny tréninku', value: week.days / goalDays, color: IOS.blue },
            ]}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <RingLegend color={IOS.green} label="Úspěšnost" value={week.count ? `${Math.round((week.solved / week.count) * 100)} %` : '—'} sub={`${week.solved} z ${week.count}`} />
            <RingLegend color={IOS.orange} label="Čas tréninku" value={formatDuration(week.time)} sub={week.time >= goalMs ? 'cíl splněn' : `cíl ${goalMs / 60000} min`} />
            <RingLegend color={IOS.blue} label="Dny tréninku" value={week.days >= goalDays ? `${week.days}` : `${week.days}/${goalDays}`} sub={week.days >= goalDays ? 'cíl splněn' : practice.current ? `série ${practice.current} ${plural(practice.current, 'den', 'dny', 'dní')}` : 'bez série'} />
          </div>
        </div>
      </Card>

      <button type="button" onClick={() => setGoalOpen(true)} className="mt-1.5 w-full px-1 text-right text-[13px] font-medium text-slate-500 hover:text-slate-300">
        Upravit týdenní cíl
      </button>
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />

      {/* what keeps going wrong, from the tags under attempts */}
      <Struggles solves={solves} />
      {SOLVE_TAGS.filter((t) => t.method).map((t) => (
        <MethodCompare key={t.id} solves={solves} tag={t.id} />
      ))}

      {/* belt ladder: where you are and what gets you further */}
      <div className="mt-3">
        <BeltCard />
      </div>

      {/* Fix attempts saved with the wrong lock, method or time */}
      <ListGroup className="mt-3">
        <ListRow
          icon="edit"
          color={IOS.gray}
          title={`Všechny pokusy (${solves.length})`}
          sub="Oprav zámek, metodu, nástroje nebo čas"
          onClick={() => setHistoryOpen(true)}
          last
        />
      </ListGroup>
      <HistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} />

      {/* Records */}
      <SectionTitle>Osobní rekordy</SectionTitle>
      {/* which lock the records belong to */}
      {lockIds.length > 0 && (
        <div ref={recRow} className="scrollbar-none -mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
          {lockIds.map((id) => (
            <LockChip key={id} active={recLock === id} belt={lockOf(id)?.belt} onClick={() => setRecLock(id)}>
              {lockName(id)}
            </LockChip>
          ))}
          {lockIds.length > 1 && (
            <LockChip active={recLock === null} onClick={() => setRecLock(null)}>
              Všechny zámky
            </LockChip>
          )}
        </div>
      )}
      <p className="mb-3 px-1 text-[13px] font-medium leading-snug text-slate-400">
        {recEntry ? (
          <>
            Rekordy jen pro <b className="text-slate-200">{lockName(recEntry.lock.id)}</b> ({beltWord(recEntry.lock.belt)} · {recEntry.solves.length}{' '}
            {plural(recEntry.solves.length, 'pokus', 'pokusy', 'pokusů')}). Časy z jiných zámků se sem nemíchají.
          </>
        ) : (
          <>Nejlepší časy napříč zámky. U každého je napsané, na jakém zámku padl – lehký zámek dá vždycky rychlejší čas než těžký.</>
        )}
      </p>
      {/* records hang as key tags on two steel rails */}
      <KeyRail
        tags={[
          {
            icon: 'trophy',
            color: IOS.orange,
            label: 'Nejrychlejší',
            value: formatTime(pbSolve ? effectiveTime(pbSolve) : null),
            sub: pbSolve ? (recEntry ? formatDate(pbSolve.date) : lockName(pbSolve.lockId)) : 'zatím žádné',
            belt: !recEntry && pbSolve ? lockOf(pbSolve.lockId)?.belt : undefined,
          },
          {
            icon: 'target',
            color: IOS.purple,
            label: 'Průměr z 5',
            value: formatTime(ao5?.v),
            sub: ao5 ? ao5.lock || 'nejlepších 5 v řadě' : 'chce 5 pokusů na zámku',
            belt: !recEntry && ao5 ? perLock.find((p) => `${p.lock.brand} ${p.lock.name}` === ao5.lock)?.lock.belt : undefined,
          },
          {
            icon: 'star',
            color: IOS.teal,
            label: 'Průměr z 12',
            value: formatTime(ao12?.v),
            sub: ao12 ? ao12.lock || 'nejlepších 12 v řadě' : 'chce 12 pokusů na zámku',
            belt: !recEntry && ao12 ? perLock.find((p) => `${p.lock.brand} ${p.lock.name}` === ao12.lock)?.lock.belt : undefined,
          },
          { icon: 'flame', color: IOS.red, label: 'Nejdelší série', value: `${practice.longest} ${plural(practice.longest, 'den', 'dny', 'dní')}`, sub: `${formatDuration(all.totalTime)} u stopek` },
        ]}
      />
      {pbSolve && (
        <Button
          className="mt-3 w-full"
          icon="upload"
          onClick={() =>
            shareRecord({
              time: effectiveTime(pbSolve),
              lock: lockName(pbSolve.lockId),
              belt: data.locks.find((l) => l.id === pbSolve.lockId)?.belt,
              technique: pbSolve.technique,
              date: pbSolve.date,
            }).catch(() => {})
          }
        >
          {recEntry ? 'Sdílet rekord na tomhle zámku' : 'Sdílet rekord jako obrázek'}
        </Button>
      )}
        </>
      )}

      {view === 'progress' && (
        <>
      {/* Progress */}
      <SectionTitle sub="Každá tečka je jeden pokus, čára ukazuje průměr z posledních pěti">Tvůj pokrok</SectionTitle>
      <Card className="overflow-hidden p-4">
        <div className="scrollbar-none -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {lockIds.map((id) => (
            <LockChip key={id} active={lockId === id} belt={lockOf(id)?.belt} onClick={() => setLockId(id)}>
              {lockName(id)}
            </LockChip>
          ))}
          <LockChip active={lockId === null} onClick={() => setLockId(null)}>
            Všechny zámky
          </LockChip>
        </div>
        {progress.length < 2 ? (
          <p className="py-8 text-center text-sm text-slate-500">Pro graf jsou potřeba alespoň 2 pokusy.</p>
        ) : (
          <>
            {firstVsLast && (
              <div className="mb-3 flex items-center gap-3">
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${firstVsLast.pct >= 0 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300'}`}
                >
                  <Icon name={firstVsLast.pct >= 0 ? 'zap' : 'refresh'} size={24} />
                </div>
                <p className="text-[0.95rem] leading-snug text-slate-300">
                  {firstVsLast.pct >= 0 ? (
                    <>
                      {progressLock ? 'Na tomhle zámku jsi' : 'Celkově jsi'} <b className="font-display text-lg font-medium text-emerald-300">o {firstVsLast.pct} % rychlejší</b> než na začátku.
                    </>
                  ) : (
                    <>
                      Poslední pokusy jsou <b className="font-display text-lg font-medium text-rose-300">o {Math.abs(firstVsLast.pct)} % pomalejší</b>. Zkus lehčí napětí.
                    </>
                  )}
                  <span className="block text-xs text-slate-500">
                    {formatTime(firstVsLast.first)} → {formatTime(firstVsLast.last)} · první vs. poslední pokusy
                  </span>
                </p>
              </div>
            )}
            <div className="mb-1 flex items-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: C_SINGLE }} /> Pokus
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full" style={{ background: C_AVG }} /> Průměr z 5
              </span>
            </div>
            <div className="-mx-2 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={progress} margin={{ top: 8, right: 10, bottom: 0, left: -4 }}>
                  <defs>
                    <linearGradient id="ao5-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor={C_AVG} stopOpacity={0.32} />
                      <stop offset="1" stopColor={C_AVG} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="idx" tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={fmtAxis} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
                  <Tooltip content={<TimeTooltip />} cursor={{ stroke: 'rgba(120,120,128,0.45)', strokeDasharray: '3 4' }} />
                  <Area name="Průměr z 5" type="monotone" dataKey="ao5" stroke={C_AVG} strokeWidth={2.5} fill="url(#ao5-fill)" connectNulls isAnimationActive={false} />
                  <Line
                    name="Pokus"
                    dataKey="single"
                    stroke="none"
                    dot={{ r: 4.5, fill: C_SINGLE, stroke: 'var(--color-card)', strokeWidth: 2 }}
                    activeDot={{ r: 7, fill: C_SINGLE, stroke: '#fff', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <button className="mt-2 text-xs font-semibold text-brass-400" onClick={() => setShowTable((v) => !v)}>
              {showTable ? 'Skrýt tabulku' : 'Zobrazit jako tabulku'}
            </button>
            {showTable && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl bg-well">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-ink-900 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">#</th>
                      <th className="px-3 py-2 text-left font-medium">Datum</th>
                      <th className="px-3 py-2 text-right font-medium">Čas</th>
                      <th className="px-3 py-2 text-right font-medium">Průměr z 5</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {progress.map((p) => (
                      <tr key={p.idx} className="border-t border-sep">
                        <td className="px-3 py-1.5 text-slate-500">{p.idx}</td>
                        <td className="px-3 py-1.5 text-slate-400">{formatDate(p.date, false)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold">{p.single === null ? 'DNF' : formatTime(p.single)}</td>
                        <td className="px-3 py-1.5 text-right text-slate-400">{formatTime(p.ao5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Activity */}
      <SectionTitle sub="Posledních 12 týdnů – čím sytější tečka, tím víc pokusů">Kdy trénuješ</SectionTitle>
      <Card className="p-4">
        <div className="flex gap-2">
          <div className="grid grid-rows-7 gap-[5px] pr-0.5 text-[10px] leading-none text-slate-500">
            {['Po', '', 'St', '', 'Pá', '', 'Ne'].map((d, i) => (
              <span key={i} className="flex items-center">
                {d}
              </span>
            ))}
          </div>
          <div className="grid flex-1 grid-flow-col grid-rows-7 gap-[5px]" style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))' }}>
            {heat.cells.map((c) => (
              <div
                key={c.t}
                title={c.future ? undefined : `${formatDate(c.t, false)}: ${c.c} ${plural(c.c, 'pokus', 'pokusy', 'pokusů')}`}
                className="aspect-square rounded-full"
                style={{
                  background: c.future ? 'transparent' : c.c ? `rgba(0, 122, 255, ${0.25 + 0.75 * (c.c / heat.max)})` : 'rgba(120,120,128,0.14)',
                  
                }}
              />
            ))}
          </div>
        </div>
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            <b className="text-slate-100">{heat.active}</b> {plural(heat.active, 'den', 'dny', 'dní')} s tréninkem · nejdelší série{' '}
            <b className="text-slate-100">{practice.longest}</b> {plural(practice.longest, 'den', 'dny', 'dní')}
          </span>
          <span className="flex items-center gap-1 text-[10px] text-slate-500">
            méně
            {[0, 0.33, 0.66, 1].map((v) => (
              <span key={v} className="h-2.5 w-2.5 rounded-full" style={{ background: v ? `rgba(0,122,255,${0.25 + 0.75 * v})` : 'rgba(120,120,128,0.14)' }} />
            ))}
            více
          </span>
        </div>
      </Card>

      {/* Techniques */}
      {tech.length > 0 && (
        <>
          <SectionTitle>Techniky</SectionTitle>
          <Card className="space-y-3 p-4">
            {tech.map((t) => (
              <div key={t.name}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-slate-100">{t.name}</span>
                  <span className="text-xs text-slate-400">
                    <b className="font-mono text-slate-200">{t.count}×</b> · průměr {formatTime(t.avg)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fill">
                  <motion.div
                    className="h-full rounded-full bg-brass-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${(t.count / techTotal) * 100}%` }}
                    transition={{ duration: 0.7 }}
                  />
                </div>
              </div>
            ))}
          </Card>
        </>
      )}

        </>
      )}

      {view === 'gear' && (
        <>
      {/* Tools */}
      <SectionTitle sub="Kolikrát ti který nástroj pomohl zámek otevřít">Oblíbené nástroje</SectionTitle>
      <Card className="p-2">
        {toolUsage.length ? (
          toolUsage.map((t, i) => (
            <div key={t.id} className="flex items-center gap-3 rounded-2xl px-2.5 py-2">
              <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-xl bg-well px-1.5">
                <ToolArt profile={t.profile} variant="tip" className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-100">{t.name}</span>
                  <span className="shrink-0 font-mono text-sm font-semibold text-slate-200">{t.count}×</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fill">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: IOS.blue, opacity: i === 0 ? 1 : 0.55 }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(t.count / toolUsage[0].count) * 100}%` }}
                    transition={{ duration: 0.7, delay: i * 0.05 }}
                  />
                </div>
              </div>
            </div>
          ))
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">Přiřaď nástroje ke svým pokusům ve Stopkách.</p>
        )}
      </Card>

      {/* Combos */}
      <SectionTitle sub="Porovnáno s tvým běžným časem na stejném zámku">Nejlepší kombinace</SectionTitle>
      {combos.length ? (
        <div className="space-y-2">
          {combos.slice(0, showAllCombos ? 8 : 3).map((c, i) => (
            <Card key={`${c.pick}|${c.tension}`} className="flex items-center gap-3 px-4 py-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-base font-medium"
                style={
                  i === 0
                    ? { background: 'linear-gradient(135deg,#ffd27a,#f0962c)', color: '#2a1a05' }
                    : i === 1
                      ? { background: 'linear-gradient(135deg,#ece6f3,#a99fbf)', color: '#1e1a2b' }
                      : i === 2
                        ? { background: 'linear-gradient(135deg,#f0b48a,#b0673a)', color: '#2a1405' }
                        : { background: 'rgba(255,255,255,0.07)', color: '#aaa1bd' }
                }
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-100">
                  {toolName(c.pick)} <span className="font-normal text-slate-500">s</span> {toolName(c.tension)}
                </div>
                <div className={`text-xs font-medium ${c.index < 1 ? 'text-emerald-300' : 'text-slate-400'}`}>{relWords(c.index)}</div>
                <div className="text-[11px] text-slate-500">
                  {c.times.length}× · průměr {formatTime(c.mean)} · nejlépe {formatTime(c.best)}
                  {c.dnf ? ` · ${c.dnf}× nedokončeno` : ''}
                </div>
              </div>
            </Card>
          ))}
          {combos.length > 3 && (
            <button className="w-full py-1 text-xs font-semibold text-brass-400" onClick={() => setShowAllCombos((v) => !v)}>
              {showAllCombos ? 'Zobrazit méně' : `Zobrazit další (${Math.min(8, combos.length) - 3})`}
            </button>
          )}
        </div>
      ) : (
        <Card className="px-4 py-4 text-sm text-slate-500">Zatím bez dat.</Card>
      )}

      {/* Locks ranking */}
      <SectionTitle sub="Kde se cítíš jistě a co tě ještě potrápí">Zámky</SectionTitle>
      <div className="space-y-3">
        <LockGroup tone="comfort" title="Pohodové" items={comfort} metric={(r) => `průměr ${formatTime(r.meanT)}`} />
        <LockGroup
          tone="nemesis"
          title="Tvoje nemesis"
          items={nemesis}
          metric={(r) => (r.dnfRate > 0 ? `průměr ${formatTime(r.meanT)} · ${Math.round(r.dnfRate * 100)} % nedokončeno` : `průměr ${formatTime(r.meanT)}`)}
          action={(r) => (
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setTimerConfig({ lockId: r.lock.id });
                navigate('timer');
              }}
            >
              Trénovat
            </Button>
          )}
        />
      </div>

      {/* Games */}
      <SectionTitle>Simulátor a hry</SectionTitle>
      <ListGroup>
        <ListRow icon="lock" color={IOS.purple} title="Otevřeno v simulátoru" sub={sims.length ? `nejlépe ${formatTime(Math.min(...sims.map((s) => s.time ?? Infinity)))}` : undefined} value={`${sims.length}×`} />
        <ListRow icon="help" color={IOS.teal} title="Rekord v kvízu" value={quizBest ? `${quizBest} b.` : '—'} />
        <ListRow icon="flag" color={IOS.red} title="Gauntlet" sub={gauntletPb ? `${gauntletPb.difficulty} · hodnocení ${gauntletPb.rank}` : 'na reálných zámcích'} value={formatTime(gauntletPb?.time)} last />
      </ListGroup>
        </>
      )}
    </div>
  );
}

type Tag = { icon: IconName; color: string; label: string; value: string; sub: string; belt?: Belt };

/** Personal records as metal key tags hanging from rails, two per rail. */
function KeyRail({ tags }: { tags: Tag[] }) {
  const rows: Tag[][] = [];
  for (let i = 0; i < tags.length; i += 2) rows.push(tags.slice(i, i + 2));
  return (
    <div className="space-y-4 pt-1">
      {rows.map((row, r) => (
        <div key={r} className="relative">
          <div className="absolute inset-x-2 top-[3px] h-[7px] rounded-full bg-gradient-to-b from-[#e9edf3] via-[#b8c0cd] to-[#7d8594] shadow-[0_1px_0_rgba(23,24,28,0.2)]" />
          <div className="grid grid-cols-2 gap-3 px-1">
            {row.map((t, k) => (
              <KeyTag key={t.label} tag={t} swing={(r * 2 + k) % 2 ? 1 : -1} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function KeyTag({ tag: t, swing }: { tag: Tag; swing: number }) {
  return (
    // swings once on its ring and settles (CSS, compositor-only)
    <div className={`hang relative flex flex-col items-center pt-0.5 ${swing > 0 ? '' : 'hang-l'}`} style={{ transformOrigin: '50% 6px' }}>
      {/* split ring round the rail */}
      <span className="relative z-10 h-6 w-6 rounded-full border-2 border-[#9aa2b1] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" />
      <div
        className="relative -mt-2 w-full rounded-[10px] rounded-t-[18px] border px-3 pb-3 pt-6 text-center"
        style={{
          background: 'var(--color-card)',
          borderColor: 'var(--color-edge)',
          boxShadow: `inset 0 3px 0 ${t.color}, 0 1px 2px rgba(23, 24, 28, 0.06)`,
        }}
      >
        {/* punched hole */}
        <span className="absolute left-1/2 top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-ink-950 shadow-[inset_0_2px_2px_rgba(23,24,28,0.35)]" />
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold uppercase tracking-wider" style={{ color: t.color }}>
          <Icon name={t.icon} size={13} strokeWidth={2.8} /> {t.label}
        </span>
        <div className="stamp mt-0.5 text-[24px] leading-tight text-slate-50">{t.value}</div>
        <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-400">
          {t.belt && <span className="h-2 w-2 shrink-0 rounded-full ring-1 ring-sep" style={{ background: beltOf(t.belt).color }} title={`${beltOf(t.belt).label} pás`} />}
          <span className="truncate">{t.sub}</span>
        </div>
      </div>
    </div>
  );
}

function RingLegend({ color, label, value, sub }: { color: string; label: string; value: string; sub: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] font-semibold" style={{ color }}>
        {label}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="font-mono text-[21px] font-bold leading-tight text-slate-50">{value}</span>
        <span className="truncate text-[13px] font-medium text-slate-400">{sub}</span>
      </div>
    </div>
  );
}

function LockChip({ active, belt, onClick, children }: { active: boolean; belt?: Belt; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`press mb-1 flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[14px] font-semibold ${
        active ? 'border-transparent bg-slate-50 text-ink-950' : 'border-edge bg-card text-slate-300'
      }`}
    >
      {belt && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-sep" style={{ background: beltOf(belt).color }} />}
      {children}
    </button>
  );
}

type Ranked = { lock: { id: string; brand: string; name: string; belt: Belt }; solves: SolveRecord[]; meanT: number; dnfRate: number };

function LockGroup<T extends Ranked>({
  tone,
  title,
  items,
  metric,
  action,
}: {
  tone: 'comfort' | 'nemesis';
  title: string;
  items: T[];
  metric: (r: T) => string;
  action?: (r: T) => ReactNode;
}) {
  return (
    <ListGroup>
      <div className="flex items-center gap-3 px-4 pb-1 pt-3">
        <IconTile icon={tone === 'comfort' ? 'check' : 'target'} color={tone === 'comfort' ? IOS.green : IOS.red} />
        <span className="font-display text-[19px] font-medium text-slate-50">{title}</span>
      </div>
      {items.length ? (
        items.map((r, i) => {
          const b = beltOf(r.lock.belt);
          return (
            <div key={r.lock.id} className="relative flex items-center gap-3 py-2.5 pl-[58px] pr-4">
              <span className="absolute left-[25px] h-3 w-3 rounded-full ring-1 ring-sep" style={{ background: b.color }} title={`${b.label} pás`} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-semibold text-slate-50">
                  {r.lock.brand} {r.lock.name}
                </div>
                <div className="text-[13px] font-medium text-slate-400">
                  {metric(r)} · {r.solves.length} {plural(r.solves.length, 'pokus', 'pokusy', 'pokusů')}
                </div>
              </div>
              {action?.(r)}
              {i < items.length - 1 && <span className="absolute bottom-0 left-[58px] right-0 h-px bg-sep" />}
            </div>
          );
        })
      ) : (
        <p className="px-4 pb-3 pl-[58px] text-[15px] font-medium text-slate-400">Zatím bez dat.</p>
      )}
    </ListGroup>
  );
}

/** "Na čem se zasekáváš" – counts problem tags from the last 60 days and links each to advice. */
function Struggles({ solves }: { solves: SolveRecord[] }) {
  const { navigate } = useStore();
  const since = Date.now() - 60 * DAY;
  const recent = solves.filter((s) => s.date >= since);
  const tagged = recent.filter((s) => s.tags?.length);
  // slowdown is measured against smooth ("hladce") attempts on the same lock, so an easy lock does not skew it
  const cleanByLock = new Map<string, number[]>();
  for (const s of tagged)
    if (s.tags!.includes('clean') && Number.isFinite(effectiveTime(s))) {
      const k = s.lockId ?? '-';
      cleanByLock.set(k, [...(cleanByLock.get(k) ?? []), effectiveTime(s)]);
    }
  const counts = new Map<string, { n: number; ratios: number[] }>();
  for (const s of tagged)
    for (const t of s.tags!) {
      const c = counts.get(t) ?? { n: 0, ratios: [] };
      c.n++;
      const ref = cleanByLock.get(s.lockId ?? '-');
      const e = effectiveTime(s);
      if (ref && Number.isFinite(e)) c.ratios.push(e / (median(ref) ?? e));
      counts.set(t, c);
    }
  const problems = SOLVE_TAGS.filter((t) => !t.good && !t.method && counts.has(t.id))
    .map((t) => ({ tag: t, ...counts.get(t.id)! }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
  if (!problems.length) {
    if (recent.length < 3) return null;
    return (
      <Card className="mt-3 flex items-start gap-3 p-4">
        <IconTile icon="note" color={IOS.gray} size={34} />
        <p className="text-[14px] text-slate-400">
          <b className="font-medium text-slate-100">Tip:</b> po pokusu klepni na štítek, co se dělo (false set, přemačknuté…). Tady pak uvidíš, na čem se nejčastěji zasekáváš, a rovnou rady, jak to spravit.
        </p>
      </Card>
    );
  }
  const max = problems[0].n;
  return (
    <Card className="mt-3 p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[19px] font-medium text-slate-50">Na čem se zasekáváš</span>
        <span className="text-[12px] font-medium text-slate-500">posledních 60 dní</span>
      </div>
      <div className="mt-3 space-y-3">
        {problems.map(({ tag, n, ratios }) => {
          const p = PROBLEMS.find((x) => x.id === tag.help);
          const r = (ratios.length >= 2 ? median(ratios) : null) ?? NaN;
          const slower = Number.isFinite(r) && r > 1.1 ? Math.round((r - 1) * 100) : NaN;
          return (
            <div key={tag.id}>
              <div className="flex items-center justify-between gap-2 text-[15px]">
                <span className="font-medium text-slate-100">{tag.label}</span>
                <span className="font-mono text-[13px] text-slate-400">
                  {n}× z {tagged.length}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sep">
                <div className="h-full rounded-full bg-brass-500" style={{ width: `${(n / max) * 100}%` }} />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[12px] text-slate-500">{Number.isFinite(slower) ? `pokus je pak typicky o ${slower} % delší než hladký na stejném zámku` : p?.short ?? ''}</span>
                {p && (
                  <button type="button" className="shrink-0 text-[13px] font-medium text-brass-500 hover:underline" onClick={() => navigate('library', { library: `help:${p.id}` })}>
                    Jak na to →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const METHOD_TEXT: Record<string, { title: string; with: string; without: string; tried: string }> = {
  band: { title: 'Gumička, nebo ruka?', with: 'S gumičkou', without: 's napínákem v ruce', tried: 's gumičkou' },
  scrub: { title: 'Drhnutí, nebo stavítko po stavítku?', with: 'Drhnutím', without: 'bez drhnutí', tried: 's drhnutím' },
};

/** Compares attempts done one way (rubber band, scrubbing…) with the rest, on the same locks. */
function MethodCompare({ solves, tag }: { solves: SolveRecord[]; tag: string }) {
  const txt = METHOD_TEXT[tag];
  const ok = solves.filter((s) => Number.isFinite(effectiveTime(s)));
  const marked = ok.filter((s) => s.tags?.includes(tag));
  if (!txt || !marked.length) return null;
  // only locks tried both ways count, so an easy lock does not decide it
  const byLock = new Map<string, { yes: number[]; no: number[] }>();
  for (const s of ok) {
    const k = s.lockId ?? '-';
    const e = byLock.get(k) ?? { yes: [], no: [] };
    (s.tags?.includes(tag) ? e.yes : e.no).push(effectiveTime(s));
    byLock.set(k, e);
  }
  const ratios: number[] = [];
  let nYes = 0;
  let nNo = 0;
  for (const e of byLock.values())
    if (e.yes.length >= 2 && e.no.length >= 2) {
      ratios.push(median(e.yes)! / median(e.no)!);
      nYes += e.yes.length;
      nNo += e.no.length;
    }
  const r = ratios.length ? median(ratios) : null;
  const pct = r != null ? Math.round(Math.abs(1 - r) * 100) : 0;
  const verdict =
    r == null
      ? `Zatím ${marked.length} ${plural(marked.length, 'pokus', 'pokusy', 'pokusů')} ${txt.tried}. Až budeš mít aspoň dva takové a dva jiné na stejném zámku, uvidíš tu, co ti jde rychleji.`
      : pct < 5
        ? `${txt.with} i ${txt.without} ti to jde zhruba stejně rychle.`
        : r < 1
          ? `${txt.with} otevíráš typicky o ${pct} % rychleji než ${txt.without}.`
          : `${txt.with} ti to trvá typicky o ${pct} % déle než ${txt.without}.`;
  return (
    <Card className="mt-3 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-[19px] font-medium text-slate-50">{txt.title}</span>
        {r != null && (
          <span className="shrink-0 font-mono text-[12px] text-slate-500">
            {nYes} : {nNo} pokusů
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[14px] text-slate-400">{verdict}</p>
    </Card>
  );
}
