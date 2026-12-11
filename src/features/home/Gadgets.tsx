import { useId, useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../../store/AppStore';
import { sound } from '../../lib/audio';
import { setHapticsEnabled, vibrate } from '../../lib/haptics';
import { effectiveTime } from '../../lib/stats';
import { formatDuration, plural } from '../../lib/format';
import { TIPS, tipIndexForToday } from '../../data/tips';
import { Loupe, type Peek } from './Loupe';

const DAY = 86_400_000;
const dayKey = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const MONTHS = ['LED', 'ÚNO', 'BŘE', 'DUB', 'KVĚ', 'ČVN', 'ČVC', 'SRP', 'ZÁŘ', 'ŘÍJ', 'LIS', 'PRO'];

/**
 * Little things standing on the desk, like the lamp: each one either flips a setting
 * (radio = sound, phone = vibration) or answers a question with one tap
 * (calendar = tip of the day, dice = which lock now, hourglass = weekly goal, mug = streak).
 */
export function DeskGadgets({ peek }: { peek: Record<string, Peek> }) {
  const { data, updateSettings, setTimerConfig, toast } = useStore();
  const s = data.settings;
  const [anim, setAnim] = useState<Record<string, number>>({});
  const bump = (k: string) => setAnim((a) => ({ ...a, [k]: (a[k] ?? 0) + 1 }));
  const [tipAt, setTipAt] = useState<number | null>(null);
  const [die, setDie] = useState(5);

  const week = useMemo(() => {
    const from = dayKey(Date.now()) - 6 * DAY;
    const ss = data.solves.filter((x) => x.date >= from);
    return {
      time: ss.reduce((acc, x) => acc + (Number.isFinite(effectiveTime(x)) ? effectiveTime(x) : x.time), 0),
      days: new Set(ss.map((x) => dayKey(x.date))).size,
    };
  }, [data.solves]);
  const goalMs = (s.weekGoalMin ?? 30) * 60_000;
  const goalDays = s.weekGoalDays ?? 3;

  const streak = useMemo(() => {
    const days = new Set(data.solves.map((x) => dayKey(x.date)));
    const today = dayKey(Date.now());
    let d = days.has(today) ? today : today - DAY;
    let n = 0;
    while (days.has(d)) {
      n++;
      d -= DAY;
    }
    return { n, today: days.has(today) };
  }, [data.solves]);

  const radio = () => {
    const on = !s.sound;
    updateSettings({ sound: on });
    bump('radio');
    if (on) {
      sound.setEnabled(true);
      sound.unlock();
      sound.achievement();
    }
  };

  const phone = () => {
    const on = !s.haptics;
    updateSettings({ haptics: on });
    bump('phone');
    if (on) {
      setHapticsEnabled(true);
      vibrate([30, 50, 30]);
    }
  };

  const calendar = () => {
    const i = tipAt == null ? tipIndexForToday() : (tipAt + 1) % TIPS.length;
    setTipAt(i);
    bump('cal');
    const t = TIPS[i];
    toast({ icon: 'calendar', title: `${tipAt == null ? 'Tip dne' : 'Další tip'}: ${t.title}`, body: t.body, ms: 9000 });
  };

  const roll = () => {
    bump('dice');
    const locks = data.locks;
    if (locks.length < 2) {
      toast({ icon: 'lock', title: 'Na kostku potřebuješ aspoň 2 zámky', body: 'Přidej je ve Výbavě a kostka ti vybere, na čem trénovat.' });
      return;
    }
    // locks you practise less come up more often
    const tries = new Map<string, number>();
    data.solves.forEach((x) => x.lockId && tries.set(x.lockId, (tries.get(x.lockId) ?? 0) + 1));
    const pool = locks.filter((l) => l.id !== data.timerConfig.lockId);
    const w = pool.map((l) => 1 / (1 + (tries.get(l.id) ?? 0)));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    let pick = pool[0];
    for (let i = 0; i < pool.length; i++) {
      r -= w[i];
      if (r <= 0) {
        pick = pool[i];
        break;
      }
    }
    const face = 1 + Math.floor(Math.random() * 6);
    [0, 90, 200, 330].forEach((t, i) => window.setTimeout(() => sound.pinSet(0.5 - i * 0.08), t));
    window.setTimeout(() => {
      setDie(face);
      setTimerConfig({ lockId: pick.id });
      toast({ icon: 'lock', title: `Padla ${face}: ${`${pick.brand} ${pick.name}`.trim()}`, body: 'Už je upnutý ve svěráku. Klepni na svěrák a změř čas.', tone: 'brass' });
    }, 650);
  };

  const hourglass = () => {
    bump('glass');
    const left = goalMs - week.time;
    toast({
      icon: 'timer',
      title: `Tento týden ${formatDuration(week.time)} z ${formatDuration(goalMs)}`,
      body:
        left <= 0
          ? `Cíl splněn. Trénoval jsi ${week.days} ${plural(week.days, 'den', 'dny', 'dní')} z ${goalDays}.`
          : `Chybí ${formatDuration(left)} · ${week.days} z ${goalDays} ${plural(goalDays, 'dne', 'dnů', 'dnů')} s tréninkem. Cíl změníš ve Statistikách.`,
    });
  };

  const mug = () => {
    bump('mug');
    const { n, today } = streak;
    toast(
      today
        ? { icon: 'flame', title: `Série ${n} ${plural(n, 'den', 'dny', 'dní')}`, body: 'Dnes máš hotovo. Káva si zaslouží chvilku klidu.', tone: 'ok' }
        : n
          ? { icon: 'flame', title: `Série ${n} ${plural(n, 'den', 'dny', 'dní')} visí na vlásku`, body: 'Stačí dnes jeden změřený pokus a série pokračuje.', tone: 'brass' }
          : { icon: 'flame', title: 'Hrnek je zatím prázdný', body: 'Jeden pokus denně a série začne růst. Hrnek se pak naplní.' },
    );
  };

  const pTime = Math.min(1, week.time / goalMs);
  const now = new Date();

  return (
    <div className="[grid-area:tray] flex items-end justify-between gap-0.5 wide:justify-center wide:gap-6" role="group" aria-label="Vychytávky na stole">
      <Loupe peek={peek} caption="lupa" />
      <Gadget caption="zvuk" peek={`Rádio|Zvuk je ${s.sound ? 'zapnutý' : 'vypnutý'}. Pusť a přepneš ho.`} label={s.sound ? 'Rádio: zvuk zapnutý, klepnutím vypneš' : 'Rádio: zvuk vypnutý, klepnutím zapneš'} pressed={s.sound} onClick={radio} anim={anim.radio} cls="g-wobble">
        <Radio on={s.sound} />
      </Gadget>
      <Gadget caption="vibrace" peek={`Mobil|Vibrace jsou ${s.haptics ? 'zapnuté' : 'vypnuté'}. Pusť a přepneš je.`} label={s.haptics ? 'Mobil: vibrace zapnuté, klepnutím vypneš' : 'Mobil: vibrace vypnuté, klepnutím zapneš'} pressed={s.haptics} onClick={phone} anim={anim.phone} cls="g-shake">
        <Phone on={s.haptics} />
      </Gadget>
      <Gadget caption="tip dne" peek="Kalendář|Tip dne na trénink" label="Kalendář: tip dne" onClick={calendar} anim={anim.cal} cls="g-flip">
        <Calendar day={now.getDate()} month={MONTHS[now.getMonth()]} />
      </Gadget>
      <Gadget caption="kostka" peek="Kostka|Vybere zámek, na kterém teď trénovat" label="Kostka: vyber náhodný zámek na trénink" onClick={roll} anim={anim.dice} cls="g-roll">
        <Die face={die} />
      </Gadget>
      <Gadget caption="cíl" peek={`Týdenní cíl|${formatDuration(week.time)} z ${formatDuration(goalMs)}`} label={`Přesýpací hodiny: týdenní cíl, splněno ${Math.round(pTime * 100)} %`} onClick={hourglass} anim={anim.glass} cls="g-wobble">
        <Hourglass p={pTime} />
      </Gadget>
      <Gadget caption="série" peek={`Hrnek|Série ${streak.n} ${plural(streak.n, 'den', 'dny', 'dní')}`} label={`Hrnek: série ${streak.n} ${plural(streak.n, 'den', 'dny', 'dní')}`} onClick={mug} anim={anim.mug} cls="g-wobble">
        <Mug streak={streak.n} full={streak.today} />
      </Gadget>
    </div>
  );
}

function Gadget({ caption, label, peek, pressed, onClick, anim, cls, children }: { caption: string; label: string; peek: string; pressed?: boolean; onClick: () => void; anim?: number; cls: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      data-peek={peek}
      className="desk-item flex min-w-0 max-w-[56px] flex-1 flex-col items-center gap-0.5 rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-[var(--tint-soft)] wide:max-w-[64px]"
    >
      {/* remounting on every tap replays the little animation */}
      <span key={anim ?? 0} className={`relative block aspect-[48/46] w-full max-w-[48px] ${anim ? cls : ''}`}>
        {children}
      </span>
      <span className="font-hand text-[15px] leading-none text-[var(--wood-ink)]">{caption}</span>
    </button>
  );
}

const Shadow = () => <ellipse cx="24" cy="42.5" rx="17" ry="2.2" fill="rgba(0,0,0,0.2)" />;

function Radio({ on }: { on: boolean }) {
  return (
    <>
      <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <Shadow />
        <path d="M33 14L42 3" stroke="#9aa3b2" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="42" cy="3" r="1.7" fill="#c9d1dd" />
        <rect x="4" y="14" width="40" height="28" rx="6" fill="#6b4a33" />
        <rect x="4" y="14" width="40" height="5" rx="3" fill="#7d5a3f" />
        <rect x="7.5" y="19" width="19" height="20" rx="3.5" fill="#2a2016" />
        {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={11 + c * 4} cy={23 + r * 4} r="1.1" fill="#8a6a4a" />))}
        <circle cx="35.5" cy="25" r="5.5" fill={on ? '#f0c45a' : '#5b6372'} />
        <circle cx="35.5" cy="25" r="5.5" fill="none" stroke="#17181c" strokeOpacity="0.3" />
        <path d="M35.5 25L35.5 20.5" stroke="#17181c" strokeOpacity="0.6" strokeWidth="1.3" strokeLinecap="round" transform={on ? 'rotate(50 35.5 25)' : 'rotate(-40 35.5 25)'} />
        <rect x="30" y="33" width="11" height="3.5" rx="1.75" fill="#c9a36b" />
      </svg>
      {on && (
        <svg viewBox="0 0 48 46" className="g-wave absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <path d="M1 10a8 8 0 0 1 8-6" fill="none" stroke="#f0c45a" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M-3 9a13 13 0 0 1 12-10" fill="none" stroke="#f0c45a" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </svg>
      )}
    </>
  );
}

function Phone({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <Shadow />
      <g transform="rotate(-8 24 24)">
        <rect x="14" y="3" width="21" height="38" rx="4.5" fill="#1f2125" />
        <rect x="16" y="6.5" width="17" height="30" rx="2.5" fill={on ? '#2f4f9e' : '#33363d'} />
        <rect x="21.5" y="4.3" width="6" height="1.2" rx="0.6" fill="#3a3d44" />
        {/* vibration glyph */}
        <rect x="21.5" y="15" width="6" height="11" rx="1.4" fill="none" stroke={on ? '#e8eefc' : '#7d8594'} strokeWidth="1.4" />
        <path d="M18.5 17v7M30.5 17v7" stroke={on ? '#e8eefc' : '#7d8594'} strokeWidth="1.4" strokeLinecap="round" />
        {!on && <path d="M17 31L32 10" stroke="#d24545" strokeWidth="1.6" strokeLinecap="round" />}
      </g>
    </svg>
  );
}

function Calendar({ day, month }: { day: number; month: string }) {
  return (
    <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <Shadow />
      <path d="M8 40L10 12H38L40 40Z" fill="#8a5a34" />
      <g className="g-sheet">
        <rect x="8" y="9" width="32" height="31" rx="3" fill="#f5f1e8" />
        <path d="M8 12a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v6H8z" fill="#bf3d60" />
        <text x="24" y="16.6" textAnchor="middle" fontSize="6.4" fontWeight="600" fill="#fff" fontFamily="Space Grotesk Variable, sans-serif" letterSpacing="0.5">
          {month}
        </text>
        <text x="24" y="35.5" textAnchor="middle" fontSize="15" fontWeight="600" fill="#17181c" fontFamily="Space Grotesk Variable, sans-serif">
          {day}
        </text>
      </g>
      <rect x="15" y="6" width="2.4" height="6" rx="1.2" fill="#5b6372" />
      <rect x="30.6" y="6" width="2.4" height="6" rx="1.2" fill="#5b6372" />
    </svg>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[24, 24]],
  2: [[17, 17], [31, 31]],
  3: [[17, 17], [24, 24], [31, 31]],
  4: [[17, 17], [31, 17], [17, 31], [31, 31]],
  5: [[17, 17], [31, 17], [24, 24], [17, 31], [31, 31]],
  6: [[17, 16], [31, 16], [17, 24], [31, 24], [17, 32], [31, 32]],
};

function Die({ face }: { face: number }) {
  return (
    <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <Shadow />
      <g transform="rotate(-10 24 24)">
        <rect x="9" y="11" width="30" height="30" rx="7" fill="#d8d2c4" />
        <rect x="9" y="9" width="30" height="30" rx="7" fill="#f7f5f0" />
        {PIPS[face].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.7" fill={face === 1 ? '#bf3d60' : '#17181c'} />
        ))}
      </g>
    </svg>
  );
}

function Hourglass({ p }: { p: number }) {
  const id = useId();
  const glass = 'M15 8H33C33 16 26.5 19 25.2 22.5C26.5 26 33 29 33 37H15C15 29 21.5 26 22.8 22.5C21.5 19 15 16 15 8Z';
  const top = 13.5 * (1 - p);
  const bottom = 13.5 * p;
  return (
    <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <Shadow />
      <defs>
        <clipPath id={id}>
          <path d={glass} />
        </clipPath>
      </defs>
      <path d={glass} fill="rgba(220,235,245,0.45)" />
      <g clipPath={`url(#${id})`}>
        <rect x="10" y={22.5 - top} width="28" height={top} fill="#e2a92a" />
        <path d={`M10 37V${37 - bottom}Q24 ${37 - bottom - 4} 38 ${37 - bottom}V37Z`} fill="#e2a92a" />
        {p > 0 && p < 1 && <rect x="23.4" y="22" width="1.2" height={15 - bottom} fill="#e2a92a" />}
      </g>
      <path d={glass} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
      <rect x="10" y="4" width="28" height="4.5" rx="1.5" fill="#8a5a34" />
      <rect x="10" y="36.5" width="28" height="4.5" rx="1.5" fill="#8a5a34" />
      <rect x="11" y="8" width="2.4" height="29" fill="#6b4a33" />
      <rect x="34.6" y="8" width="2.4" height="29" fill="#6b4a33" />
    </svg>
  );
}

function Mug({ streak, full }: { streak: number; full: boolean }) {
  return (
    <>
      <svg viewBox="0 0 48 46" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <Shadow />
        <path d="M34 19h3.5a5.5 5.5 0 0 1 0 11H34" fill="none" stroke="#e9e3d8" strokeWidth="3.4" />
        <path d="M9 14h26v22a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" fill="#efe9de" />
        <ellipse cx="22" cy="14" rx="13" ry="3" fill={full ? '#5a3a24' : '#d6cfc2'} />
        <rect x="9" y="22" width="26" height="3" fill="#bf3d60" opacity="0.85" />
        <text x="22" y="36.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#17181c" fontFamily="JetBrains Mono Variable, monospace">
          {streak}
        </text>
      </svg>
      {full && (
        <span className="pointer-events-none absolute -top-2 left-[12px] flex gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="g-steam block h-3 w-[3px] rounded-full bg-white/70" style={{ animationDelay: `${i * 0.6}s` }} />
          ))}
        </span>
      )}
    </>
  );
}
