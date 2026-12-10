import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, type NavIntent } from '../store/AppStore';
import { Sheet } from './ui';
import { Icon, type IconName } from './Icon';
import { IOS } from '../lib/colors';
import { GUIDES } from '../data/guides';
import { PROBLEMS } from '../data/troubleshoot';
import { GLOSSARY } from '../data/library';
import { BELTS } from '../data/labels';
import type { TabId } from '../types';

interface Hit {
  key: string;
  kind: string;
  title: string;
  sub?: string;
  icon: IconName;
  color: string;
  /** extra words that should match but are not shown */
  words?: string;
  go: { tab: TabId; extra?: Omit<NavIntent, 'tab' | 'stamp'> };
}

/** lower-case, no diacritics: "přemačknuté" matches "premacknute" */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const LIBRARY: { id: string; title: string; desc: string; icon: IconName; color: string; words?: string }[] = [
  { id: 'physics', title: 'Jak funguje zámek', desc: 'Střižná rovina a proč stavítka tuhnou', icon: 'target', color: IOS.orange, words: 'shear line binding fyzika' },
  { id: 'tools', title: 'Nástroje', desc: 'Planžety, hrábě, napínáky', icon: 'pick', color: IOS.green, words: 'hook rake tension wrench' },
  { id: 'compat', title: 'Co na co?', desc: 'Který nástroj na jaký zámek', icon: 'grid', color: IOS.teal },
  { id: 'hookrake', title: 'Hák, nebo hrábě?', desc: 'Rychlost proti kontrole', icon: 'sliders', color: IOS.purple, words: 'spp raking' },
  { id: 'types', title: 'Typy zámků', desc: 'Stavítkové, lamelové, diskové…', icon: 'lock', color: IOS.blue, words: 'wafer disc dimple' },
  { id: 'security', title: 'Bezpečnostní stavítka', desc: 'Spool, serrated, mushroom, T-pin', icon: 'pin', color: IOS.red },
  { id: 'belts', title: 'Pásy obtížnosti', desc: 'Žebříček zámků od bílé po černou', icon: 'trophy', color: '#d4a017', words: 'belt' },
  { id: 'glossary', title: 'Slovník pojmů', desc: 'Pojmy s obrázkem', icon: 'book', color: IOS.gray },
  { id: 'ethics', title: 'Pravidla a zákony', desc: 'Co smíš, co ne a proč', icon: 'shield', color: IOS.indigo, words: 'zakon etika' },
];

const PLACES: Hit[] = [
  { key: 'p:timer', kind: 'Stopky', title: 'Stopky', sub: 'Změřit pokus', icon: 'timer', color: '#3a62c9', go: { tab: 'timer' } },
  { key: 'p:stats', kind: 'Statistiky', title: 'Statistiky', sub: 'Rekordy, průměry, pásy', icon: 'chart', color: '#bf3d60', go: { tab: 'stats' } },
  { key: 'p:sim', kind: 'Trénink', title: 'Simulátor zámku', sub: 'Otevírej virtuální zámek', icon: 'gamepad', color: '#7050c4', words: 'simulator hra', go: { tab: 'arcade', extra: { arcade: 'simulator' } } },
  { key: 'p:quiz', kind: 'Trénink', title: 'Kvíz', sub: 'Profily a rentgen', icon: 'help', color: '#7050c4', words: 'quiz keyway', go: { tab: 'arcade', extra: { arcade: 'quiz' } } },
  { key: 'p:gauntlet', kind: 'Trénink', title: 'Výzva na čas', sub: 'Série zámků za sebou', icon: 'zap', color: '#7050c4', words: 'gauntlet', go: { tab: 'arcade', extra: { arcade: 'gauntlet' } } },
  { key: 'p:drills', kind: 'Trénink', title: 'Denní cvičení', sub: 'Krátké drily na každý den', icon: 'target', color: '#7050c4', words: 'drill', go: { tab: 'arcade', extra: { arcade: 'drills' } } },
  { key: 'p:badges', kind: 'Trénink', title: 'Odznaky', sub: 'Co už máš a co tě čeká', icon: 'trophy', color: '#7050c4', words: 'achievement', go: { tab: 'arcade', extra: { arcade: 'badges' } } },
  { key: 'p:locks', kind: 'Výbava', title: 'Moje zámky', sub: 'Sbírka a přidání zámku', icon: 'lock', color: '#177d6e', go: { tab: 'gear', extra: { gear: 'locks' } } },
  { key: 'p:tools', kind: 'Výbava', title: 'Moje nástroje', sub: 'Planžety a napínáky', icon: 'toolbox', color: '#177d6e', go: { tab: 'gear', extra: { gear: 'tools' } } },
  { key: 'p:help', kind: 'Návody', title: 'Něco nejde?', sub: 'Rady na nejčastější potíže', icon: 'help', color: '#c2601c', words: 'problem pomoc', go: { tab: 'library', extra: { library: 'help' } } },
];

const SUGGESTED = ['p:help', 'g:first-open', 'g:tension', 'p:sim', 'lib:glossary'];

export default function SearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, navigate } = useStore();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setSel(0);
    // after the sheet has started sliding in, so the keyboard does not fight the animation
    const t = window.setTimeout(() => input.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  const all = useMemo<Hit[]>(() => {
    const hits: Hit[] = [...PLACES];
    for (const p of PROBLEMS)
      hits.push({ key: `help:${p.id}`, kind: 'Něco nejde', title: p.title, sub: p.short, icon: p.icon, color: p.color, words: p.causes.join(' '), go: { tab: 'library', extra: { library: `help:${p.id}` } } });
    for (const g of GUIDES)
      hits.push({ key: `g:${g.id}`, kind: 'Návod', title: g.title, sub: `${g.desc} · ${g.minutes} min`, icon: g.icon, color: g.color, words: g.steps.map((s) => s.title).join(' '), go: { tab: 'library', extra: { library: `g:${g.id}` } } });
    for (const l of LIBRARY) hits.push({ key: `lib:${l.id}`, kind: 'Příručka', title: l.title, sub: l.desc, icon: l.icon, color: l.color, words: l.words, go: { tab: 'library', extra: { library: l.id } } });
    for (const g of GLOSSARY) hits.push({ key: `gl:${g.term}`, kind: 'Pojem', title: g.term, sub: g.def, icon: 'book', color: IOS.gray, go: { tab: 'library', extra: { library: `glossary:${g.term.split(' (')[0]}` } } });
    for (const b of BELTS) hits.push({ key: `belt:${b.id}`, kind: 'Pás', title: `${b.label} pás`, sub: b.desc, icon: 'trophy', color: b.id === 'white' ? IOS.gray : b.color, go: { tab: 'library', extra: { library: 'belts' } } });
    for (const l of data.locks)
      hits.push({ key: `lock:${l.id}`, kind: 'Můj zámek', title: `${l.brand} ${l.name}`.trim(), sub: `${l.pins} stavítek${l.keyway ? ` · ${l.keyway}` : ''}`, icon: 'lock', color: '#177d6e', words: l.notes, go: { tab: 'gear', extra: { gear: 'locks' } } });
    for (const t of data.tools)
      hits.push({ key: `tool:${t.id}`, kind: 'Můj nástroj', title: t.name, sub: t.manufacturer, icon: t.category === 'tension' ? 'tension' : 'pick', color: '#177d6e', words: t.notes, go: { tab: 'gear', extra: { gear: 'tools' } } });
    return hits;
  }, [data.locks, data.tools]);

  const results = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return SUGGESTED.map((k) => all.find((h) => h.key === k)).filter(Boolean) as Hit[];
    const scored: { h: Hit; score: number }[] = [];
    for (const h of all) {
      const title = fold(h.title);
      const sub = fold(h.sub ?? '');
      const rest = fold(`${h.kind} ${h.words ?? ''}`);
      let score = 0;
      let ok = true;
      for (const w of words) {
        if (title.startsWith(w) || title.includes(` ${w}`)) score += 6;
        else if (title.includes(w)) score += 4;
        else if (sub.includes(w)) score += 2;
        else if (rest.includes(w)) score += 1;
        else {
          ok = false;
          break;
        }
      }
      if (ok) scored.push({ h, score: score + (h.kind.startsWith('Můj') ? 0.5 : 0) });
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 24)
      .map((s) => s.h);
  }, [q, all]);

  useEffect(() => setSel(0), [q]);

  const pick = (h: Hit) => {
    onClose();
    // let the sheet start closing before the page changes underneath
    window.setTimeout(() => navigate(h.go.tab, h.go.extra), 120);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Hledat" tall>
      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          ref={input}
          type="search"
          enterKeyHint="go"
          className="field pl-10"
          placeholder="Návod, pojem, problém, zámek…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSel((n) => Math.min(n + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSel((n) => Math.max(n - 1, 0));
            } else if (e.key === 'Enter' && results[sel]) {
              e.preventDefault();
              pick(results[sel]);
            }
          }}
          aria-label="Hledat v aplikaci"
          aria-controls="search-results"
        />
      </div>
      <div className="mt-2 px-1 text-[12px] font-medium uppercase tracking-wider text-slate-500">{q.trim() ? (results.length ? `${results.length} ${results.length === 1 ? 'výsledek' : results.length < 5 ? 'výsledky' : 'výsledků'}` : 'Nic nenalezeno') : 'Často hledané'}</div>
      <ul id="search-results" role="listbox" className="mt-1.5 space-y-1">
        {results.map((h, i) => (
          <li key={h.key} role="option" aria-selected={i === sel}>
            <button
              type="button"
              onClick={() => pick(h)}
              onMouseMove={() => setSel(i)}
              className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${i === sel ? 'bg-sep/60' : ''}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md" style={{ background: `${h.color}22`, color: h.color }}>
                <Icon name={h.icon} size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium text-slate-50">{h.title}</span>
                {h.sub && <span className="block truncate text-[13px] text-slate-400">{h.sub}</span>}
              </span>
              <span className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-slate-500">{h.kind}</span>
            </button>
          </li>
        ))}
      </ul>
      {!results.length && q.trim() && (
        <p className="mt-4 px-1 text-[14px] text-slate-400">
          Zkus jiné slovo – třeba „napětí“, „spool“, „false set“ nebo název zámku.
        </p>
      )}
      <p className="mt-6 hidden px-1 text-[12px] text-slate-500 [@media(hover:hover)_and_(pointer:fine)]:block">
        Klávesy: <Kbd>/</Kbd> nebo <Kbd>Ctrl K</Kbd> hledat · <Kbd>↑</Kbd> <Kbd>↓</Kbd> vybrat · <Kbd>Esc</Kbd> zpět · v Dílně <Kbd>1</Kbd>–<Kbd>5</Kbd> sekce · ve Stopkách <Kbd>mezerník</Kbd>
      </p>
    </Sheet>
  );
}

function Kbd({ children }: { children: string }) {
  return <kbd className="rounded border border-edge bg-card px-1 py-px font-mono text-[11px] text-slate-300">{children}</kbd>;
}
