import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../../store/AppStore';
import type { Belt, LockFormFactor, LockItem, Mechanism, ToolCategory, ToolItem, ToolProfile, ToolThickness, WrenchPosition } from '../../types';
import { BELTS, beltOf, beltRank, FORM_FACTORS, MECHANISMS, PIN_TYPES, THICKNESSES, TOOL_CATEGORIES, TOOL_PROFILES, thicknessLabel } from '../../data/labels';
import { LockArt } from '../../components/svg/LockArt';
import { BeltBadge, Button, Card, Chip, Empty, Field, GroupLabel, ListGroup, PageHeader, Segmented, Sheet, Switch } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { PhotoField } from '../../components/PhotoField';
import { shareRecord } from '../../lib/shareCard';
import { LOCK_CATALOG, catalogKey, type CatalogLock } from '../../data/lockCatalog';
import { BindingTracker } from './BindingTracker';
import { KitFan, ToolArt } from '../../components/svg/ToolArt';
import { KITS, SAMPLE_TOOL_IDS, type Kit } from '../../data/kits';
import { effectiveTime, summarize } from '../../lib/stats';
import { formatTime } from '../../lib/format';
import { specFromLock } from '../sim/SimulatorPanel';

const MANUFACTURERS = ['Sparrows', 'Multipick', 'Peterson', 'SouthOrd', 'Covert Instruments', 'Law Lock Tools', 'Goso', 'Dangerfield', 'Vlastní výroba'];

export function GearPage() {
  const { intent, consumeIntent } = useStore();
  const [tab, setTab] = useState<'locks' | 'tools'>('locks');
  useEffect(() => {
    if (intent?.tab === 'gear' && intent.gear) {
      setTab(intent.gear);
      consumeIntent();
    }
  }, [intent, consumeIntent]);
  return (
    <div>
      <PageHeader title="Výbava" subtitle="Tvoje zámky a nástroje" />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { id: 'locks', label: 'Zámky' },
          { id: 'tools', label: 'Nástroje' },
        ]}
      />
      <div className="mt-2">{tab === 'locks' ? <LockVault /> : <Arsenal />}</div>
    </div>
  );
}

/* ─────────────────────────── Locks ─────────────────────────── */

function emptyLock(): Omit<LockItem, 'id' | 'createdAt'> {
  return { name: '', brand: '', mechanism: 'pin-tumbler', formFactor: 'padlock', pins: 5, belt: 'yellow', keyway: '', pinConfig: [], bindingOrder: [], notes: '' };
}

function LockVault() {
  const { data } = useStore();
  const [edit, setEdit] = useState<(Omit<LockItem, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const m = new Map<string, ReturnType<typeof summarize>>();
    data.locks.forEach((l) => m.set(l.id, summarize(data.solves.filter((s) => s.lockId === l.id))));
    return m;
  }, [data.locks, data.solves]);

  // one board, easiest belt first – reads like a ladder you climb (and fits one screen)
  const sorted = useMemo(
    () => [...data.locks].sort((a, c) => beltRank(a.belt) - beltRank(c.belt) || `${a.brand}${a.name}`.localeCompare(`${c.brand}${c.name}`)),
    [data.locks],
  );

  return (
    <div>
      {data.locks.length === 0 ? (
        <Empty icon="lock" title="Sbírka je prázdná">
          Přidej svůj první zámek – můžeš u něj sledovat časy i pořadí stavítek.
        </Empty>
      ) : (
            /* the collection hangs on a pegboard, like a collector's wall */
            <div className="pegboard mt-3 grid grid-cols-3 gap-x-2 gap-y-3 rounded-[24px] border-2 border-[var(--peg-edge)] px-2 pb-3 pt-2 shadow-[0_3px_0_var(--peg-edge)] wide:grid-cols-5">
              {sorted.map((l, i) => {
                const st = stats.get(l.id)!;
                const belt = beltOf(l.belt);
                const opened = Number.isFinite(st.best);
                return (
                  <button key={l.id} type="button" onClick={() => setOpenId(l.id)} className="group flex min-w-0 flex-col items-center text-center">
                    {/* peg + hook */}
                    <span className="relative z-10 h-3.5 w-3.5 rounded-full border-2 border-[#7d8594] bg-[#d5dae3] shadow-[0_2px_0_rgba(27,21,51,0.25)]" />
                    <motion.span
                      className="-mt-1 block origin-top"
                      initial={{ rotate: i % 2 ? 6 : -6 }}
                      animate={{ rotate: 0 }}
                      whileTap={{ rotate: i % 2 ? -8 : 8 }}
                      transition={{ type: 'spring', stiffness: 160, damping: 6 }}
                    >
                      <span className="mx-auto block h-3 w-[3px] rounded-full bg-[#9aa1ad]" />
                      {l.photo ? (
                        <span className="relative block">
                          <img src={l.photo} alt="" className="mx-auto h-[84px] w-[72px] rounded-[16px] border-2 border-white object-cover shadow-[0_3px_0_rgba(27,21,51,0.2)]" />
                          <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white" style={{ background: belt.color }} />
                        </span>
                      ) : (
                        <LockArt formFactor={l.formFactor} mechanism={l.mechanism} belt={l.belt} open={opened} className="mx-auto h-[88px] w-[72px] drop-shadow-[0_3px_0_rgba(27,21,51,0.18)]" />
                      )}
                    </motion.span>
                    <span className="mt-1.5 w-full rounded-[12px] bg-card px-1.5 py-1 shadow-[0_2px_0_var(--peg-edge)]">
                      <span className="line-clamp-2 text-[12px] font-extrabold leading-tight text-slate-50">
                        {l.favorite && <Icon name="star" size={10} className="-mt-0.5 mr-0.5 inline fill-brass-400 text-brass-400" />}
                        {l.brand} {l.name}
                      </span>
                      <span className={`stamp mt-0.5 flex items-center justify-center gap-1 text-[12px] ${opened ? 'text-slate-200' : 'text-slate-500'}`}>
                        <span className="h-2 w-2 shrink-0 rounded-full border border-black/15" style={{ background: belt.color }} title={`${belt.label} pás`} />
                        {opened ? formatTime(st.best) : 'zavřený'}
                      </span>
                    </span>
                  </button>
                );
              })}
              {/* an empty hook: add a lock right on the board */}
              <button type="button" onClick={() => setEdit(emptyLock())} className="flex min-w-0 flex-col items-center text-center" aria-label="Přidat zámek">
                <span className="relative z-10 h-3.5 w-3.5 rounded-full border-2 border-[#7d8594] bg-[#d5dae3]" />
                <span className="mt-2 flex h-[88px] w-[72px] items-center justify-center rounded-[18px] border-[3px] border-dashed border-[var(--peg-edge)] bg-white/30 text-[var(--peg-edge)]">
                  <Icon name="plus" size={28} strokeWidth={3} />
                </span>
                <span className="mt-1.5 rounded-[12px] bg-brass-500 px-2.5 py-1 text-[12px] font-extrabold text-white shadow-[0_2px_0_var(--tint-shade)]">Přidat</span>
              </button>
            </div>
      )}
      {data.locks.length === 0 && (
        <Button variant="brass" size="lg" icon="plus" className="mt-4 w-full" onClick={() => setEdit(emptyLock())}>
          Přidat zámek
        </Button>
      )}
      <NextLockCard onAdd={(c) => setEdit({ ...emptyLock(), brand: c.brand, name: c.name, belt: c.belt, pins: c.pins, mechanism: c.mechanism, formFactor: c.formFactor, keyway: c.keyway ?? '', notes: c.security })} />
      <LockDetail
        lock={data.locks.find((l) => l.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onEdit={(l) => {
          setOpenId(null);
          setEdit(l);
        }}
      />
      <LockForm value={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function LockTile({ belt, photo, size = 36 }: { belt: Belt; photo?: string; size?: number }) {
  const b = BELTS.find((x) => x.id === belt) ?? BELTS[0];
  if (photo) {
    return (
      <span className="relative shrink-0" style={{ width: size, height: size }}>
        <img src={photo} alt="" className="h-full w-full object-cover" style={{ borderRadius: size * 0.32 }} />
        <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--color-card)]" style={{ background: b.color }} />
      </span>
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        background: b.color,
        color: b.text,
        boxShadow: `inset 0 -3px 0 rgba(27,21,51,0.18)${belt === 'white' || belt === 'black' ? ', inset 0 0 0 1.5px rgba(120,120,128,0.35)' : ''}`,
      }}
    >
      <Icon name="lock" size={Math.round(size * 0.55)} strokeWidth={2.4} />
    </span>
  );
}

function LockDetail({ lock: l, onClose, onEdit }: { lock: LockItem | null; onClose: () => void; onEdit: (l: LockItem) => void }) {
  const { data, navigate, setTimerConfig } = useStore();
  const st = useMemo(() => (l ? summarize(data.solves.filter((s) => s.lockId === l.id)) : null), [l, data.solves]);
  return (
    <Sheet open={!!l} onClose={onClose} title={l ? `${l.brand} ${l.name}` : ''}>
      {l && st && (
        <div>
          {l.photo && <img src={l.photo} alt="" className="mb-3 max-h-56 w-full rounded-2xl object-cover" />}
          <div className="flex items-center gap-3">
            <LockTile belt={l.belt} photo={l.photo} />
            <div className="min-w-0 flex-1 text-[13px] font-semibold text-slate-400">
              {MECHANISMS[l.mechanism]} · {FORM_FACTORS[l.formFactor]}
              {l.keyway ? ` · ${l.keyway}` : ''}
            </div>
            <BeltBadge belt={l.belt} size="sm" />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ['Rekord', formatTime(st.best, { dnfLabel: '—' })],
              ['Průměr z 5', formatTime(st.averages[0].current, { dnfLabel: '—' })],
              ['Otevřeno', `${st.solved}/${st.count}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-well px-2 py-2.5">
                <div className="text-[12px] text-slate-400">{k}</div>
                <div className="font-mono font-display text-[19px] font-semibold text-slate-50">{v}</div>
              </div>
            ))}
          </div>

          <GroupLabel>Stavítka a pořadí</GroupLabel>
          <div className="flex items-center gap-1">
            {Array.from({ length: l.pins }, (_, k) => k + 1).map((i) => {
              const t = l.pinConfig.find((p) => p.index === i)?.type ?? 'unknown';
              const pos = l.bindingOrder.indexOf(i);
              return (
                <div key={i} className="flex flex-1 flex-col items-center rounded-xl bg-well py-2" title={PIN_TYPES[t].label}>
                  <span className="text-[11px] font-bold" style={{ color: PIN_TYPES[t].color }}>
                    {PIN_TYPES[t].short}
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-slate-500">{pos >= 0 ? `#${pos + 1}` : '·'}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 px-1 text-[12px] font-semibold text-slate-500">Nahoře typ stavítka, dole pořadí, v jakém tuhnou.</p>

          {l.notes && (
            <>
              <GroupLabel>Poznámky</GroupLabel>
              <p className="rounded-2xl bg-well px-3.5 py-3 text-[15px] text-slate-300">{l.notes}</p>
            </>
          )}

          <div className="mt-5 grid gap-2">
            <Button
              variant="brass"
              size="lg"
              icon="timer"
              onClick={() => {
                setTimerConfig({ lockId: l.id });
                onClose();
                navigate('timer');
              }}
            >
              Měřit na stopkách
            </Button>
            <div className="grid grid-cols-2 gap-2">
              {l.mechanism === 'pin-tumbler' && (
                <Button
                  icon="gamepad"
                  onClick={() => {
                    onClose();
                    navigate('arcade', { arcade: 'simulator', sim: { spec: specFromLock(l) } });
                  }}
                >
                  Simulovat
                </Button>
              )}
              <Button icon="edit" className={l.mechanism === 'pin-tumbler' ? '' : 'col-span-2'} onClick={() => onEdit(l)}>
                Upravit
              </Button>
            </div>
            {Number.isFinite(st.best) && st.best !== null && (
              <Button
                icon="upload"
                onClick={() => {
                  const pb = data.solves.filter((s) => s.lockId === l.id && effectiveTime(s) === st.best)[0];
                  shareRecord({ time: st.best as number, lock: `${l.brand} ${l.name}`, belt: l.belt, technique: pb?.technique, date: pb?.date ?? Date.now() }).catch(() => {});
                }}
              >
                Sdílet rekord
              </Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function LockForm({ value, onClose }: { value: (Omit<LockItem, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) | null; onClose: () => void }) {
  const { upsertLock, deleteLock, toast } = useStore();
  const [f, setF] = useState(value);
  const [confirmDel, setConfirmDel] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  useEffect(() => {
    setF(value);
    setConfirmDel(false);
  }, [value]);
  if (!f) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const set = <K extends keyof LockItem>(k: K, v: LockItem[K]) => setF((x) => (x ? { ...x, [k]: v } : x));
  const valid = f.name.trim().length > 0;
  return (
    <>
    <Sheet
      open={!!value}
      onClose={onClose}
      title={f.id ? 'Upravit zámek' : 'Nový zámek'}
      tall
      footer={
        <div className="flex gap-2">
          {f.id && (
            <Button
              variant="danger"
              icon="trash"
              onClick={() => {
                if (!confirmDel) return setConfirmDel(true);
                deleteLock(f.id!);
                toast({ icon: 'trash', title: 'Zámek odstraněn' });
                onClose();
              }}
            >
              {confirmDel ? 'Opravdu?' : ''}
            </Button>
          )}
          <Button
            variant="brass"
            className="flex-1"
            disabled={!valid}
            onClick={() => {
              upsertLock({
                ...f,
                name: f.name.trim(),
                brand: f.brand.trim(),
                pinConfig: f.pinConfig.filter((p) => p.index <= f.pins),
                bindingOrder: f.bindingOrder.filter((p) => p <= f.pins),
              });
              toast({ icon: 'lock', title: f.id ? 'Zámek uložen' : 'Zámek přidán do sbírky', tone: 'ok' });
              onClose();
            }}
          >
            Uložit
          </Button>
        </div>
      }
    >
      {!f.id && (
        <button type="button" onClick={() => setCatOpen(true)} className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-brass-500/10 px-4 py-3 text-left">
          <Icon name="search" size={20} className="text-brass-500" />
          <span className="flex-1">
            <span className="block text-[16px] font-semibold text-slate-50">Vybrat z katalogu</span>
            <span className="block text-[13px] font-semibold text-slate-400">Master Lock, ABUS, Brinks… doplní pás, stavítka i co je uvnitř</span>
          </span>
          <Icon name="chevronRight" size={16} strokeWidth={2.6} className="text-slate-600" />
        </button>
      )}
      <div className="grid grid-cols-2 gap-x-3">
        <Field label="Značka">
          <input className="field" value={f.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Master Lock" list="lock-brands" />
          <datalist id="lock-brands">
            {['Master Lock', 'Abus', 'American Lock', 'Brinks', 'FAB', 'EVVA', 'Mul-T-Lock', 'Kwikset', 'Schlage', 'Medeco', 'Assa', 'Abloy', 'Yale', 'Covert Instruments'].map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
        <Field label="Model / název">
          <input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="No. 3" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-x-3">
        <Field label="Mechanismus">
          <select className="field" value={f.mechanism} onChange={(e) => set('mechanism', e.target.value as Mechanism)}>
            {Object.entries(MECHANISMS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Typ">
          <select className="field" value={f.formFactor} onChange={(e) => set('formFactor', e.target.value as LockFormFactor)}>
            {Object.entries(FORM_FACTORS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-x-3">
        <Field label={f.mechanism === 'disc-detainer' ? 'Počet disků' : 'Počet stavítek'}>
          <div className="flex items-center gap-2">
            <button type="button" className="h-10 w-10 rounded-xl border border-sep text-lg" onClick={() => set('pins', Math.max(1, f.pins - 1))}>
              −
            </button>
            <span className="flex-1 text-center font-mono text-lg">{f.pins}</span>
            <button type="button" className="h-10 w-10 rounded-xl border border-sep text-lg" onClick={() => set('pins', Math.min(12, f.pins + 1))}>
              +
            </button>
          </div>
        </Field>
        <Field label="Profil (keyway)">
          <input className="field" value={f.keyway ?? ''} onChange={(e) => set('keyway', e.target.value)} placeholder="KW1, SC1…" />
        </Field>
      </div>
      <Field label="Belt ranking">
        <div className="grid grid-cols-3 gap-1.5">
          {BELTS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => set('belt', b.id)}
              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${f.belt === b.id ? 'scale-[1.03] border-transparent' : 'border-sep opacity-60'}`}
              style={f.belt === b.id ? { background: b.color, color: b.text } : { color: b.color === '#0a0a0a' ? '#e5e7eb' : b.color }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </Field>
      <div className="mb-3">
        <BindingTracker pins={Math.min(f.pins, 12)} config={f.pinConfig} order={f.bindingOrder} onChange={(c, o) => setF((x) => (x ? { ...x, pinConfig: c, bindingOrder: o } : x))} />
      </div>
      <PhotoField value={f.photo} onChange={(v) => set('photo', v)} label="Fotka zámku" />
      <Field label="Poznámky">
        <textarea className="field min-h-[80px]" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Spool na 3, lehké napětí, otevírat po směru…" />
      </Field>
      <button type="button" className="flex items-center gap-2 text-sm text-slate-300" onClick={() => set('favorite', !f.favorite)}>
        <Icon name="star" size={16} className={f.favorite ? 'fill-brass-400 text-brass-400' : 'text-slate-500'} /> Oblíbený zámek
      </button>
    </Sheet>
      <CatalogSheet
        open={catOpen}
        onClose={() => setCatOpen(false)}
        onPick={(c) => {
          setF((x) =>
            x
              ? { ...x, brand: c.brand, name: c.name, belt: c.belt, pins: c.pins, mechanism: c.mechanism, formFactor: c.formFactor, keyway: c.keyway ?? x.keyway, notes: x.notes || c.security }
              : x,
          );
          setCatOpen(false);
        }}
      />
    </>
  );
}

/* ─────────────────────────── Tools ─────────────────────────── */

function emptyTool(): Omit<ToolItem, 'id' | 'createdAt'> {
  return { name: '', manufacturer: '', category: 'pick', profile: 'short-hook', thickness: '0.025', position: 'n/a', notes: '' };
}

function Arsenal() {
  const { data } = useStore();
  const [edit, setEdit] = useState<(Omit<ToolItem, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) | null>(null);
  const usage = useMemo(() => {
    const m = new Map<string, { count: number; best: number }>();
    data.solves.forEach((s) => {
      [s.pickId, s.tensionId].forEach((id) => {
        if (!id) return;
        const cur = m.get(id) ?? { count: 0, best: Infinity };
        cur.count++;
        cur.best = Math.min(cur.best, effectiveTime(s));
        m.set(id, cur);
      });
    });
    return m;
  }, [data.solves]);
  const [kitOpen, setKitOpen] = useState(false);
  const kitNames = [...new Set(data.tools.map((t) => t.kit).filter((k): k is string => !!k))];
  const loose = data.tools.filter((t) => !t.kit);
  const groups = (Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map((c) => ({ c, items: loose.filter((t) => t.category === c) })).filter((g) => g.items.length);

  return (
    <div>
      {data.tools.length === 0 ? (
        <Empty icon="toolbox" title="Arzenál je prázdný">
          Přidej své planžety a napínáky – pak uvidíš, se kterými jsi nejrychlejší.
        </Empty>
      ) : (
        <>
        {kitNames.map((k) => (
          <KitCard key={k} name={k} tools={data.tools.filter((t) => t.kit === k)} usage={usage} onEdit={setEdit} />
        ))}
        {groups.map((g) => (
          <div key={g.c} className="mb-5">
            <GroupLabel>{TOOL_CATEGORIES[g.c]}</GroupLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {g.items.map((t) => {
                const u = usage.get(t.id);
                return (
                  <Card key={t.id} onClick={() => setEdit(t)} className="p-3">
                    <div className="flex items-center gap-2 rounded-[14px] bg-well px-2 py-1">
                      <ToolArt profile={t.profile} className="h-14 min-w-0 flex-1" />
                      {t.photo && <img src={t.photo} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}
                    </div>
                    <div className="mt-2 flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[15px] font-extrabold text-slate-50">{t.name}</div>
                        <div className="text-xs font-semibold text-slate-400">
                          {t.manufacturer || '—'} · {TOOL_PROFILES[t.profile].label}
                        </div>
                      </div>
                      {t.position !== 'n/a' && <span className="rounded-md bg-azure-400/15 px-1.5 py-0.5 text-[10px] font-bold text-azure-400">{t.position}</span>}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="rounded-md bg-well px-2 py-0.5 font-mono text-steel-300">{t.profile === 'snap-gun' || t.profile === 'e-pick' ? 'pistole' : thicknessLabel(t.thickness)}</span>
                      <span className="font-bold text-slate-500">
                        {u ? `${u.count}× · PB ${formatTime(u.best, { dnfLabel: '—' })}` : 'nepoužito'}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" icon="toolbox" onClick={() => setKitOpen(true)}>
          Přidat sadu
        </Button>
        <Button variant="brass" size="lg" icon="plus" onClick={() => setEdit(emptyTool())}>
          Přidat nástroj
        </Button>
      </div>
      <ToolForm value={edit} onClose={() => setEdit(null)} />
      <KitSheet open={kitOpen} onClose={() => setKitOpen(false)} />
    </div>
  );
}

function ToolForm({ value, onClose }: { value: (Omit<ToolItem, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) | null; onClose: () => void }) {
  const { upsertTool, deleteTool, toast } = useStore();
  const [f, setF] = useState(value);
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    setF(value);
    setConfirmDel(false);
  }, [value]);
  if (!f) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const set = <K extends keyof ToolItem>(k: K, v: ToolItem[K]) => setF((x) => (x ? { ...x, [k]: v } : x));
  const profiles = (Object.keys(TOOL_PROFILES) as ToolProfile[]).filter((p) => TOOL_PROFILES[p].category === f.category);
  return (
    <Sheet
      open={!!value}
      onClose={onClose}
      title={f.id ? 'Upravit nástroj' : 'Nový nástroj'}
      footer={
        <div className="flex gap-2">
          {f.id && (
            <Button
              variant="danger"
              icon="trash"
              onClick={() => {
                if (!confirmDel) return setConfirmDel(true);
                deleteTool(f.id!);
                onClose();
              }}
            >
              {confirmDel ? 'Opravdu?' : ''}
            </Button>
          )}
          <Button
            variant="brass"
            className="flex-1"
            disabled={!f.name.trim()}
            onClick={() => {
              upsertTool({ ...f, name: f.name.trim() });
              toast({ icon: 'toolbox', title: f.id ? 'Nástroj uložen' : 'Nástroj přidán', tone: 'ok' });
              onClose();
            }}
          >
            Uložit
          </Button>
        </div>
      }
    >
      <div className="mb-3 rounded-xl bg-well px-3 py-2">
        <ToolArt profile={f.profile} className="h-20 w-full" />
      </div>
      <Field label="Kategorie">
        <Segmented
          size="sm"
          value={f.category}
          onChange={(c) => {
            const first = (Object.keys(TOOL_PROFILES) as ToolProfile[]).find((p) => TOOL_PROFILES[p].category === c)!;
            setF((x) => (x ? { ...x, category: c, profile: first, position: c === 'tension' ? (first === 'tok-bar' ? 'TOK' : 'BOK') : 'n/a', thickness: c === 'tension' ? '0.050' : x.thickness } : x));
          }}
          options={(Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map((c) => ({ id: c, label: TOOL_CATEGORIES[c].split(' ')[0] }))}
        />
      </Field>
      <Field label="Profil hrotu">
        <div className="flex flex-wrap gap-1.5">
          {profiles.map((p) => (
            <Chip
              key={p}
              active={f.profile === p}
              onClick={() => {
                set('profile', p);
                if (!f.name || Object.values(TOOL_PROFILES).some((x) => x.label === f.name)) set('name', TOOL_PROFILES[p].label);
                if (p === 'tok-bar') set('position', 'TOK');
                if (p === 'bok-wrench' || p === 'twist-wrench') set('position', 'BOK');
              }}
            >
              {TOOL_PROFILES[p].label}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-x-3">
        <Field label="Název">
          <input className="field" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Short Hook" />
        </Field>
        <Field label="Výrobce">
          <input className="field" list="mfr" value={f.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} placeholder="Sparrows" />
          <datalist id="mfr">
            {MANUFACTURERS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Tloušťka oceli">
        <select className="field" value={f.thickness} onChange={(e) => set('thickness', e.target.value as ToolThickness)}>
          {THICKNESSES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id}" / {t.mm} mm
            </option>
          ))}
        </select>
      </Field>
      {f.category === 'tension' && (
        <Field label="Pozice v profilu">
          <Segmented<WrenchPosition>
            size="sm"
            value={f.position}
            onChange={(v) => set('position', v)}
            options={[
              { id: 'TOK', label: 'TOK (nahoře)' },
              { id: 'BOK', label: 'BOK (dole)' },
            ]}
          />
        </Field>
      )}
      <PhotoField value={f.photo} onChange={(v) => set('photo', v)} label="Fotka nástroje" />
      <Field label="Poznámky">
        <textarea className="field min-h-[70px]" value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
    </Sheet>
  );
}

/* ─────────────────────────── Kits (e.g. a folding set) ─────────────────────────── */

function KitCard({
  name,
  tools,
  usage,
  onEdit,
}: {
  name: string;
  tools: ToolItem[];
  usage: Map<string, { count: number; best: number }>;
  onEdit: (t: ToolItem) => void;
}) {
  const { deleteTool, toast } = useStore();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mb-5">
      <GroupLabel>Sada</GroupLabel>
      <div className="card overflow-hidden">
        <div className="flex items-center gap-3 bg-well px-3 py-2">
          <KitFan profiles={tools.filter((t) => t.category !== 'tension').map((t) => t.profile)} className="h-20 w-32 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-[20px] font-semibold leading-tight text-slate-50">{name}</div>
            <div className="text-[13px] font-semibold text-slate-400">
              {tools.filter((t) => t.category !== 'tension').length} planžet · {tools.filter((t) => t.category === 'tension').length} napínák
            </div>
          </div>
        </div>
        {tools.map((t) => {
          const u = usage.get(t.id);
          return (
            <button key={t.id} type="button" onClick={() => onEdit(t)} className="relative flex w-full items-center gap-3 px-4 py-2 text-left transition active:bg-fill">
              {t.photo ? (
                <img src={t.photo} alt="" className="h-9 w-14 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-lg bg-well px-1">
                  <ToolArt profile={t.profile} variant="tip" className="h-full w-full" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold text-slate-50">{t.name}</span>
                <span className="block text-[12px] font-semibold text-slate-400">{t.name === TOOL_PROFILES[t.profile].label ? thicknessLabel(t.thickness) : TOOL_PROFILES[t.profile].label}</span>
              </span>
              <span className="text-[12px] font-bold text-slate-500">{u ? `${u.count}× · ${formatTime(u.best, { dnfLabel: '—' })}` : 'nepoužito'}</span>
              <span className="absolute bottom-0 left-[86px] right-0 h-[2px] bg-sep" />
            </button>
          );
        })}
        <button
          type="button"
          className="w-full px-4 py-3 text-center text-[15px] font-extrabold text-red-300 active:bg-fill"
          onClick={() => {
            if (!confirm) return setConfirm(true);
            tools.forEach((t) => deleteTool(t.id));
            toast({ icon: 'trash', title: 'Sada odebrána' });
          }}
        >
          {confirm ? 'Opravdu odebrat celou sadu?' : 'Odebrat sadu'}
        </button>
      </div>
    </div>
  );
}

function KitSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, upsertTool, deleteTool, setTimerConfig, toast } = useStore();
  const [useInTimer, setUseInTimer] = useState(true);
  const samples = data.tools.filter((t) => SAMPLE_TOOL_IDS.includes(t.id));
  const [dropSamples, setDropSamples] = useState(true);
  const add = (kit: Kit) => {
    if (dropSamples) {
      // keep example tools that already have attempts recorded with them
      samples.filter((t) => !data.solves.some((sv) => sv.pickId === t.id || sv.tensionId === t.id)).forEach((t) => deleteTool(t.id));
    }
    const added = kit.tools.map((t) => upsertTool({ ...t, manufacturer: kit.brand, notes: '', kit: kit.name }));
    if (useInTimer) {
      const pick = added.find((t) => t.category === 'pick');
      const wrench = added.find((t) => t.category === 'tension');
      setTimerConfig({ pickId: pick?.id ?? null, tensionId: wrench?.id ?? null });
    }
    toast({ icon: 'toolbox', title: `${kit.name} přidána`, body: `${kit.tools.length} nástrojů ve Výbavě`, tone: 'ok' });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Přidat sadu">
      <p className="mb-3 px-1 text-[15px] font-semibold text-slate-400">Přidá všechny nástroje ze sady najednou. Každý si pak můžeš upravit nebo smazat.</p>
      {KITS.map((kit) => {
        return (
          <div key={kit.id} className="card overflow-hidden">
            <div className="bg-well p-2">
              <KitFan profiles={kit.tools.filter((t) => t.category !== 'tension').map((t) => t.profile)} className="mx-auto h-36 w-full max-w-xs" />
            </div>
            <div className="p-4">
              <div className="font-display text-[19px] font-semibold text-slate-50">{kit.name}</div>
              <p className="mt-0.5 text-[15px] font-semibold text-slate-400">{kit.desc}</p>
              <ul className="mt-3 space-y-1.5">
                {kit.tools.map((t) => (
                  <li key={t.name} className="flex items-center gap-3 text-[15px] text-slate-200">
                    <span className="flex h-7 w-12 shrink-0 items-center justify-center rounded-md bg-well px-1">
                      <ToolArt profile={t.profile} variant="tip" className="h-full w-full" />
                    </span>
                    {t.name}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2.5 rounded-2xl bg-fill px-3.5 py-3 text-[14px] text-slate-300">
                <Icon name="sparkles" size={16} className="mt-0.5 shrink-0 text-brass-500" />
                <span>{kit.tip}</span>
              </div>
            </div>
          </div>
        );
      })}
      <div className="card mt-3 divide-y divide-sep">
        <label className="flex items-center justify-between gap-3 px-4 py-3">
          <span>
            <span className="block text-[16px] font-bold text-slate-50">Používat ve Stopkách</span>
            <span className="block text-[13px] font-semibold text-slate-400">Nastaví první hák a napínák ze sady</span>
          </span>
          <Switch checked={useInTimer} onChange={setUseInTimer} label="Používat ve Stopkách" />
        </label>
        {samples.length > 0 && (
          <label className="flex items-center justify-between gap-3 px-4 py-3">
            <span>
              <span className="block text-[16px] font-bold text-slate-50">Odebrat ukázkové nástroje</span>
              <span className="block text-[13px] font-semibold text-slate-400">Ty, které jsi nikdy nepoužil</span>
            </span>
            <Switch checked={dropSamples} onChange={setDropSamples} label="Odebrat ukázkové nástroje" />
          </label>
        )}
      </div>
      {KITS.map((kit) => {
        const have = data.tools.some((t) => t.kit === kit.name);
        return (
          <Button key={kit.id} variant="brass" size="lg" icon={have ? 'check' : 'plus'} className="mt-4 w-full" disabled={have} onClick={() => add(kit)}>
            {have ? 'Tuhle sadu už máš' : `Přidat ${kit.name.toLowerCase()}`}
          </Button>
        );
      })}
    </Sheet>
  );
}

/* ─────────────────────────── Catalogue & next lock ─────────────────────────── */

function CatalogSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (c: CatalogLock) => void }) {
  const [q, setQ] = useState('');
  const list = LOCK_CATALOG.filter((c) => `${c.brand} ${c.name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Sheet open={open} onClose={onClose} title="Katalog zámků" tall>
      <input className="field" placeholder="Hledat (např. 140, ABUS)" value={q} onChange={(e) => setQ(e.target.value)} />
      {BELTS.map((b) => {
        const items = list.filter((c) => c.belt === b.id);
        if (!items.length) return null;
        return (
          <div key={b.id}>
            <GroupLabel dot={b.color}>{b.label} pás</GroupLabel>
            <ListGroup>
              {items.map((c, i) => (
                <button key={c.id} type="button" onClick={() => onPick(c)} className="relative flex w-full items-start gap-3 px-4 py-2.5 text-left transition active:bg-fill">
                  <LockTile belt={c.belt} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold text-slate-50">
                      {c.brand} {c.name}
                    </span>
                    <span className="block text-[13px] font-semibold leading-snug text-slate-400">
                      {c.pins} stavítek · {c.security}
                    </span>
                  </span>
                  {i < items.length - 1 && <span className="absolute bottom-0 left-[64px] right-0 h-[2px] bg-sep" />}
                </button>
              ))}
            </ListGroup>
          </div>
        );
      })}
      <p className="mt-4 px-1 text-[12px] leading-relaxed text-slate-500">
        Pásy podle komunity LockPickers United. Výrobci občas mění stavítka mezi verzemi, takže skutečný obsah tvého kusu se může lišit. Nenašel jsi svůj zámek? Zavři katalog a vyplň ho ručně.
      </p>
    </Sheet>
  );
}

/** "Where next": recommends the next belt's locks from what the user can already open. */
function NextLockCard({ onAdd }: { onAdd: (c: CatalogLock) => void }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const rec = useMemo(() => {
    const opens = (id: string) => data.solves.filter((s) => s.lockId === id && s.penalty !== 'DNF').length;
    const mastered = data.locks.filter((l) => opens(l.id) >= 3);
    const level = Math.max(-1, ...mastered.map((l) => beltRank(l.belt)));
    const ownedKeys = data.locks.map((l) => catalogKey(l.brand, l.name));
    // "American Lock 1100 Series" counts as the catalogue's "American Lock 1100"
    const owned = { has: (k: string) => ownedKeys.some((o) => o.includes(k) || k.includes(o)) };
    let target = level + 1;
    let picks: CatalogLock[] = [];
    while (target < BELTS.length && !picks.length) {
      picks = LOCK_CATALOG.filter((c) => beltRank(c.belt) === target && !owned.has(catalogKey(c.brand, c.name)));
      target++;
    }
    // nothing higher in the catalogue: suggest other locks on the same belt
    let sameLevel = false;
    if (!picks.length && level >= 0) {
      picks = LOCK_CATALOG.filter((c) => beltRank(c.belt) === level && !owned.has(catalogKey(c.brand, c.name)));
      sameLevel = picks.length > 0;
    }
    const best = mastered.sort((a, b) => beltRank(b.belt) - beltRank(a.belt))[0];
    // closest lock to being mastered, to encourage finishing it
    const almost = data.locks
      .filter((l) => opens(l.id) > 0 && opens(l.id) < 3)
      .sort((a, b) => opens(b.id) - opens(a.id))[0];
    return { level, best, picks: picks.slice(0, 3), sameLevel, almost, almostLeft: almost ? 3 - opens(almost.id) : 0 };
  }, [data.locks, data.solves]);

  if (!rec.picks.length && !rec.almost) return null;
  const levelBelt = rec.level >= 0 ? BELTS[rec.level] : null;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="card press mt-4 flex w-full items-center gap-3 px-4 py-3 text-left active:shadow-none">
        <Icon name="sparkles" size={22} strokeWidth={2.4} className="shrink-0 text-brass-500" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[19px] font-semibold leading-tight text-slate-50">Kam dál?</span>
          <span className="block truncate text-[13px] font-semibold text-slate-400">
            {rec.almost ? `${rec.almost.brand} ${rec.almost.name}: ještě ${rec.almostLeft}× otevřít` : `${rec.picks.length} tipy na další zámek`}
          </span>
        </span>
        <Icon name="chevronDown" size={18} strokeWidth={3} className="shrink-0 text-slate-500" />
      </button>
    );
  return (
    <div className="card mt-4 overflow-hidden">
      <div className="px-4 pb-2 pt-3.5" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--tint) 14%, transparent), transparent)' }}>
        <button type="button" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 text-left font-display text-[22px] font-semibold text-slate-50">
          <Icon name="sparkles" size={22} strokeWidth={2.4} className="text-brass-500" /> <span className="flex-1">Kam dál?</span>
          <Icon name="chevronDown" size={18} strokeWidth={3} className="rotate-180 text-slate-500" />
        </button>
        <p className="mt-0.5 text-[13px] font-semibold leading-snug text-slate-400">
          {levelBelt && rec.best
            ? `Zvládáš ${levelBelt.label.toLowerCase()} pás (${rec.best.brand} ${rec.best.name}). ${rec.sameLevel ? 'Na stejné úrovni můžeš zkusit:' : rec.picks.length ? 'Další krok:' : ''}`
            : 'Zámek máš „zvládnutý“, když ho otevřeš aspoň 3×. Začni tady:'}
        </p>
        {rec.almost && (
          <p className="mt-2 inline-block rounded-xl bg-brass-500 px-3 py-1 text-[13px] font-extrabold text-white shadow-[0_2px_0_var(--tint-shade)]">
            {rec.almost.brand} {rec.almost.name}: ještě {rec.almostLeft}× otevřít a máš ho.
          </p>
        )}
      </div>
      {rec.picks.map((c, i) => (
        <button key={c.id} type="button" onClick={() => onAdd(c)} className="relative flex w-full items-start gap-3 px-4 py-2.5 text-left transition active:bg-fill">
          <LockTile belt={c.belt} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-[16px] font-bold text-slate-50">
              {c.brand} {c.name} <BeltBadge belt={c.belt} size="sm" />
            </span>
            <span className="block text-[13px] font-semibold leading-snug text-slate-400">{c.teaches}</span>
          </span>
          <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brass-500 text-white shadow-[0_2px_0_var(--tint-shade)]">
            <Icon name="plus" size={17} strokeWidth={3} />
          </span>
          {i < rec.picks.length - 1 && <span className="absolute bottom-0 left-[64px] right-0 h-[2px] bg-sep" />}
        </button>
      ))}
      {rec.picks.length > 0 && <p className="px-4 pb-3 pt-1 text-[12px] font-semibold text-slate-500">Až ho budeš mít, klepni na něj a přidej ho do sbírky.</p>}
    </div>
  );
}
