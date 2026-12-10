import { AnimatePresence, motion } from 'framer-motion';
import { useBackLayer } from '../lib/backstack';
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import type { Belt } from '../types';
import { beltOf } from '../data/labels';

type Variant = 'brass' | 'steel' | 'ghost' | 'danger' | 'ok' | 'outline';

/* Chunky buttons: filled ones sit on a darker 'lip' and sink when pressed. */
const VARIANTS: Record<Variant, string> = {
  brass: 'bg-brass-500 text-white font-extrabold lip press hover:brightness-105',
  steel: 'bg-card text-brass-500 font-extrabold border-2 border-edge lip press [--lip:var(--color-edge)]',
  ghost: 'bg-transparent text-brass-500 font-bold hover:bg-fill active:opacity-60',
  danger: 'bg-bad text-white font-extrabold lip press [--lip:color-mix(in_srgb,var(--color-bad)_70%,#1b1533)]',
  ok: 'bg-ok text-white font-extrabold lip press [--lip:color-mix(in_srgb,var(--color-ok)_70%,#1b1533)]',
  outline: 'bg-card text-slate-100 font-extrabold border-2 border-edge lip press [--lip:var(--color-edge)]',
};

export function Button({
  variant = 'steel',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: IconName }) {
  const sizes = {
    sm: 'min-h-9 px-4 py-1.5 text-[15px] rounded-full gap-1.5',
    md: 'min-h-12 px-4 py-2.5 text-[16px] rounded-2xl gap-2',
    lg: 'min-h-[56px] px-5 py-3.5 text-[18px] rounded-[18px] gap-2',
  };
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center disabled:opacity-40 disabled:pointer-events-none ${VARIANTS[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 17 : 20} strokeWidth={2.4} />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div className={`card ${onClick ? 'press cursor-pointer active:shadow-none' : ''} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
}

/** Section heading. */
export function SectionTitle({ children, action, sub }: { children: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-end justify-between gap-3 px-1 first:mt-0">
      <div className="min-w-0">
        <h2 className="font-display text-[24px] font-semibold leading-tight text-slate-50">{children}</h2>
        {sub && <p className="mt-0.5 text-[14px] font-semibold text-slate-400">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Small heading above a group, with a dot in the section colour. */
export function GroupLabel({ children, dot }: { children: ReactNode; dot?: string }) {
  return (
    <div className="mb-2 mt-7 flex items-center gap-2 px-1 font-display text-[18px] font-semibold text-slate-50">
      <span className="h-3 w-3 shrink-0 rounded-full bg-brass-500 shadow-[inset_0_0_0_1.5px_rgba(27,21,51,0.12)]" style={dot ? { background: dot } : undefined} />
      {children}
    </div>
  );
}

/** Segmented control: the chosen option becomes a filled, raised pill. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className = '',
  size = 'md',
}: {
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={`relative flex rounded-2xl bg-fill p-1 ${className}`}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            className={`relative z-10 flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl font-extrabold ${size === 'sm' ? 'px-2 py-1 text-[12px]' : 'px-2 py-2 text-[14px]'} transition-colors ${
              active ? 'text-white' : 'text-slate-400'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.id).join('')}`}
                className="absolute inset-0 -z-10 rounded-xl bg-brass-500 shadow-[0_3px_0_var(--tint-shade)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active,
  children,
  onClick,
  color,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press whitespace-nowrap rounded-full border-2 px-3.5 py-1.5 text-[14px] font-extrabold ${
        active ? 'border-transparent bg-brass-500 text-white shadow-[0_3px_0_var(--tint-shade)]' : 'border-edge bg-card text-slate-300 shadow-[0_3px_0_var(--color-edge)]'
      }`}
      style={color && active ? { background: color } : undefined}
    >
      {children}
    </button>
  );
}

export function BeltBadge({ belt, size = 'md', showLabel = true }: { belt: Belt; size?: 'sm' | 'md'; showLabel?: boolean }) {
  const b = beltOf(belt);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-extrabold ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`}
      style={{ background: b.color, color: b.text, boxShadow: belt === 'white' || belt === 'black' ? 'inset 0 0 0 1px rgba(120,120,128,0.35)' : undefined }}
      title={`${b.label} pás`}
    >
      <svg width={size === 'sm' ? 10 : 12} height={size === 'sm' ? 10 : 12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M2 12h20M9 12l-3 8M15 12l3 8" />
      </svg>
      {showLabel && b.label}
    </span>
  );
}

/** Bottom sheet with grabber. */
/* Page scroll is frozen while any sheet is open. Counted, not "remember the previous value":
   with a sheet opened from another sheet, closing both at once (Back, leaving the section)
   restored the values in the wrong order and left the page unable to scroll. */
let sheetLocks = 0;
function lockScroll(d: 1 | -1) {
  sheetLocks = Math.max(0, sheetLocks + d);
  document.body.style.overflow = sheetLocks ? 'hidden' : '';
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  tall,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
}) {
  // the phone's Back closes the sheet instead of leaving the page
  useBackLayer(open, onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    lockScroll(1);
    return () => {
      window.removeEventListener('keydown', onKey);
      lockScroll(-1);
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.18 } }}
          // stop catching taps the moment the sheet starts closing, even if the exit animation never reports completion
          exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.18 } }}
        >
          <div className="absolute inset-0 bg-[#1b1533]/50" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={`relative flex w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] bg-ink-950 shadow-2xl sm:rounded-[30px] ${tall ? 'h-[94dvh]' : 'max-h-[94dvh]'}`}
            // a whole transform string + opacity run on the compositor (WAAPI), not frame by frame in JS
            initial={{ transform: 'translateY(64px)', opacity: 0.6 }}
            animate={{ transform: 'translateY(0px)', opacity: 1, transition: { duration: 0.26, ease: [0.2, 0.9, 0.3, 1] } }}
            exit={{ transform: 'translateY(96px)', opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
          >
            <div className="mx-auto mt-2 h-[6px] w-11 rounded-full bg-fill-strong sm:hidden" />
            <div className="relative flex items-center justify-center px-14 pb-2 pt-2.5">
              <div className="truncate font-display text-[20px] font-semibold text-slate-50">{title}</div>
              <button onClick={onClose} className="press absolute right-3 top-1.5 rounded-full border-2 border-edge bg-card p-1.5 text-slate-400" aria-label="Zavřít">
                <Icon name="x" size={18} strokeWidth={3} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
            {footer && <div className="border-t-2 border-edge bg-ink-950 px-4 py-3 pb-[calc(0.75rem+var(--safe-bottom))]">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1.5 block px-1 text-[14px] font-extrabold text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-xs font-semibold text-slate-500">{hint}</span>}
    </label>
  );
}

/** Switch. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${checked ? 'bg-ok' : 'bg-fill-strong'}`}
    >
      <motion.span
        className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_0_rgba(27,21,51,0.25)]"
        animate={{ left: checked ? 22 : 2 }}
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
      />
    </button>
  );
}

export function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; desc?: ReactNode }) {
  return (
    <div className="flex w-full items-center justify-between gap-4 py-2.5 text-left" onClick={() => onChange(!checked)}>
      <span>
        <span className="block text-[16px] font-bold text-slate-50">{label}</span>
        {desc && <span className="block text-[13px] font-semibold text-slate-400">{desc}</span>}
      </span>
      <span onClick={(e) => e.stopPropagation()}>
        <Switch checked={checked} onChange={onChange} label={typeof label === 'string' ? label : undefined} />
      </span>
    </div>
  );
}

/** Coloured rounded icon tile with a small 3D lip. */
export function IconTile({ icon, color, size = 36 }: { icon: IconName; color: string; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center text-white"
      style={{ background: color, width: size, height: size, borderRadius: size * 0.34, boxShadow: `inset 0 -${Math.max(2, Math.round(size / 14))}px 0 rgba(27,21,51,0.22)` }}
    >
      <Icon name={icon} size={Math.round(size * 0.56)} strokeWidth={2.4} />
    </span>
  );
}

/** Grouped list: one chunky card with soft separators. */
export function ListGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card overflow-hidden ${className}`}>{children}</div>;
}

export function ListRow({
  icon,
  color,
  title,
  sub,
  value,
  onClick,
  chevron = !!onClick,
  children,
  last,
}: {
  icon?: IconName;
  color?: string;
  title: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  onClick?: () => void;
  chevron?: boolean;
  children?: ReactNode;
  last?: boolean;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`relative flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2.5 text-left ${onClick ? 'transition active:bg-fill' : ''}`}
    >
      {icon && color && <IconTile icon={icon} color={color} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-snug text-slate-50">{title}</span>
        {sub && <span className="block text-[13px] font-semibold leading-snug text-slate-400">{sub}</span>}
      </span>
      {value != null && <span className="shrink-0 text-[16px] font-bold text-slate-400">{value}</span>}
      {children}
      {chevron && <Icon name="chevronRight" size={18} strokeWidth={3} className="shrink-0 text-slate-600" />}
      {!last && <span className={`absolute bottom-0 right-0 h-[2px] bg-sep ${icon ? 'left-[62px]' : 'left-3.5'}`} />}
    </Tag>
  );
}

export function Stat({ label, value, sub, accent = 'text-slate-50' }: { label: string; value: ReactNode; sub?: ReactNode; accent?: string }) {
  return (
    <div className="card px-3.5 py-3">
      <div className="text-[13px] font-extrabold text-slate-400">{label}</div>
      <div className={`stamp mt-0.5 text-[22px] leading-tight ${accent}`}>{value}</div>
      {sub && <div className="mt-0.5 truncate text-[12px] font-semibold text-slate-500">{sub}</div>}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 rounded-[22px] bg-[var(--tint-soft)] p-4 text-brass-500">
        <Icon name={icon} size={34} strokeWidth={2.2} />
      </div>
      <div className="font-display text-[20px] font-semibold text-slate-50">{title}</div>
      {children && <div className="mt-1 text-[15px] font-semibold text-slate-400">{children}</div>}
    </div>
  );
}

/** Large page title. */
export function PageHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <div className="inline-block max-w-full">
          <h1 className="font-display text-[32px] font-bold leading-[1.05] text-slate-50">{title}</h1>
          {/* drafting-style dimension line under the title */}
          <div className="dimline" aria-hidden="true">
            <svg className="absolute left-0 top-[2px]" width="8" height="9" viewBox="0 0 8 9"><path d="M0 4.5L8 0V9Z" fill="currentColor" /></svg>
            <svg className="absolute right-0 top-[2px]" width="8" height="9" viewBox="0 0 8 9"><path d="M8 4.5L0 0V9Z" fill="currentColor" /></svg>
          </div>
        </div>
        {subtitle && <p className="mt-1 text-[15px] font-semibold text-slate-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function ProgressBar({ value, max = 1, color = 'bg-brass-500' }: { value: number; max?: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1e-9, max)) * 100));
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-fill-strong">
      <motion.div className={`h-full rounded-full shadow-[inset_0_-3px_0_rgba(27,21,51,0.18)] ${color}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
    </div>
  );
}

/** Concentric activity rings (Apple Fitness style). values are 0..1. */
export function Rings({ rings, size = 120 }: { rings: { value: number; color: string; label: string }[]; size?: number }) {
  const stroke = size * 0.105;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={rings.map((r) => `${r.label} ${Math.round(r.value * 100)} %`).join(', ')}>
      {rings.map((r, i) => {
        const rad = size / 2 - stroke / 2 - i * (stroke + 2);
        const c = 2 * Math.PI * rad;
        const v = Math.max(0, Math.min(1, r.value));
        return (
          <g key={r.label} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.color} strokeOpacity={0.2} strokeWidth={stroke} />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={rad}
              fill="none"
              stroke={r.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - v) }}
              transition={{ duration: 1, ease: 'easeOut', delay: i * 0.1 }}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Grouped-list row backed by a native <select> (phones show their own picker). */
export function SelectRow({
  icon,
  color,
  title,
  value,
  onChange,
  options,
  placeholder = '—',
  last,
}: {
  icon: IconName;
  color: string;
  title: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  last?: boolean;
}) {
  const current = options.find((o) => o.value === value)?.label ?? placeholder;
  return (
    <label className="relative flex min-h-[56px] w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 transition active:bg-fill">
      <IconTile icon={icon} color={color} />
      <span className="shrink-0 text-[16px] font-bold text-slate-50">{title}</span>
      <span className="min-w-0 flex-1 truncate text-right text-[16px] font-bold text-brass-500">{current}</span>
      <Icon name="chevronDown" size={16} strokeWidth={3} className="shrink-0 text-slate-600" />
      <select aria-label={title} className="absolute inset-0 cursor-pointer opacity-0" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {!last && <span className="absolute bottom-0 left-[62px] right-0 h-[2px] bg-sep" />}
    </label>
  );
}

/** Chunky "‹ Back" pill used at the top of detail screens. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press mb-3 inline-flex items-center gap-0.5 rounded-full border-2 border-edge bg-card py-1 pl-1.5 pr-3.5 text-[15px] font-extrabold text-brass-500 shadow-[0_3px_0_var(--color-edge)]"
    >
      <Icon name="chevronLeft" size={20} strokeWidth={3} /> {label}
    </button>
  );
}
