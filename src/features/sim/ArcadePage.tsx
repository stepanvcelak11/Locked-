import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useStore, type ArcadeView } from '../../store/AppStore';
import { useBackLayer } from '../../lib/backstack';
import { GroupLabel, IconTile, PageHeader, BackButton } from '../../components/ui';
import { Icon, type IconName } from '../../components/Icon';
import { IOS } from '../../lib/colors';
import { BADGES } from '../../lib/badges';
import { dailyDrills } from './Drills';
import { todayKey } from '../../lib/random';
import { SimulatorPanel } from './SimulatorPanel';
import { QuizGame } from './QuizGame';
import { Gauntlet } from './Gauntlet';
import { Drills } from './Drills';
import { Badges } from './Badges';

const MODES: { id: ArcadeView; title: string; desc: string; icon: IconName; color: string }[] = [
  { id: 'simulator', title: 'Simulátor', desc: 'Virtuální zámek, který otevřeš prstem', icon: 'gamepad', color: '#9f45d6' },
  { id: 'drills', title: 'Denní cvičení', desc: 'Tři krátké úkoly na každý den', icon: 'calendar', color: IOS.orange },
  { id: 'quiz', title: 'Poznávačka', desc: 'Kvíz: nástroje, stavítka a pojmy', icon: 'search', color: IOS.blue },
  { id: 'gauntlet', title: 'Výzva na čas', desc: 'Tři zámky po sobě, každá vteřina se počítá', icon: 'flag', color: IOS.red },
  { id: 'badges', title: 'Odznaky', desc: 'Co už máš za sebou', icon: 'medal', color: '#e0a800' },
];

export function ArcadePage() {
  const { intent, data } = useStore();
  const [view, setView] = useState<ArcadeView | null>(null);
  useBackLayer(view !== null, () => setView(null));

  useEffect(() => {
    if (intent?.tab === 'arcade' && intent.root) setView(null);
    else if (intent?.tab === 'arcade' && intent.arcade) setView(intent.arcade);
  }, [intent]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  const cur = MODES.find((m) => m.id === view);

  if (!cur) {
    const today = dailyDrills();
    const doneToday = today.filter((d) => (data.drills[todayKey()] ?? []).includes(d.id)).length;
    const earned = BADGES.filter((b) => data.badges[b.id]).length;
    const sim = MODES[0];
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <PageHeader title="Trénink" subtitle="Cvič i bez zámku v ruce" />

        {/* The one thing a newcomer should try first */}
        <button
          type="button"
          onClick={() => setView('simulator')}
          className="press relative block w-full overflow-hidden rounded-[28px] p-5 text-left text-white shadow-[0_6px_0_#4b23a8] active:shadow-[0_2px_0_#4b23a8]"
          style={{ background: 'linear-gradient(140deg, #b56cff 0%, #8b45f0 55%, #6a3ae0 100%)' }}
        >
          <SimArt />
          <span aria-hidden="true" className="absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
          <span className="relative inline-flex items-center gap-1 rounded-full bg-[#ffd23f] px-2.5 py-0.5 text-[12px] font-extrabold text-[#5a3a00] shadow-[0_2px_0_#c99a00]">
            <Icon name="star" size={12} strokeWidth={2.8} /> Začni tady
          </span>
          <span className="relative mt-3 block font-display text-[32px] font-bold leading-tight">{sim.title}</span>
          <span className="relative mt-1 block max-w-[60%] text-[15px] font-semibold text-white/90">{sim.desc}. Uvidíš dovnitř, jak stavítka fungují.</span>
          <span className="relative mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 font-display text-[17px] font-semibold text-[#7b3fe4] shadow-[0_4px_0_rgba(27,21,51,0.25)]">
            <Icon name="play" size={16} strokeWidth={2.6} /> Hrát
          </span>
        </button>

        <GroupLabel>Další hry</GroupLabel>
        <div className="grid grid-cols-2 gap-3 wide:grid-cols-4">
          {MODES.slice(1).map((m) => {
            const badge = m.id === 'drills' ? `${doneToday}/${today.length}` : m.id === 'badges' ? `${earned}/${BADGES.length}` : null;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setView(m.id)}
                className="press relative flex min-h-[150px] flex-col items-start overflow-hidden rounded-[24px] p-3.5 text-left text-white"
                style={{ background: `linear-gradient(150deg, color-mix(in srgb, ${m.color} 82%, #fff), ${m.color})`, boxShadow: `0 5px 0 color-mix(in srgb, ${m.color} 62%, #1b1533)` }}
              >
                <span aria-hidden="true" className="absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-white/15" />
                <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/25">
                  <Icon name={m.icon} size={24} strokeWidth={2.4} />
                </span>
                {badge && <span className="absolute right-3 top-3 rounded-full bg-white/25 px-2 py-0.5 text-[13px] font-extrabold">{badge}</span>}
                <span className="mt-auto pt-4 font-display text-[19px] font-semibold leading-tight">{m.title}</span>
                <span className="mt-0.5 line-clamp-2 text-[12px] font-bold leading-snug text-white/85">{m.desc}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div key={cur.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <BackButton label="Trénink" onClick={() => setView(null)} />
      <div className="mb-4 flex items-center gap-3 px-1">
        <IconTile icon={cur.icon} color={cur.color} size={52} />
        <h1 className="font-display text-[32px] font-bold leading-tight text-slate-50">{cur.title}</h1>
      </div>
      {cur.id === 'simulator' && <SimulatorPanel />}
      {cur.id === 'quiz' && <QuizGame />}
      {cur.id === 'gauntlet' && <Gauntlet />}
      {cur.id === 'drills' && <Drills />}
      {cur.id === 'badges' && <Badges />}
    </motion.div>
  );
}

/** Pins-in-a-cylinder motif for the hero card. */
function SimArt() {
  return (
    <svg viewBox="0 0 120 120" className="pointer-events-none absolute -right-3 top-1/2 h-36 w-36 -translate-y-1/2 opacity-95" aria-hidden="true">
      <rect x="14" y="18" width="92" height="84" rx="16" fill="rgba(255,255,255,0.16)" />
      <rect x="14" y="64" width="92" height="38" rx="0" fill="rgba(255,255,255,0.12)" />
      <line x1="14" x2="106" y1="62" y2="62" stroke="#ffd66b" strokeWidth="2.5" strokeDasharray="5 4" />
      {[30, 50, 70, 90].map((x, i) => {
        const lift = [6, 0, 10, 3][i];
        return (
          <g key={x}>
            <path d={`M${x - 5} 24 l10 4 -10 4 10 4 -10 4`} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" />
            <rect x={x - 6} y={44 - lift} width="12" height="18" rx="3" fill="#e9e9f2" />
            <path d={`M${x - 6} ${63 - lift}h12v14l-6 6-6-6z`} fill="#ffcf5a" />
          </g>
        );
      })}
    </svg>
  );
}
