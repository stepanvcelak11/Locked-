import { motion } from 'framer-motion';
import type { Belt, LockFormFactor, Mechanism } from '../../types';
import { beltOf } from '../../data/labels';

const STEEL = '#b9c0cc';
const STEEL_DARK = '#7d8594';
const INK = '#17181c';

/**
 * A lock drawn the way it hangs on a collector's pegboard. The body takes the
 * belt colour; a lock you have opened at least once shows its shackle up
 * (padlocks) or its plug turned (cylinders).
 */
export function LockArt({
  formFactor,
  mechanism,
  belt,
  open = false,
  className = '',
}: {
  formFactor: LockFormFactor;
  mechanism: Mechanism;
  belt: Belt;
  open?: boolean;
  className?: string;
}) {
  const b = beltOf(belt);
  const light = belt === 'white' || belt === 'yellow';
  const body = belt === 'white' ? '#eef0f4' : b.color;
  const edge = `color-mix(in srgb, ${body} 70%, ${INK})`;
  const keyway = light ? '#3a3456' : 'rgba(23, 24, 28,0.75)';
  const spring = { type: 'spring' as const, stiffness: 260, damping: 14 };

  if (formFactor === 'padlock' && mechanism === 'disc-detainer') {
    // round disc padlock: the shackle hides inside the body
    return (
      <svg viewBox="0 0 80 100" className={className} aria-hidden="true">
        <motion.path d="M30 46V30a10 10 0 0 1 20 0v16" fill="none" stroke={STEEL} strokeWidth={7} strokeLinecap="round" initial={false} animate={{ y: open ? -10 : 0 }} transition={spring} />
        <circle cx={40} cy={64} r={30} fill={body} stroke={edge} strokeWidth={2} />
        <circle cx={40} cy={64} r={30} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={3} strokeDasharray="30 200" transform="rotate(200 40 64)" />
        <circle cx={40} cy={64} r={9} fill={STEEL} stroke={STEEL_DARK} />
        <motion.path d="M40 58a6 6 0 0 1 0 12z" fill={keyway} initial={false} animate={{ rotate: open ? 90 : 0 }} style={{ originX: '40px', originY: '64px' }} transition={spring} />
      </svg>
    );
  }

  if (formFactor === 'padlock') {
    return (
      <svg viewBox="0 0 80 100" className={className} aria-hidden="true">
        {/* shackle: pops up and the free leg leaves the body when open */}
        <motion.path
          d="M24 48V28a16 16 0 0 1 32 0v20"
          fill="none"
          stroke={STEEL}
          strokeWidth={8}
          strokeLinecap="round"
          initial={false}
          animate={{ y: open ? -12 : 0 }}
          transition={spring}
        />
        <motion.path d="M24 48V28a16 16 0 0 1 32 0v20" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" initial={false} animate={{ y: open ? -12 : 0 }} transition={spring} />
        <rect x={10} y={42} width={60} height={52} rx={11} fill={body} stroke={edge} strokeWidth={2} />
        <rect x={15} y={46} width={50} height={6} rx={3} fill="#fff" opacity={0.28} />
        <rect x={10} y={84} width={60} height={10} rx={0} fill={INK} opacity={0.08} />
        <path d="M40 62a5 5 0 0 1 3 9l2 9h-10l2-9a5 5 0 0 1 3-9z" fill={keyway} />
      </svg>
    );
  }

  if (formFactor === 'cylinder') {
    // euro profile cylinder, seen from the front
    return (
      <svg viewBox="0 0 80 100" className={className} aria-hidden="true">
        <path d="M40 10a20 20 0 0 1 20 20c0 6-3 11-7 14l3 44a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6l3-44c-4-3-7-8-7-14a20 20 0 0 1 20-20z" fill={body} stroke={edge} strokeWidth={2} />
        <circle cx={40} cy={30} r={13} fill={STEEL} stroke={STEEL_DARK} />
        <motion.g initial={false} animate={{ rotate: open ? 90 : 0 }} style={{ originX: '40px', originY: '30px' }} transition={spring}>
          <path d="M38.5 21h3v6l2 3-2 3v6h-3v-5l-2-3 2-3z" fill={keyway} />
        </motion.g>
        <rect x={33} y={60} width={14} height={20} rx={3} fill={INK} opacity={0.12} />
      </svg>
    );
  }

  // rim / cam / other: a round cylinder face
  return (
    <svg viewBox="0 0 80 100" className={className} aria-hidden="true">
      <circle cx={40} cy={50} r={32} fill={body} stroke={edge} strokeWidth={2} />
      <circle cx={40} cy={50} r={18} fill={STEEL} stroke={STEEL_DARK} />
      <motion.g initial={false} animate={{ rotate: open ? 90 : 0 }} style={{ originX: '40px', originY: '50px' }} transition={spring}>
        <path d="M38 37h4v9l3 4-3 4v9h-4v-8l-3-5 3-5z" fill={keyway} />
      </motion.g>
    </svg>
  );
}
