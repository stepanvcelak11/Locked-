import { useMemo, useState } from 'react';
import { useStore } from '../store/AppStore';
import { BELTS, beltOf, beltRank } from '../data/labels';
import { beltProgress } from '../lib/belts';
import { Icon } from './Icon';
import type { Belt } from '../types';

/** A martial-arts belt, tied – the colour of the rank. */
export function BeltKnot({ belt, size = 56 }: { belt: Belt | null; size?: number }) {
  const b = belt ? beltOf(belt) : null;
  const fill = b ? b.color : 'transparent';
  const edge = b ? `color-mix(in srgb, ${b.color} 70%, #17181c)` : 'var(--color-slate-600)';
  return (
    <svg viewBox="0 0 64 40" width={size} height={(size * 40) / 64} aria-hidden="true">
      {/* tails */}
      <path d="M27 20l-9 18h8l6-12z" fill={fill} stroke={edge} strokeWidth="1.5" strokeDasharray={b ? undefined : '3 2'} />
      <path d="M37 20l9 18h-8l-6-12z" fill={fill} stroke={edge} strokeWidth="1.5" strokeDasharray={b ? undefined : '3 2'} />
      {/* band */}
      <rect x="2" y="12" width="60" height="11" rx="2" fill={fill} stroke={edge} strokeWidth="1.5" strokeDasharray={b ? undefined : '3 2'} />
      {/* knot */}
      <rect x="25" y="9" width="14" height="17" rx="3" fill={fill} stroke={edge} strokeWidth="1.5" strokeDasharray={b ? undefined : '3 2'} />
      {b && <path d="M27 14h10M27 21h10" stroke={edge} strokeWidth="1" opacity="0.5" />}
    </svg>
  );
}

/** Your belt, the ladder of all nine and exactly what gets you to the next one. */
export function BeltCard() {
  const { data, navigate, setTimerConfig } = useStore();
  const p = useMemo(() => beltProgress(data), [data]);
  const [more, setMore] = useState(false);
  const cur = p.current ? beltOf(p.current) : null;
  const nxt = p.next ? beltOf(p.next) : null;
  const train = (id: string) => {
    setTimerConfig({ lockId: id });
    navigate('timer');
  };
  const buy = more ? p.buyNext : p.buyNext.slice(0, 2);

  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <BeltKnot belt={p.current} size={60} />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Tvůj pás</div>
          <div className="font-display text-[22px] font-medium leading-tight text-slate-50">{cur ? `${cur.label} pás` : 'Zatím bez pásu'}</div>
          <div className="truncate text-[13px] text-slate-400">
            {p.earnedWith ? `za ${p.earnedWith.brand} ${p.earnedWith.name}` : 'Otevři svůj první zámek a máš bílý pás'}
          </div>
        </div>
      </div>

      {/* the ladder */}
      <div className="mt-3 flex gap-1" role="img" aria-label={`Pásy: ${p.held.length} z ${BELTS.length}`}>
        {BELTS.map((b) => {
          const held = p.held.includes(b.id);
          const isNext = b.id === p.next;
          return (
            <span
              key={b.id}
              title={`${b.label} pás`}
              className={`h-2.5 flex-1 rounded-[3px] ${isNext ? 'ring-2 ring-[var(--color-slate-50)] ring-offset-1 ring-offset-[var(--color-card)]' : ''}`}
              style={{ background: held ? b.color : 'var(--color-fill-strong)', boxShadow: held && (b.id === 'white' || b.id === 'black') ? 'inset 0 0 0 1px rgba(120,120,128,0.45)' : undefined }}
            />
          );
        })}
      </div>

      {nxt && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[15px] font-semibold text-slate-100">Další: {nxt.label.toLowerCase()} pás</span>
            <span className="text-[12px] text-slate-500">{beltRank(nxt.id) + 1}/{BELTS.length}</span>
          </div>
          <p className="text-[13px] text-slate-400">{nxt.desc}</p>

          {p.ownNext.length > 0 && (
            <div className="mt-2.5">
              <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Máš doma – stačí otevřít</div>
              <div className="flex flex-col gap-1.5">
                {p.ownNext.slice(0, 3).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => train(l.id)}
                    className="press flex items-center gap-2.5 rounded-[10px] bg-well px-3 py-2 text-left"
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-sep" style={{ background: beltOf(l.belt).color }} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-slate-100">
                      {l.brand} {l.name}
                    </span>
                    <span className="flex items-center gap-1 text-[13px] font-semibold text-brass-500">
                      <Icon name="timer" size={14} strokeWidth={2.6} /> Trénovat
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {buy.length > 0 && (
            <div className="mt-2.5">
              <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-slate-500">{p.ownNext.length ? 'Nebo si pořiď' : 'Zámky na tenhle pás'}</div>
              <ul className="flex flex-col gap-1.5">
                {buy.map((c) => (
                  <li key={c.id} className="rounded-[10px] border border-edge px-3 py-2">
                    <div className="text-[14px] font-medium text-slate-100">
                      {c.brand} {c.name}
                    </div>
                    <div className="text-[12px] text-slate-400">{c.teaches}</div>
                  </li>
                ))}
              </ul>
              {p.buyNext.length > 2 && (
                <button type="button" onClick={() => setMore((m) => !m)} className="mt-1.5 px-1 text-[13px] font-semibold text-brass-500">
                  {more ? 'Méně' : `Další ${p.buyNext.length - 2}`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {!nxt && <p className="mt-3 text-[14px] text-slate-300">Černý pás. Tady už žádný žebříček nepomůže – jen další zámky.</p>}
    </div>
  );
}
