import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store/AppStore';
import { formatDate, formatSolve, formatTime, relativeDay } from '../../lib/format';
import { effectiveTime } from '../../lib/stats';
import { TECHNIQUES } from '../../data/labels';
import { IOS } from '../../lib/colors';
import { Button, GroupLabel, ListGroup, Segmented, SelectRow, Sheet } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { TagChips } from '../../components/TagChips';
import { tagById } from '../../data/solveTags';
import { shareRecord } from '../../lib/shareCard';
import type { Penalty, SolveRecord, Technique } from '../../types';

/** "1:23.45", "83.45", "83,45" or "83" → milliseconds. */
export function parseTime(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!s) return null;
  const m = s.match(/^(?:(\d+):)?(\d+(?:\.\d{1,3})?)$/);
  if (!m) return null;
  const min = m[1] ? parseInt(m[1], 10) : 0;
  const sec = parseFloat(m[2]);
  if (!Number.isFinite(sec) || (m[1] && sec >= 60)) return null;
  const ms = Math.round((min * 60 + sec) * 1000);
  return ms > 0 ? ms : null;
}

/** <input type="datetime-local"> value for a timestamp, in local time. */
function toLocalInput(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function useToolOptions() {
  const { data } = useStore();
  const label = (t: (typeof data.tools)[number]) => `${t.name}${t.kit ? ` · sada ${t.manufacturer}` : ''}`;
  return {
    locks: data.locks.map((l) => ({ value: l.id, label: `${l.brand} ${l.name}` })),
    picks: data.tools.filter((t) => t.category !== 'tension').map((t) => ({ value: t.id, label: label(t) })),
    tensions: data.tools.filter((t) => t.category === 'tension').map((t) => ({ value: t.id, label: label(t) })),
  };
}

/** Everything about one attempt, editable in place. Changes save immediately. */
export function SolveSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, updateSolve, deleteSolve, toast } = useStore();
  const s = id ? (data.solves.find((x) => x.id === id) ?? null) : null;
  const opts = useToolOptions();
  const [timeText, setTimeText] = useState('');
  const [timeErr, setTimeErr] = useState(false);
  const [note, setNote] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (!s) return;
    setTimeText(formatTime(s.time));
    setNote(s.note);
    setTimeErr(false);
    setConfirmDel(false);
    // only when another attempt is opened
  }, [s?.id]);

  // any attempt can be shared; the best one on its lock is labelled as a record
  const shareSolve = (x: SolveRecord) => {
    const lock = data.locks.find((l) => l.id === x.lockId);
    const t = effectiveTime(x);
    const best = Math.min(...data.solves.filter((o) => o.lockId === x.lockId && o.penalty !== 'DNF').map(effectiveTime));
    shareRecord({
      time: t,
      lock: lock ? `${lock.brand} ${lock.name}` : 'bez zámku',
      belt: lock?.belt,
      technique: TECHNIQUES.find((k) => k.id === x.technique)?.label ?? x.technique,
      date: x.date,
      title: t <= best ? 'Osobní rekord' : 'Otevřeno!',
    }).catch(() => {});
  };

  const saveTime = () => {
    if (!s) return;
    const ms = parseTime(timeText);
    if (ms === null) {
      setTimeErr(true);
      return;
    }
    setTimeErr(false);
    if (ms !== s.time) {
      updateSolve(s.id, { time: ms });
      toast({ icon: 'timer', title: 'Čas opraven', body: formatTime(ms), tone: 'ok' });
    }
    setTimeText(formatTime(ms));
  };

  return (
    <Sheet open={!!s} onClose={onClose} title="Upravit pokus" footer={<Button variant="brass" className="w-full" onClick={onClose}>Hotovo</Button>}>
      {s && (
        <div>
          <div className="text-center">
            <div className={`font-mono text-[44px] font-semibold leading-tight ${s.penalty === 'DNF' ? 'text-red-300' : 'text-slate-50'}`}>{formatSolve(s.time, s.penalty)}</div>
            <div className="text-[13px] font-medium text-slate-400">
              {formatDate(s.date)} · {s.source === 'audio' ? 'zastaveno zvukem' : s.source === 'gauntlet' ? 'z výzvy' : 'stopky'}
            </div>
            {s.penalty !== 'DNF' && (
              <Button size="sm" icon="upload" className="mt-3" onClick={() => shareSolve(s)}>
                Sdílet jako obrázek
              </Button>
            )}
          </div>

          <GroupLabel>Na čem</GroupLabel>
          <ListGroup>
            <SelectRow icon="lock" color={IOS.orange} title="Zámek" placeholder="bez zámku" value={s.lockId ?? ''} onChange={(v) => updateSolve(s.id, { lockId: v || null })} options={opts.locks} />
            <SelectRow icon="pick" color={IOS.blue} title="Planžeta" value={s.pickId ?? ''} onChange={(v) => updateSolve(s.id, { pickId: v || null })} options={opts.picks} />
            <SelectRow icon="tension" color={IOS.green} title="Napínák" value={s.tensionId ?? ''} onChange={(v) => updateSolve(s.id, { tensionId: v || null })} options={opts.tensions} last />
          </ListGroup>

          <GroupLabel>Metoda</GroupLabel>
          <Segmented<Technique> value={s.technique} onChange={(v) => updateSolve(s.id, { technique: v })} options={TECHNIQUES.map((t) => ({ id: t.id, label: t.label }))} />

          <GroupLabel>Výsledek</GroupLabel>
          <Segmented<Penalty>
            value={s.penalty}
            onChange={(v) => updateSolve(s.id, { penalty: v })}
            options={[
              { id: 'none', label: 'Otevřeno' },
              { id: '+2', label: '+2 s' },
              { id: 'DNF', label: 'Neotevřeno' },
            ]}
          />

          <div className="mt-4 grid grid-cols-[1fr_1.7fr] gap-3">
            <label className="block">
              <span className="mb-1 block px-1 text-[13px] font-medium text-slate-400">Čas</span>
              <input
                className={`field font-mono ${timeErr ? 'ring-2 ring-[var(--color-bad)]' : ''}`}
                inputMode="decimal"
                value={timeText}
                onChange={(e) => setTimeText(e.target.value)}
                onBlur={saveTime}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                aria-label="Čas pokusu"
              />
              <span className={`mt-1 block px-1 text-[12px] ${timeErr ? 'text-red-300' : 'text-slate-500'}`}>{timeErr ? 'Zadej třeba 42.15 nebo 1:05.30' : 'např. 42.15 nebo 1:05.30'}</span>
            </label>
            <label className="block">
              <span className="mb-1 block px-1 text-[13px] font-medium text-slate-400">Kdy</span>
              <input
                type="datetime-local"
                className="field"
                value={toLocalInput(s.date)}
                onChange={(e) => {
                  const ts = new Date(e.target.value).getTime();
                  if (Number.isFinite(ts)) updateSolve(s.id, { date: ts });
                }}
                aria-label="Datum a čas pokusu"
              />
            </label>
          </div>

          <GroupLabel>Co se dělo</GroupLabel>
          <TagChips compact tags={s.tags} onChange={(tags) => updateSolve(s.id, { tags })} />

          <GroupLabel>Poznámka</GroupLabel>
          <textarea
            className="field min-h-[72px]"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note.trim() !== s.note && updateSolve(s.id, { note: note.trim() })}
            placeholder="např. 3. stavítko spool, pomohlo povolit"
          />

          <p className="mt-3 px-1 text-center text-[12px] font-medium text-slate-500">Změny se ukládají hned a statistiky se přepočítají.</p>

          <Button
            variant="danger"
            icon="trash"
            className="mt-3 w-full"
            onClick={() => {
              if (!confirmDel) return setConfirmDel(true);
              deleteSolve(s.id);
              toast({ icon: 'trash', title: 'Pokus smazán' });
              onClose();
            }}
          >
            {confirmDel ? 'Opravdu smazat?' : 'Smazat pokus'}
          </Button>
        </div>
      )}
    </Sheet>
  );
}

type BulkField = 'lock' | 'technique' | 'pick' | 'tension';

/** All attempts, filterable by lock, with multi-select to fix several at once. */
export function HistorySheet({ open, onClose, lockId = null }: { open: boolean; onClose: () => void; lockId?: string | null }) {
  const { data, updateSolve, deleteSolve, toast } = useStore();
  const opts = useToolOptions();
  const [filter, setFilter] = useState<string>('');
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [bulk, setBulk] = useState<BulkField | null>(null);
  const [bulkValue, setBulkValue] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFilter(lockId ?? '');
      setSelecting(false);
      setSel([]);
      setBulk(null);
    }
  }, [open, lockId]);

  const list = useMemo(() => {
    const l = filter === '__none' ? data.solves.filter((s) => !s.lockId) : filter ? data.solves.filter((s) => s.lockId === filter) : data.solves;
    return [...l].sort((a, b) => b.date - a.date);
  }, [data.solves, filter]);

  // group by day
  const days = useMemo(() => {
    const m = new Map<string, SolveRecord[]>();
    list.forEach((s) => {
      const k = new Date(s.date).toDateString();
      m.set(k, [...(m.get(k) ?? []), s]);
    });
    return [...m.entries()];
  }, [list]);

  const lockName = (id: string | null) => {
    const l = data.locks.find((x) => x.id === id);
    return l ? `${l.brand} ${l.name}` : 'bez zámku';
  };
  const toggle = (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  const applyBulk = () => {
    if (!bulk) return;
    const patch: Partial<SolveRecord> =
      bulk === 'lock' ? { lockId: bulkValue || null } : bulk === 'pick' ? { pickId: bulkValue || null } : bulk === 'tension' ? { tensionId: bulkValue || null } : { technique: bulkValue as Technique };
    sel.forEach((id) => updateSolve(id, patch));
    toast({ icon: 'check', title: `Upraveno ${sel.length} ${sel.length === 1 ? 'pokus' : sel.length < 5 ? 'pokusy' : 'pokusů'}`, tone: 'ok' });
    setBulk(null);
    setSel([]);
    setSelecting(false);
  };

  const footer = selecting ? (
    <div>
      {bulk ? (
        <div>
          {bulk === 'technique' ? (
            <Segmented<string> value={bulkValue} onChange={setBulkValue} options={TECHNIQUES.map((t) => ({ id: t.id, label: t.label }))} />
          ) : (
            <ListGroup>
              <SelectRow
                icon={bulk === 'lock' ? 'lock' : bulk === 'pick' ? 'pick' : 'tension'}
                color={bulk === 'lock' ? IOS.orange : bulk === 'pick' ? IOS.blue : IOS.green}
                title={bulk === 'lock' ? 'Zámek' : bulk === 'pick' ? 'Planžeta' : 'Napínák'}
                placeholder={bulk === 'lock' ? 'bez zámku' : '—'}
                value={bulkValue}
                onChange={setBulkValue}
                options={bulk === 'lock' ? opts.locks : bulk === 'pick' ? opts.picks : opts.tensions}
                last
              />
            </ListGroup>
          )}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button onClick={() => setBulk(null)}>Zpět</Button>
            <Button variant="brass" onClick={applyBulk} disabled={bulk === 'technique' && !bulkValue}>
              Změnit {sel.length}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-2 text-center text-[13px] font-medium text-slate-400">{sel.length ? `Vybráno ${sel.length}` : 'Klepnutím vyber pokusy'}</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['lock', 'lock', 'Zámek'],
                ['technique', 'layers', 'Metoda'],
                ['pick', 'pick', 'Planžeta'],
                ['tension', 'tension', 'Napínák'],
              ] as const
            ).map(([f, icon, label]) => (
              <button
                key={f}
                type="button"
                disabled={!sel.length}
                onClick={() => {
                  setBulk(f);
                  setBulkValue(f === 'technique' ? '' : (filter && filter !== '__none' && f === 'lock' ? filter : ''));
                }}
                className="flex flex-col items-center gap-1 rounded-xl bg-fill py-2 text-[12px] font-medium text-brass-500 disabled:opacity-40"
              >
                <Icon name={icon} size={20} />
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!sel.length}
            className="mt-2 w-full rounded-xl py-2 text-[15px] text-red-300 disabled:opacity-40"
            onClick={() => {
              if (!confirmDel) return setConfirmDel(true);
              sel.forEach((id) => deleteSolve(id));
              toast({ icon: 'trash', title: `Smazáno ${sel.length}` });
              setSel([]);
              setConfirmDel(false);
              setSelecting(false);
            }}
          >
            {confirmDel ? `Opravdu smazat ${sel.length}?` : 'Smazat vybrané'}
          </button>
        </div>
      )}
    </div>
  ) : undefined;

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Všechny pokusy" tall footer={footer}>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <ListGroup>
              <SelectRow
                icon="lock"
                color={IOS.orange}
                title="Zámek"
                placeholder="všechny zámky"
                value={filter}
                onChange={(v) => {
                  setFilter(v);
                  setSel([]);
                }}
                options={[...opts.locks, { value: '__none', label: 'bez zámku' }]}
                last
              />
            </ListGroup>
          </div>
          <Button
            size="sm"
            variant={selecting ? 'brass' : 'steel'}
            onClick={() => {
              setSelecting((v) => !v);
              setSel([]);
              setBulk(null);
              setConfirmDel(false);
            }}
          >
            {selecting ? 'Hotovo' : 'Vybrat'}
          </Button>
        </div>
        {selecting && list.length > 0 && (
          <button type="button" className="mt-2 px-1 text-[15px] font-semibold text-brass-500" onClick={() => setSel(sel.length === list.length ? [] : list.map((s) => s.id))}>
            {sel.length === list.length ? 'Zrušit výběr' : `Vybrat vše (${list.length})`}
          </button>
        )}
        {!selecting && <p className="mt-2 px-1 text-[13px] font-medium text-slate-400">Klepni na pokus a oprav ho. Přes „Vybrat“ změníš víc pokusů najednou.</p>}

        {days.length === 0 && <div className="card mt-4 px-4 py-8 text-center text-[15px] font-medium text-slate-400">Žádné pokusy.</div>}
        {days.map(([day, items]) => (
          <div key={day}>
            <div className="mt-4 flex items-center justify-between px-1">
              <GroupLabel>{relativeDay(items[0].date)}</GroupLabel>
              {selecting && (
                <button type="button" className="mt-6 text-[13px] text-brass-500" onClick={() => setSel((x) => [...new Set([...x, ...items.map((i) => i.id)])])}>
                  Vybrat den
                </button>
              )}
            </div>
            <div className="card divide-y divide-sep">
              {items.map((s) => {
                const on = sel.includes(s.id);
                return (
                  <button key={s.id} type="button" onClick={() => (selecting ? toggle(s.id) : setEditId(s.id))} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition active:bg-fill ${on ? 'bg-brass-500/10' : ''}`}>
                    {selecting && (
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${on ? 'border-transparent bg-brass-500 text-white' : 'border-sep text-transparent'}`}>
                        <Icon name="check" size={13} strokeWidth={3.2} />
                      </span>
                    )}
                    <span className={`w-20 shrink-0 font-mono text-[17px] font-medium ${s.penalty === 'DNF' ? 'text-red-300' : 'text-slate-50'}`}>{formatSolve(s.time, s.penalty)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-slate-200">{lockName(s.lockId)}</span>
                      <span className="block truncate text-[12px] text-slate-400">
                        {s.technique} · {new Date(s.date).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })}
                        {s.tags?.length ? ` · ${s.tags.map((t) => tagById(t)?.label ?? t).join(', ')}` : ''}
                        {s.note ? ' · poznámka' : ''}
                      </span>
                    </span>
                    {!selecting && <Icon name="chevronRight" size={15} strokeWidth={2.6} className="shrink-0 text-slate-600" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {list.length > 0 && (
          <p className="mt-4 text-center text-[12px] font-medium text-slate-500">
            {list.length} pokusů · nejlepší {formatTime(Math.min(...list.map(effectiveTime)), { dnfLabel: '—' })}
          </p>
        )}
      </Sheet>
      <SolveSheet id={editId} onClose={() => setEditId(null)} />
    </>
  );
}
