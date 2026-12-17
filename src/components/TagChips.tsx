import { SOLVE_TAGS, toggleTag } from '../data/solveTags';

/** "What happened?" chips under an attempt. Tapping toggles; problems link to advice in Statistiky. */
export function TagChips({ tags, onChange, compact, row }: { tags?: string[]; onChange: (t: string[]) => void; compact?: boolean; row?: boolean }) {
  const on = tags ?? [];
  return (
    <div
      className={row ? 'scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 wide:mx-0 wide:flex-wrap wide:px-0' : `flex flex-wrap gap-1.5 ${compact ? '' : 'justify-center'}`}
      role="group"
      aria-label="Co se při pokusu dělo"
    >
      {SOLVE_TAGS.map((t) => {
        const active = on.includes(t.id);
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(toggleTag(on, t.id))}
            className={`press shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-[13px] font-medium transition-colors ${
              active
                ? t.method
                  ? 'border-transparent bg-brass-500 text-ink-950'
                  : t.good
                  ? 'border-transparent bg-[#177d6e] text-white'
                  : 'border-transparent bg-slate-50 text-ink-950'
                : 'border-edge bg-card text-slate-400'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
