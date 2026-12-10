import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../../store/AppStore';
import { useBackLayer } from '../../lib/backstack';
import { BeltBadge, Button, Card, Chip, GroupLabel, IconTile, ListGroup, ListRow, PageHeader, SectionTitle, Segmented, SelectRow, BackButton } from '../../components/ui';
import { Icon, isIconName, type IconName } from '../../components/Icon';
import { BELTS } from '../../data/labels';
import { ETHICS, GLOSSARY, LAW_CZ, LAW_SOURCES, LAW_UPDATED, LAW_WORLD, LOCK_TYPES, SECURITY_PINS, TOOL_GUIDE, type LawSection, type ToolGuide } from '../../data/library';
import { COMPAT, EXTRA_TOOLS, LOCK_KINDS, fitOf, type Fit } from '../../data/compat';
import { ToolArt, ToolMotionDemo } from '../../components/svg/ToolArt';
import { Cutaway, GlossaryArt, PinProfile, P } from '../../components/svg/Diagrams';
import { BindingOrderDemo, ShearLineDemo } from './PhysicsDemos';
import { DropScene, EXPLAINERS, GapsScene, LockThumb, LoopFigure, OversetScene, PICK, PinPicking, PinRaking, SceneCard, TensionScene, WRENCH } from '../../components/svg/LockExplainers';
import { PROBLEMS, type Problem, type ProblemAnim } from '../../data/troubleshoot';
import { IOS } from '../../lib/colors';
import { GUIDES, type Guide } from '../../data/guides';
import type { Mechanism, PinType, ToolProfile } from '../../types';

type Section = 'hookrake' | 'physics' | 'types' | 'security' | 'tools' | 'compat' | 'belts' | 'ethics' | 'glossary';

const SECTIONS: { id: Section; title: string; desc: string; icon: IconName; color: string }[] = [
  { id: 'physics', title: 'Jak funguje zámek', desc: 'Střižná rovina a proč stavítka tuhnou', icon: 'target', color: IOS.orange },
  { id: 'tools', title: 'Nástroje', desc: 'Planžety, hrábě, napínáky s animací', icon: 'pick', color: IOS.green },
  { id: 'compat', title: 'Co na co?', desc: 'Který nástroj na jaký zámek', icon: 'grid', color: IOS.teal },
  { id: 'hookrake', title: 'Hák, nebo hrábě?', desc: 'Rychlost proti kontrole – kdy co použít', icon: 'sliders', color: IOS.purple },
  { id: 'types', title: 'Typy zámků', desc: 'Stavítkové, lamelové, diskové…', icon: 'lock', color: IOS.blue },
  { id: 'security', title: 'Bezpečnostní stavítka', desc: 'Spool, serrated, mushroom, T-pin', icon: 'pin', color: IOS.red },
  { id: 'belts', title: 'Pásy obtížnosti', desc: 'Žebříček zámků od bílé po černou', icon: 'trophy', color: '#d4a017' },
  { id: 'glossary', title: 'Slovník pojmů', desc: '22 pojmů s obrázkem', icon: 'book', color: IOS.gray },
  { id: 'ethics', title: 'Pravidla a zákony', desc: 'Co smíš, co ne a proč', icon: 'shield', color: IOS.indigo },
];

/** The beginner path: a mix of sections and step-by-step guides, in reading order. */
const PATH: { ref: string; title: string; sub: string }[] = [
  { ref: 'ethics', title: 'Pravidla a zákony', sub: '2 minuty, než vůbec začneš' },
  { ref: 'physics', title: 'Jak funguje zámek', sub: 'Proč se dá otevřít bez klíče' },
  { ref: 'tools', title: 'Nástroje', sub: 'Co je planžeta a co napínák' },
  { ref: 'g:first-open', title: 'Tvoje první otevření', sub: 'Návod krok za krokem' },
  { ref: 'g:tension', title: 'Správné napětí', sub: 'Nejdůležitější dovednost' },
  { ref: 'g:spools', title: 'Spool a falešné otevření', sub: 'První bezpečnostní stavítka' },
];

type LibTab = 'start' | 'guides' | 'manual' | 'help';
const LIB_TABS: { id: LibTab; label: string }[] = [
  { id: 'start', label: 'Začátek' },
  { id: 'guides', label: 'Postupy' },
  { id: 'manual', label: 'Příručka' },
  { id: 'help', label: 'Pomoc' },
];

const DONE_KEY = 'locked.read';
function loadDone(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function EncyclopediaPage() {
  const { intent, consumeIntent } = useStore();
  const [section, setSection] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>(loadDone);
  // Back closes a guide or a problem before it leaves Návody
  useBackLayer(section !== null, () => setSection(null));
  // the index is split into four short tabs, so nothing needs long scrolling
  const [libTab, setLibTabState] = useState<LibTab>(() => {
    const saved = sessionStorage.getItem('locked.libtab') as LibTab | null;
    if (saved && LIB_TABS.some((t) => t.id === saved)) return saved;
    return PATH.every((p) => loadDone().includes(p.ref)) ? 'guides' : 'start';
  });
  const setLibTab = (t: LibTab) => {
    setLibTabState(t);
    try {
      sessionStorage.setItem('locked.libtab', t);
    } catch {
      /* private mode */
    }
  };

  const markDone = (ref: string) =>
    setDone((d) => {
      if (d.includes(ref)) return d;
      const next = [...d, ref];
      try {
        localStorage.setItem(DONE_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });

  const glossaryQuery = useRef('');
  useEffect(() => {
    if (intent?.tab === 'library' && (intent.library || intent.root)) {
      if (intent.library === 'help') {
        setSection(null);
        setLibTab('help');
      } else if (intent.library?.startsWith('glossary:')) {
        glossaryQuery.current = intent.library.slice(9);
        setSection('glossary');
      } else setSection(intent.root ? null : intent.library!);
      consumeIntent();
    }
  }, [intent, consumeIntent]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (section && !section.startsWith('g:') && !section.startsWith('help')) markDone(section);
  }, [section]);

  const guide = section?.startsWith('g:') ? GUIDES.find((g) => g.id === section.slice(2)) : undefined;
  const cur = SECTIONS.find((s) => s.id === section);

  if (guide) return <GuideView guide={guide} onBack={() => setSection(null)} onDone={() => markDone(`g:${guide.id}`)} />;
  if (section === 'help') return <HelpIndex onBack={() => setSection(null)} onOpen={(id) => setSection(`help:${id}`)} />;
  const problem = section?.startsWith('help:') ? PROBLEMS.find((p) => p.id === section.slice(5)) : undefined;
  if (problem) return <ProblemView problem={problem} onBack={() => setSection(null)} onGuide={(id) => setSection(`g:${id}`)} />;

  if (!cur) {
    const doneCount = PATH.filter((p) => done.includes(p.ref)).length;
    const next = PATH.find((p) => !done.includes(p.ref));
    return (
      <motion.div key="index" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <PageHeader title="Návody" subtitle="Od úplných začátků po bezpečnostní stavítka" />
        <Segmented<LibTab> className="mb-4" value={libTab} onChange={setLibTab} options={LIB_TABS} />

        {/* Beginner path: a little trail of stops */}
        {libTab === 'start' && (
        <div className="paper relative rounded-[14px] shadow-[0_1px_0_rgba(23,24,28,0.18)]">
          <span className="tape -top-2.5 left-8 rotate-[-6deg]" />
          <span className="tape -top-2 right-6 rotate-[5deg]" style={{ width: 56 }} />
          <div className="flex items-center gap-3 pb-1 pl-10 pr-4 pt-5">
            <span className="min-w-0 flex-1">
              <span className="block font-hand text-[34px] font-semibold leading-none text-slate-50">Začni tady</span>
              <span className="block text-[13px] font-medium text-slate-400">6 zastávek od nuly k prvnímu otevření</span>
            </span>
            <span className="rounded-full bg-brass-500 px-3 py-1 font-display text-[15px] font-medium text-white shadow-[0_1px_0_var(--tint-shade)]">
              {doneCount}/{PATH.length}
            </span>
          </div>
          <div className="relative pb-3 pl-8 pr-3 pt-1">
            {/* the trail */}
            <span aria-hidden="true" className="absolute bottom-9 left-[62px] top-6 w-[4px] rounded-full bg-[repeating-linear-gradient(180deg,var(--color-fill-strong)_0_8px,transparent_8px_14px)]" />
            {PATH.map((p, i) => {
              const isDone = done.includes(p.ref);
              const isNext = next?.ref === p.ref;
              return (
                <button
                  key={p.ref}
                  type="button"
                  onClick={() => setSection(p.ref)}
                  className={`press relative mt-1.5 flex w-full items-center gap-3 rounded-[12px] px-2 py-2 text-left ${isNext ? 'bg-[var(--tint-soft)]' : 'active:bg-fill'}`}
                >
                  <span
                    className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-[18px] font-medium ${
                      isDone ? 'bg-ok text-white shadow-[0_1px_0_#14883f]' : isNext ? 'bg-brass-500 text-white shadow-[0_1px_0_var(--tint-shade)]' : 'border border-edge bg-card text-slate-400 shadow-[0_1px_0_var(--color-edge)]'
                    }`}
                  >
                    {isDone ? <Icon name="check" size={20} strokeWidth={3.2} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[16px] font-semibold leading-snug ${isDone ? 'text-slate-400' : 'text-slate-50'}`}>{p.title}</span>
                    <span className="block text-[13px] font-medium text-slate-400">{p.sub}</span>
                  </span>
                  {isNext ? (
                    <span className="font-hand text-[21px] font-semibold leading-none text-[#e5383b]">← tímhle!</span>
                  ) : (
                    <Icon name="chevronRight" size={18} strokeWidth={3} className="shrink-0 text-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        )}

        {libTab === 'help' && (
          <ListGroup>
            {PROBLEMS.map((p, k) => (
              <ListRow key={p.id} icon={p.icon} color={p.color} title={p.title} onClick={() => setSection(`help:${p.id}`)} last={k === PROBLEMS.length - 1} />
            ))}
          </ListGroup>
        )}

        {libTab === 'guides' && (
        <div className="grid grid-cols-2 gap-3 wide:grid-cols-3">
          {GUIDES.map((g, gi) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSection(`g:${g.id}`)}
              className="paper press relative mb-1.5 flex min-h-[150px] flex-col overflow-hidden rounded-[6px] p-3.5 text-left shadow-[0_6px_14px_-8px_rgba(23,24,28,0.45)]"
              style={{ rotate: `${gi % 2 ? 0.8 : -0.8}deg`, marginTop: 10 }}
            >
              <span aria-hidden="true" className="tape left-1/2 top-0 -translate-x-1/2" style={{ width: 54, height: 14 }} />
              <span className="flex h-11 w-11 items-center justify-center rounded-[10px] text-white" style={{ background: g.color }}>
                <Icon name={g.icon} size={24} strokeWidth={2.4} />
              </span>
              <span className="mt-6 font-display text-[19px] font-medium leading-tight text-slate-50">{g.title}</span>
              <span className="mt-1 text-[12px] font-medium text-slate-400">
                {g.steps.length} kroků · {g.minutes} min
              </span>
              {done.includes(`g:${g.id}`) && (
                <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-ok text-white">
                  <Icon name="check" size={14} strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>

        )}

        {libTab === 'manual' && (
        <div className="grid grid-cols-2 gap-2.5 wide:grid-cols-3">
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSection(sec.id)}
              className="card press relative flex min-h-[112px] flex-col items-start p-3 text-left active:shadow-none"
            >
              <IconTile icon={sec.icon} color={sec.color} size={42} />
              <span className="mt-2.5 font-display text-[17px] font-medium leading-tight text-slate-50">{sec.title}</span>
              <span className="mt-0.5 line-clamp-2 text-[12px] font-medium leading-snug text-slate-400">{sec.desc}</span>
              {done.includes(sec.id) && (
                <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-ok text-white" aria-label="přečteno">
                  <Icon name="check" size={13} strokeWidth={3.2} />
                </span>
              )}
            </button>
          ))}
        </div>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div key={cur.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <BackTo label="Návody" onClick={() => setSection(null)} />
      <div className="mb-5 flex items-center gap-3 px-1">
        <IconTile icon={cur.icon} color={cur.color} size={52} />
        <h1 className="font-display text-[32px] font-semibold leading-tight text-slate-50">{cur.title}</h1>
      </div>
      {cur.id === 'hookrake' && <HookVsRake />}
      {cur.id === 'physics' && <Physics />}
      {cur.id === 'types' && <LockTypes />}
      {cur.id === 'security' && <SecurityPins />}
      {cur.id === 'tools' && <ToolsCatalog />}
      {cur.id === 'compat' && <Compat />}
      {cur.id === 'belts' && <Belts />}
      {cur.id === 'ethics' && <Ethics />}
      {cur.id === 'glossary' && <Glossary initial={glossaryQuery.current} />}
    </motion.div>
  );
}

/* ───────────────────────── Hák, nebo hrábě? ───────────────────────── */

const HR_ROWS: { k: string; hook: string; rake: string; win: 'hook' | 'rake' | 'tie' }[] = [
  { k: 'Rychlost', hook: 'pomalejší, stavítko po stavítku', rake: 'levný zámek za pár vteřin', win: 'rake' },
  { k: 'Na začátek', hook: 'chce cit a trpělivost', rake: 'stačí lehké napětí a pohyb', win: 'rake' },
  { k: 'Lamelové zámky', hook: 'jde, ale zdlouhavě', rake: 'ideální – velké vůle', win: 'rake' },
  { k: 'Bezpečnostní stavítka', hook: 'zvládne spool i serrated', rake: 'skončí ve falešném otevření', win: 'hook' },
  { k: 'Přesné (dražší) zámky', hook: 'funguje', rake: 'skoro nikdy', win: 'hook' },
  { k: 'Víš, co se děje', hook: 'cítíš každé stavítko', rake: 'nevíš, co se nastavilo', win: 'hook' },
  { k: 'Zopakuješ to', hook: 'ano – znáš pořadí stavítek', rake: 'spíš náhoda', win: 'hook' },
  { k: 'Riziko přemačknutí', hook: 'malé, když jdeš pomalu', rake: 'velké – zvedá všechno najednou', win: 'hook' },
];

function HookVsRake() {
  return (
    <div>
      <Prose>
        <p>
          <b className="text-slate-50">Hák</b> (single pin picking) nastavuje stavítka cíleně jedno po druhém. <b className="text-slate-50">Hrábě</b> (snake, Bogota,
          city rake…) rychle rozhoupou všechna stavítka najednou a spoléhají na to, že se při lehkém napětí trefí. Jedno je rychlé, druhé dává kontrolu.
        </p>
      </Prose>

      <GroupLabel>Hák: stavítko po stavítku</GroupLabel>
      <div className="card overflow-hidden">
        <LoopFigure render={(t) => <PinPicking t={t} />} ms={9000} still={0.5} />
      </div>
      <GroupLabel>Hrábě: všechno najednou</GroupLabel>
      <div className="card overflow-hidden">
        <LoopFigure render={(t) => <PinRaking t={t} />} ms={8000} still={0.4} />
      </div>

      <GroupLabel>Srovnání</GroupLabel>
      <div className="card overflow-hidden">
        <div className="grid grid-cols-[1fr_1fr] border-b border-sep bg-well text-center text-[13px] font-medium">
          <div className="py-2" style={{ color: PICK }}>
            Hák
          </div>
          <div className="py-2" style={{ color: IOS.purple }}>
            Hrábě
          </div>
        </div>
        {HR_ROWS.map((r) => (
          <div key={r.k} className="border-b border-sep last:border-0">
            <div className="px-4 pt-2.5 text-[13px] font-medium text-slate-50">{r.k}</div>
            <div className="grid grid-cols-2 gap-3 px-4 pb-2.5 pt-1 text-[14px] leading-snug">
              <div className={`flex gap-1.5 ${r.win === 'hook' ? 'text-slate-50' : 'text-slate-400'}`}>
                {r.win === 'hook' && <Icon name="check" size={15} strokeWidth={2.8} className="mt-0.5 shrink-0 text-emerald-300" />}
                {r.hook}
              </div>
              <div className={`flex gap-1.5 ${r.win === 'rake' ? 'text-slate-50' : 'text-slate-400'}`}>
                {r.win === 'rake' && <Icon name="check" size={15} strokeWidth={2.8} className="mt-0.5 shrink-0 text-emerald-300" />}
                {r.rake}
              </div>
            </div>
          </div>
        ))}
      </div>

      <GroupLabel>Jak to dělají zkušení</GroupLabel>
      <div className="card divide-y divide-sep">
        {[
          'Na neznámý levný zámek zkusí pár vteřin hrábě s velmi lehkým napětím.',
          'Když se bubínek jen pootočí nebo se nic neděje, nepovolí úplně a přepnou na hák.',
          'Hákem dorovnají zbylá stavítka jedno po druhém.',
          'Na zámky se spooly a na dražší zámky jdou rovnou hákem.',
        ].map((t, i) => (
          <div key={i} className="flex gap-3 px-4 py-3 text-[15px] leading-relaxed text-slate-300">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brass-500 text-[13px] font-semibold text-white">{i + 1}</span>
            {t}
          </div>
        ))}
      </div>

      <div className="mt-4 flex gap-2.5 rounded-2xl bg-brass-500/10 px-4 py-3 text-[15px] text-slate-200">
        <Icon name="sparkles" size={18} className="mt-0.5 shrink-0 text-brass-500" />
        <span>Na učení se vyplatí hlavně hák. Hrábě ti otevřou levné zámky, hák tě naučí otevírat zámky obecně – a bez něj se přes první spool nedostaneš.</span>
      </div>
    </div>
  );
}

/* ───────────────────────── Troubleshooting ───────────────────────── */

const PROBLEM_ANIM: Record<ProblemAnim, { render: (t: number) => ReactNode; ms: number; still: number }> = {
  overset: { render: (t) => <OversetScene t={t} />, ms: 9000, still: 0.15 },
  gaps: { render: (t) => <GapsScene t={t} />, ms: 6000, still: 0.8 },
  drop: { render: (t) => <DropScene t={t} />, ms: 7000, still: 0.4 },
  tension: { render: (t) => <TensionScene t={t} />, ms: 6000, still: 0.2 },
};

/** How a pin feels under light tension – the most useful diagnostic there is. */
function FeelTable() {
  const rows = [
    { c: IOS.blue, k: 'Pruží', v: 'jde nahoru a tlačí zpátky', m: 'ještě není nastavené' },
    { c: IOS.green, k: 'Volné', v: 'lehce se viklá, bez pružiny', m: 'je nastavené' },
    { c: IOS.red, k: 'Tvrdé', v: 'nejde nahoru ani nepruží', m: 'tuhé – zvedni ho; když nepomůže, je přemačknuté' },
  ];
  return (
    <div className="card overflow-hidden">
      <div className="px-4 pb-1 pt-3.5">
        <div className="font-display text-[19px] font-medium text-slate-50">Co cítíš na stavítku</div>
        <p className="text-[13px] font-medium text-slate-400">Drž lehké napětí a planžetou se jemně dotkni každého stavítka.</p>
      </div>
      {rows.map((r, i) => (
        <div key={r.k} className={`flex items-start gap-3 px-4 py-2.5 ${i ? 'border-t border-sep' : ''}`}>
          <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: r.c }} />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-slate-50">
              <b>{r.k}</b> <span className="text-slate-400">– {r.v}</span>
            </div>
            <div className="text-[14px] font-medium" style={{ color: r.c }}>
              → {r.m}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const BackTo = BackButton;

function HelpIndex({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <BackTo label="Návody" onClick={onBack} />
      <PageHeader title="Něco nejde?" subtitle="Vyber, co se ti děje" />
      <FeelTable />
      <GroupLabel>Nejčastější problémy</GroupLabel>
      <ListGroup>
        {PROBLEMS.map((p, i) => (
          <ListRow key={p.id} icon={p.icon} color={p.color} title={p.title} sub={p.short} onClick={() => onOpen(p.id)} last={i === PROBLEMS.length - 1} />
        ))}
      </ListGroup>
    </motion.div>
  );
}

function ProblemView({ problem: p, onBack, onGuide }: { problem: Problem; onBack: () => void; onGuide: (id: string) => void }) {
  const { navigate } = useStore();
  const [done, setDone] = useState<number[]>([]);
  const anim = p.anim ? PROBLEM_ANIM[p.anim] : null;
  return (
    <motion.div key={p.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <BackTo label="Něco nejde?" onClick={onBack} />
      <div className="mb-4 flex items-start gap-3 px-1">
        <IconTile icon={p.icon} color={p.color} size={52} />
        <h1 className="font-display text-[28px] font-semibold leading-tight text-slate-50">{p.title}</h1>
      </div>

      {(anim || p.art) && (
        <div className="card overflow-hidden">
          {anim ? (
            <LoopFigure render={anim.render} ms={anim.ms} still={anim.still} />
          ) : (
            <div className="bg-well p-3">
              <GlossaryArt id={p.art!} />
            </div>
          )}
        </div>
      )}

      <GroupLabel>Proč se to děje</GroupLabel>
      <div className="card divide-y divide-sep">
        {p.causes.map((c, i) => (
          <div key={i} className="flex gap-3 px-4 py-3 text-[15px] leading-relaxed text-slate-300">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-fill text-[13px] font-semibold text-slate-400">{i + 1}</span>
            <span>
              {i === 0 && p.causes.length > 1 && <b className="text-slate-50">Nejčastěji: </b>}
              {c}
            </span>
          </div>
        ))}
      </div>

      <GroupLabel>Co udělat</GroupLabel>
      <div className="card divide-y divide-sep">
        {p.steps.map((st, i) => {
          const ok = done.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => setDone((d) => (ok ? d.filter((x) => x !== i) : [...d, i]))}
              className="flex w-full gap-3 px-4 py-3 text-left text-[15px] leading-relaxed"
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${ok ? 'border-transparent bg-ok text-white' : 'border-sep text-transparent'}`}
              >
                <Icon name="check" size={13} strokeWidth={3.2} />
              </span>
              <span className={ok ? 'text-slate-400 line-through decoration-slate-500/50' : 'text-slate-200'}>{st}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 px-4 text-[12px] font-medium text-slate-500">Klepnutím si odškrtni, co už máš vyzkoušené.</p>

      {p.tip && (
        <StickyTip>{p.tip}</StickyTip>
      )}

      <div className="mt-5 grid gap-2">
        {p.practice && (
          <Button variant="brass" size="lg" icon="gamepad" onClick={() => navigate('arcade', { arcade: 'simulator' })}>
            Vyzkoušet v simulátoru
          </Button>
        )}
        {p.id === 'false-set' && (
          <Button icon="book" onClick={() => onGuide('spools')}>
            Návod: Spool a falešné otevření
          </Button>
        )}
        {(p.id === 'all-stiff' || p.id === 'drop') && (
          <Button icon="book" onClick={() => onGuide('tension')}>
            Návod: Správné napětí
          </Button>
        )}
      </div>
    </motion.div>
  );
}

/* ───────────────────────── Step-by-step guide ───────────────────────── */

function GuideView({ guide, onBack, onDone }: { guide: Guide; onBack: () => void; onDone: () => void }) {
  const { navigate } = useStore();
  const [i, setI] = useState(0);
  const step = guide.steps[i];
  const lastStep = i === guide.steps.length - 1;
  useEffect(() => {
    if (lastStep) onDone();
  }, [lastStep]);
  const practice = guide.practice;
  return (
    <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
      <BackTo label="Návody" onClick={onBack} />
      <div className="mb-3 flex items-center gap-3 px-1">
        <IconTile icon={guide.icon} color={guide.color} size={52} />
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-semibold leading-tight text-slate-50">{guide.title}</h1>
          <p className="text-[13px] font-medium text-slate-400">{guide.desc}</p>
        </div>
      </div>

      {/* step dots */}
      <div className="mb-3 flex gap-1.5 px-1">
        {guide.steps.map((_, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            aria-label={`Krok ${k + 1}`}
            className="h-3 flex-1 rounded-full transition-colors"
            style={{ background: k <= i ? guide.color : 'var(--color-fill-strong)' }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }} className="card overflow-hidden">
          {step.art && (
            <div className="bg-well p-3">
              <GlossaryArt id={step.art} />
            </div>
          )}
          <div className="p-4">
            <div className="inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-wider text-white" style={{ background: guide.color }}>
              Krok {i + 1} z {guide.steps.length}
            </div>
            <h2 className="mt-2 font-display text-[24px] font-medium leading-tight text-slate-50">{step.title}</h2>
            <p className="mt-2 text-[16px] font-medium leading-relaxed text-slate-300">{step.text}</p>
            {step.tip && (
              <StickyTip>{step.tip}</StickyTip>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
        <Button onClick={() => (i === 0 ? onBack() : setI(i - 1))} icon="chevronLeft" aria-label="Zpět" />
        {!lastStep ? (
          <Button variant="brass" size="lg" onClick={() => setI(i + 1)}>
            Další krok
          </Button>
        ) : practice ? (
          <Button
            variant="brass"
            size="lg"
            icon={practice === 'timer' ? 'timer' : 'gamepad'}
            onClick={() => (practice === 'timer' ? navigate('timer') : navigate('arcade', { arcade: practice }))}
          >
            {practice === 'timer' ? 'Zkusit se stopkami' : practice === 'quiz' ? 'Otestovat se v kvízu' : 'Vyzkoušet v simulátoru'}
          </Button>
        ) : (
          <Button variant="brass" size="lg" icon="check" onClick={onBack}>
            Hotovo
          </Button>
        )}
      </div>
    </motion.div>
  );
}

function Prose({ children }: { children: ReactNode }) {
  return <div className="space-y-3 px-1 text-[16px] font-medium leading-relaxed text-slate-300">{children}</div>;
}

function Figure({ children, caption }: { children: ReactNode; caption?: ReactNode }) {
  return (
    <figure className="card my-4 overflow-hidden">
      <div className="bg-well p-3">{children}</div>
      {caption && <figcaption className="px-4 py-2.5 text-[13px] font-medium text-slate-400">{caption}</figcaption>}
    </figure>
  );
}

function FitDot({ fit, size = 12 }: { fit: Fit; size?: number }) {
  if (fit === 2) return <span className="inline-block rounded-full" style={{ width: size, height: size, background: IOS.green }} aria-label="ideální" />;
  if (fit === 1) return <span className="inline-block rounded-full border-[2.5px]" style={{ width: size, height: size, borderColor: IOS.orange }} aria-label="použitelné" />;
  return <span className="inline-block rounded-full border border-sep" style={{ width: size, height: size }} aria-label="nevhodné" />;
}

/* ───────────────────────── Co na co? ───────────────────────── */

const GROUPS: { id: ToolGuide['group'] | 'diamond'; label: string; tools: ToolProfile[] }[] = [
  { id: 'pick', label: 'Háky', tools: ['short-hook', 'medium-hook', 'deep-hook', 'gonzo-hook'] },
  { id: 'diamond', label: 'Diamant', tools: ['half-diamond', 'ball', 'double-ball'] },
  { id: 'rake', label: 'Hrábě', tools: ['bogota', 'city-rake', 'snake', 'w-rake', 'batman-2'] },
  { id: 'tension', label: 'Napínák', tools: ['tok-bar', 'bok-wrench', 'twist-wrench'] },
  { id: 'special', label: 'Speciál', tools: ['disc-pick', 'tubular-pick', 'wafer-jiggler', 'dimple-flag', 'lever-pick'] },
];
const groupFit = (tools: ToolProfile[], lock: Exclude<Mechanism, 'other'>): Fit => Math.max(0, ...tools.map((t) => fitOf(t, lock))) as Fit;

function CompatTable({ rows = LOCK_KINDS, compact = false }: { rows?: typeof LOCK_KINDS; compact?: boolean }) {
  return (
    <table className="mt-2 w-full border-collapse text-[13px]">
      <thead>
        <tr className="text-slate-400">
          <th className="py-1 text-left font-medium">Zámek</th>
          {GROUPS.map((g) => (
            <th key={g.id} className="px-0.5 py-1 text-center font-medium">
              {g.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-t border-sep">
            <td className={`${compact ? 'py-1.5' : 'py-2.5'} text-slate-50`}>{r.short}</td>
            {GROUPS.map((g) => (
              <td key={g.id} className="text-center">
                <FitDot fit={groupFit(g.tools, r.id)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Compat() {
  const [mode, setMode] = useState<'lock' | 'tool'>('lock');
  const [lock, setLock] = useState<Exclude<Mechanism, 'other'>>('pin-tumbler');
  const [tool, setTool] = useState<ToolProfile>('short-hook');
  const guide = (p: ToolProfile) => TOOL_GUIDE.find((t) => t.profile === p);
  const forLock = (f: Fit) => TOOL_GUIDE.filter((t) => fitOf(t.profile, lock) === f);
  const lt = LOCK_TYPES.find((t) => t.id === lock);
  return (
    <div>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { id: 'lock', label: 'Mám zámek' },
          { id: 'tool', label: 'Mám nástroj' },
        ]}
      />

      {mode === 'lock' ? (
        <>
          <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
            {LOCK_KINDS.map((k) => (
              <Chip key={k.id} active={lock === k.id} onClick={() => setLock(k.id)}>
                {k.short}
              </Chip>
            ))}
          </div>
          <div className="my-4">
            <SceneCard n={1} scene={{ ...EXPLAINERS[lock][2], text: lt?.approach ?? EXPLAINERS[lock][2].text }} />
          </div>
          {([2, 1] as Fit[]).map((f) => {
            const list = forLock(f);
            if (!list.length) return null;
            return (
              <div key={f}>
                <GroupLabel>{f === 2 ? 'Ideální volba' : 'Použitelné'}</GroupLabel>
                <ListGroup>
                  {list.map((t, i) => (
                    <div key={t.profile} className="relative flex items-center gap-3 px-4 py-2.5">
                      <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg bg-well px-1">
                        <ToolArt profile={t.profile} variant="tip" className="h-full w-full" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-slate-50">{t.name}</span>
                        <span className="block text-[13px] font-medium leading-snug text-slate-400">{COMPAT[t.profile]?.note ?? t.tagline}</span>
                      </span>
                      <FitDot fit={f} />
                      {i < list.length - 1 && <span className="absolute bottom-0 left-[92px] right-0 h-px bg-sep" />}
                    </div>
                  ))}
                </ListGroup>
              </div>
            );
          })}
          {EXTRA_TOOLS[lock] && (
            <div className="card mt-4 flex gap-3 p-3.5">
              <IconTile icon="info" color={IOS.blue} />
              <p className="text-[15px] text-slate-300">
                <b className="text-slate-50">Speciální nástroj: </b>
                {EXTRA_TOOLS[lock]}
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <ListGroup className="mt-3">
            <SelectRow
              icon="wrench"
              color={IOS.green}
              title="Nástroj"
              value={tool}
              onChange={(v) => v && setTool(v as ToolProfile)}
              options={TOOL_GUIDE.map((t) => ({ value: t.profile, label: t.name }))}
              last
            />
          </ListGroup>
          <Figure caption={COMPAT[tool]?.note ?? guide(tool)?.tagline}>
            <div className="mx-auto h-16 max-w-xs">
              <ToolArt profile={tool} className="h-full w-full" />
            </div>
          </Figure>
          <ListGroup>
            {LOCK_KINDS.map((k, i) => {
              const f = fitOf(tool, k.id);
              return (
                <ListRow
                  key={k.id}
                  title={k.short}
                  sub={f === 2 ? 'Ideální volba' : f === 1 ? 'Použitelné' : 'Nehodí se'}
                  value={<FitDot fit={f} size={14} />}
                  last={i === LOCK_KINDS.length - 1}
                />
              );
            })}
          </ListGroup>
        </>
      )}

      <SectionTitle>Celá tabulka</SectionTitle>
      <Card className="px-4 py-2">
        <CompatTable />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-sep pt-2 text-[12px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <FitDot fit={2} size={10} /> ideální
          </span>
          <span className="flex items-center gap-1.5">
            <FitDot fit={1} size={10} /> použitelné
          </span>
          <span className="flex items-center gap-1.5">
            <FitDot fit={0} size={10} /> nevhodné
          </span>
        </div>
      </Card>
    </div>
  );
}

/* ───────────────────────── Physics ───────────────────────── */

function Physics() {
  const { navigate } = useStore();
  return (
    <div>
      <div className="mb-4">
        <SceneCard n={1} scene={EXPLAINERS['pin-tumbler'][1]} />
      </div>
      <Prose>
        <p>
          Stavítkový zámek tvoří <b className="text-slate-50">tělo (shell)</b> a v něm otočný <b className="text-slate-50">bubínek (plug)</b>. Hranice mezi nimi se
          jmenuje <b className="text-slate-50">střižná rovina (shear line)</b>. V každé komoře leží spodní stavítko (key pin), horní stavítko (driver) a pružina.
        </p>
        <p>
          Bez klíče horní stavítka přesahují přes střižnou rovinu do bubínku a ten se nemůže otočit. Správný klíč zvedne každý pár přesně tak, aby jejich rozhraní
          leželo na střižné rovině. Zkus to:
        </p>
      </Prose>
      <Card className="my-4 p-3">
        <ShearLineDemo />
      </Card>
      <SectionTitle>Proč stavítka tuhnou jedno po druhém</SectionTitle>
      <Prose>
        <p>
          Žádný výrobní proces není dokonalý. Otvory v bubínku jsou vyvrtané s drobnými odchylkami (setiny milimetru). Když na bubínek působíš napínákem, narazí
          hrana bubínku nejdřív jen na <b className="text-red-300">jedno stavítko</b> – to je <b className="text-slate-50">binding pin</b>. Ostatní zatím volně pruží.
        </p>
      </Prose>
      <Card className="my-4 p-3">
        <BindingOrderDemo />
      </Card>
      <Prose>
        <p>
          Když binding pin zvedneš na střižnou rovinu, horní stavítko se zachytí na hraně bubínku, bubínek se nepatrně pootočí a <b className="text-slate-50">začne tuhnout další stavítko</b>.
          Tomu se říká <b className="text-slate-50">binding order</b>. Celé SPP je o opakování: najdi binding pin → zvedni → klik → další.
        </p>
        <p>
          <b className="text-slate-50">Napětí je klíčové:</b> příliš slabé = stavítko se nezachytí; příliš silné = stavítko se pohybuje trhavě a snadno ho{' '}
          <b className="text-red-300">přemačkáš</b> (spodní stavítko se zasekne nad střižnou rovinou).
        </p>
      </Prose>
      <ListGroup className="mt-4">
        <ListRow
          icon="play"
          color={IOS.blue}
          title="Vyzkoušej si to v simulátoru"
          sub="4 stavítka, průhledný zámek"
          onClick={() => navigate('arcade', { arcade: 'simulator', sim: { pins: 4 } })}
          last
        />
      </ListGroup>
    </div>
  );
}

/* ───────────────────────── Lock types ───────────────────────── */

function Dots({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`obtížnost ${n} z 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`h-1.5 w-3.5 rounded-full ${i <= n ? 'bg-brass-500' : 'bg-fill-strong'}`} />
      ))}
    </span>
  );
}

function LockTypes() {
  const [open, setOpen] = useState<Mechanism | null>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [open]);
  const cur = LOCK_TYPES.find((t) => t.id === open);
  if (cur && cur.id !== 'other') {
    return (
      <motion.div key={cur.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 38 }}>
        <BackButton label="Všechny typy" onClick={() => setOpen(null)} />
        <h2 className="px-1 text-[24px] font-semibold leading-tight text-slate-50">{cur.name}</h2>
        <div className="mt-1 flex items-center gap-2 px-1 text-[13px] font-medium text-slate-400">
          Obtížnost <Dots n={cur.difficulty} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 px-1 text-[13px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-1 text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: WRENCH }} /> zelená = napínák
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-1 text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: PICK }} /> modrá = planžeta / nástroj
          </span>
        </div>
        <div className="mt-3 space-y-3">
          {EXPLAINERS[cur.id].map((sc, i) => (
            <SceneCard key={sc.title} n={i + 1} scene={sc} />
          ))}
        </div>
        <GroupLabel>V kostce</GroupLabel>
        <div className="card space-y-3 p-4 text-[15px] leading-relaxed text-slate-300">
          <InfoBlock icon="pick" color={IOS.teal} title="Nástroje">
            {cur.tools.join(' · ')}
          </InfoBlock>
          <InfoBlock icon="home" color={IOS.green} title="Kde ho najdeš">
            {cur.whereFound}
          </InfoBlock>
          <InfoBlock icon="info" color={IOS.red} title="Slabiny">
            {cur.weaknesses.join(' · ')}
          </InfoBlock>
        </div>
      </motion.div>
    );
  }
  return (
    <div>
      <p className="mb-3 px-1 text-[15px] font-medium text-slate-400">Vyber typ a uvidíš v animaci, jak funguje a jak se otevírá.</p>
      <div className="grid grid-cols-2 gap-3">
        {LOCK_TYPES.filter((t) => t.id !== 'other').map((t) => (
          <button key={t.id} type="button" onClick={() => setOpen(t.id)} className="card overflow-hidden text-left transition active:scale-[0.98]">
            <div className="bg-well p-1.5">
              <LockThumb mech={t.id as Exclude<Mechanism, 'other'>} />
            </div>
            <div className="p-3">
              <div className="text-[15px] font-medium leading-tight text-slate-50">{t.name.replace(/ \(.*\)/, '')}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[12px] text-slate-400">
                <Dots n={t.difficulty} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function InfoBlock({ icon, color, title, children }: { icon: IconName; color: string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <IconTile icon={icon} color={color} size={26} />
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-slate-50">{title}</div>
        <div>{children}</div>
      </div>
    </div>
  );
}

/* ───────────────────────── Security pins ───────────────────────── */

const PIN_DEMO: Partial<Record<PinType, { lift: number; shift: number; caption: string }>> = {
  standard: { lift: 12, shift: 1, caption: 'Zvednuté na střižnou rovinu – čisté „klik“.' },
  spool: { lift: 3, shift: 5, caption: 'Pas cívky na rovině → falešné otevření (false set).' },
  serrated: { lift: 6, shift: 2, caption: 'Zuby se zachytávají – mnoho drobných kliknutí.' },
  mushroom: { lift: 4, shift: 4, caption: 'Krček na rovině – mělčí false set, jemný zpětný tlak.' },
  't-pin': { lift: 2, shift: 6, caption: 'Jedno osazení – hluboký false set, silný zpětný tlak.' },
};

function SecurityPins() {
  const { navigate } = useStore();
  return (
    <div>
      <Card className="flex items-end justify-around bg-well px-2 pb-3 pt-4">
        {SECURITY_PINS.map((p) => (
          <div key={p.id} className="flex flex-col items-center">
            <PinProfile kind={p.id} className="h-24 w-10" />
            <span className="mt-1 text-[12px] font-medium text-slate-400">{p.name.split(' ')[0]}</span>
          </div>
        ))}
      </Card>
      <div className="mt-4 space-y-4">
        {SECURITY_PINS.map((p) => {
          const demo = PIN_DEMO[p.id];
          return (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex items-center gap-3 bg-well p-3">
                <PinProfile kind={p.id} className="h-24 w-9 shrink-0" />
                {demo && (
                  <Cutaway
                    title={p.name}
                    className="w-full min-w-0 flex-1"
                    plugShift={demo.shift}
                    pins={[
                      { keyLen: 22, lift: 34 - 22 },
                      { keyLen: 26, lift: demo.lift, driver: p.id, hl: p.id === 'standard' ? P.green : P.shear },
                      { keyLen: 20 },
                    ]}
                  />
                )}
              </div>
              <div className="p-4">
                <div className="font-display text-[19px] font-medium text-slate-50">{p.name}</div>
                <div className="text-[13px] font-medium text-slate-400">{demo?.caption ?? p.shape}</div>
                <div className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-slate-300">
                  <InfoBlock icon="hand" color={IOS.blue} title="Co ucítíš">
                    {p.feedback}
                  </InfoBlock>
                  <InfoBlock icon="check" color={IOS.green} title="Jak na něj">
                    {p.defeat}
                  </InfoBlock>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <ListGroup className="mt-4">
        <ListRow
          icon="play"
          color={IOS.red}
          title="Trénuj false set a zpětný tlak"
          sub="Simulátor: 5 pinů · 2× spool · 1× serrated"
          onClick={() => navigate('arcade', { arcade: 'simulator', sim: { pins: 5, spools: 2, serrated: 1 } })}
          last
        />
      </ListGroup>
    </div>
  );
}

/* ───────────────────────── Tools ───────────────────────── */

function ToolsCatalog() {
  const [group, setGroup] = useState<ToolGuide['group'] | 'all'>('all');
  const [sel, setSel] = useState<ToolGuide | null>(null);
  const list = TOOL_GUIDE.filter((t) => group === 'all' || t.group === group);
  return (
    <div>
      <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
        {(
          [
            ['all', 'Vše'],
            ['pick', 'Planžety'],
            ['rake', 'Hrábě'],
            ['tension', 'Napínáky'],
            ['special', 'Speciální'],
          ] as const
        ).map(([id, label]) => (
          <Chip key={id} active={group === id} onClick={() => setGroup(id)}>
            {label}
          </Chip>
        ))}
      </div>
      <div className="grid gap-3">
        {list.map((t) => {
          const open = sel?.profile === t.profile;
          const good = LOCK_KINDS.filter((k) => fitOf(t.profile, k.id) > 0);
          return (
            <Card key={t.profile} className="overflow-hidden">
              <button className="block w-full p-4 text-left" onClick={() => setSel(open ? null : t)} aria-expanded={open}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display text-[19px] font-medium text-slate-50">{t.name}</div>
                    <div className="text-[15px] leading-snug text-slate-400">{t.tagline}</div>
                  </div>
                  <span className="shrink-0 text-[15px] font-semibold text-brass-500">{open ? 'Méně' : 'Více'}</span>
                </div>
                <div className="mt-3 rounded-xl bg-well px-3 py-2">
                  <ToolArt profile={t.profile} className="h-20 w-full" />
                </div>
                {good.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {good.map((k) => (
                      <span key={k.id} className="inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-1 text-[12px] text-slate-200">
                        <FitDot fit={fitOf(t.profile, k.id)} size={8} /> {k.short}
                      </span>
                    ))}
                  </div>
                )}
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="border-t border-sep px-4 pb-4 pt-3">
                      <div className="mb-3 h-40 overflow-hidden rounded-xl bg-well">
                        <ToolMotionDemo guide={t} />
                      </div>
                      <div className="space-y-2.5 text-[15px] leading-relaxed text-slate-300">
                        <InfoBlock icon="target" color={IOS.orange} title="Kdy ho použít">
                          {t.when}
                        </InfoBlock>
                        <InfoBlock icon="hand" color={IOS.blue} title="Jak s ním pracovat">
                          {t.how}
                        </InfoBlock>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                        <ul className="space-y-1 rounded-xl bg-ok/10 p-2.5 text-slate-200">
                          {t.pros.map((p) => (
                            <li key={p} className="flex gap-1.5">
                              <Icon name="check" size={14} strokeWidth={2.6} className="mt-0.5 shrink-0 text-emerald-300" />
                              {p}
                            </li>
                          ))}
                        </ul>
                        <ul className="space-y-1 rounded-xl bg-bad/10 p-2.5 text-slate-200">
                          {t.cons.map((p) => (
                            <li key={p} className="flex gap-1.5">
                              <Icon name="x" size={14} strokeWidth={2.6} className="mt-0.5 shrink-0 text-red-300" />
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── Belts ───────────────────────── */

function Belts() {
  return (
    <div>
      <Figure>
        <GlossaryArt id="belts" />
      </Figure>
      <Prose>
        <p>
          Pásy obtížnosti jsou komunitní systém (inspirovaný bojovými sporty), který řadí zámky podle obtížnosti. Pomáhá vybrat další zámek, na kterém se zlepšíš.
          Zařazení konkrétních modelů se mezi komunitami může mírně lišit.
        </p>
      </Prose>
      <ListGroup className="mt-4">
        {BELTS.map((b, i) => (
          <div key={b.id} className="relative flex items-center gap-3 px-4 py-2.5">
            <span className="w-5 text-center font-mono text-[13px] text-slate-500">{i + 1}</span>
            <BeltBadge belt={b.id} />
            <span className="min-w-0 flex-1 text-[15px] text-slate-300">{b.desc}</span>
            {i < BELTS.length - 1 && <span className="absolute bottom-0 left-4 right-0 h-px bg-sep" />}
          </div>
        ))}
      </ListGroup>
    </div>
  );
}

/* ───────────────────────── Ethics & law ───────────────────────── */

function FlagChip({ flag }: { flag: string }) {
  if (isIconName(flag)) return <IconTile icon={flag} color={IOS.cyan} size={28} />;
  return <span className="flex h-7 min-w-9 items-center justify-center rounded-md bg-fill px-1.5 text-[12px] font-semibold tracking-wide text-slate-200">{flag}</span>;
}

function LawCard({ s }: { s: LawSection }) {
  const tone = s.status === 'ok' ? 'bg-ok/15 text-emerald-300' : s.status === 'caution' ? 'bg-orange-500/15 text-orange-300' : 'bg-bad/15 text-red-300';
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 font-display text-[19px] font-medium text-slate-50">
          <FlagChip flag={s.flag} />
          {s.title}
        </div>
        <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${tone}`}>{s.statusLabel}</span>
      </div>
      <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-slate-300">
        {s.points.map((p) => (
          <li key={p} className="flex gap-2">
            <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Ethics() {
  const [tab, setTab] = useState<'code' | 'law'>('code');
  return (
    <div>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { id: 'code', label: 'Etický kodex' },
          { id: 'law', label: 'Zákony' },
        ]}
      />

      {tab === 'code' ? (
        <div className="mt-4">
          <Prose>
            <p>
              Locksport stojí na důvěře. Vychází z kodexů organizací jako <b className="text-slate-50">TOOOL</b> nebo <b className="text-slate-50">Locksport International</b>.
              Tato pravidla nejsou zákon – jsou to závazky, které si komunita dobrovolně dává, aby koníček zůstal legální, bezpečný a respektovaný.
            </p>
          </Prose>
          <SectionTitle>Dvě zlatá pravidla</SectionTitle>
          <div className="space-y-3">
            {ETHICS.filter((e) => e.golden).map((e) => (
              <Card key={e.title} className="flex gap-3.5 p-4">
                <IconTile icon={e.icon} color={e.color} size={40} />
                <div>
                  <div className="font-display text-[19px] font-medium text-slate-50">{e.title}</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-slate-300">{e.text}</p>
                </div>
              </Card>
            ))}
          </div>
          <SectionTitle>Další zásady</SectionTitle>
          <ListGroup>
            {ETHICS.filter((e) => !e.golden).map((e, i, arr) => (
              <div key={e.title} className="relative flex gap-3 px-4 py-3">
                <IconTile icon={e.icon} color={e.color} />
                <div className="min-w-0">
                  <div className="text-[16px] font-medium text-slate-50">{e.title}</div>
                  <p className="mt-0.5 text-[15px] leading-relaxed text-slate-400">{e.text}</p>
                </div>
                {i < arr.length - 1 && <span className="absolute bottom-0 left-[58px] right-0 h-px bg-sep" />}
              </div>
            ))}
          </ListGroup>
          <SectionTitle>Rychlý test: smím…?</SectionTitle>
          <ListGroup>
            {(
              [
                ['Otevřít svůj visací zámek z šuplíku', true],
                ['Otevřít svou vložku vyndanou ze dveří', true],
                ['Otevřít zámek kamaráda s jeho svolením (mimo provoz)', true],
                ['Otevřít zámek na vlastním kole, které je zamčené na ulici', false],
                ['Otevřít sousedovi zabouchnuté dveře „z ochoty“', false],
                ['Otevřít firemní skříňku bez souhlasu správce', false],
                ['Zkoušet zámky v obchodě „jen na zkoušku“', false],
              ] as const
            ).map(([q, ok], i, arr) => (
              <div key={q} className="relative flex items-center gap-3 px-4 py-2.5">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${ok ? 'bg-ok' : 'bg-bad'}`}>
                  <Icon name={ok ? 'check' : 'x'} size={14} strokeWidth={3} />
                </span>
                <span className="text-[15px] text-slate-100">{q}</span>
                {i < arr.length - 1 && <span className="absolute bottom-0 left-[52px] right-0 h-px bg-sep" />}
              </div>
            ))}
          </ListGroup>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="card flex gap-3 p-3.5">
            <IconTile icon="info" color={IOS.orange} />
            <p className="text-[13px] leading-relaxed text-slate-300">
              Informace jsou orientační (stav: {LAW_UPDATED}) a <b className="text-slate-50">nejsou právní radou</b>. Zákony se mění – v konkrétní situaci si ověř aktuální
              znění nebo se obrať na právníka.
            </p>
          </div>
          <LawCard s={LAW_CZ} />
          <SectionTitle>V zahraničí</SectionTitle>
          {LAW_WORLD.map((s) => (
            <LawCard key={s.title} s={s} />
          ))}
          <GroupLabel>Zdroje</GroupLabel>
          <Card className="p-4">
            <ul className="space-y-1 text-[13px] font-medium text-slate-400">
              {LAW_SOURCES.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Glossary ───────────────────────── */

function Glossary({ initial = '' }: { initial?: string }) {
  const [q, setQ] = useState(initial);
  const list = useMemo(() => GLOSSARY.filter((g) => (g.term + g.def).toLowerCase().includes(q.toLowerCase())), [q]);
  return (
    <div>
      <label className="relative mb-3 block">
        <span className="sr-only">Hledat pojem</span>
        <Icon name="search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input className="field pl-9" placeholder="Hledat pojem" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((g) => (
          <Card key={g.term} className="overflow-hidden">
            <div className="bg-well px-2 pt-2">
              <GlossaryArt id={g.art} />
            </div>
            <div className="px-4 py-3">
              <div className="font-display text-[19px] font-medium text-slate-50">{g.term}</div>
              <div className="mt-0.5 text-[15px] leading-snug text-slate-300">{g.def}</div>
            </div>
          </Card>
        ))}
      </div>
      {!list.length && <Card className="px-4 py-8 text-center text-[15px] font-medium text-slate-400">Nic nenalezeno.</Card>}
    </div>
  );
}

/** A tip written on a yellow post-it, stuck into the notebook. */
function StickyTip({ children }: { children: ReactNode }) {
  return (
    <div className="postit mx-1 mt-4 rotate-[-1deg] rounded-[4px] px-4 pb-3 pt-4">
      <span className="tape -top-2.5 left-1/2 -translate-x-1/2 rotate-[3deg]" style={{ width: 60, height: 16 }} />
      <span className="block font-hand text-[15px] font-semibold uppercase tracking-wide opacity-60">Tip</span>
      <span className="block font-hand text-[22px] leading-[1.1]">{children}</span>
    </div>
  );
}
