import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { readPhoto } from '../lib/photo';

/** Optional photo picker for forms: a small row, a preview once there is a photo. */
export function PhotoField({ value, onChange, label = 'Fotka' }: { value?: string; onChange: (v: string | undefined) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    setErr('');
    try {
      onChange(await readPhoto(f));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Fotku se nepodařilo načíst.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-3">
      <span className="mb-1 block px-1 text-[13px] font-semibold text-slate-400">{label} (nepovinné)</span>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? undefined)} />
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt="" className="h-20 w-20 rounded-xl object-cover" />
          <div className="flex flex-col items-start gap-1">
            <button type="button" className="text-[15px] font-extrabold text-brass-500" onClick={() => ref.current?.click()}>
              Změnit fotku
            </button>
            <button type="button" className="text-[15px] text-red-300" onClick={() => onChange(undefined)}>
              Odebrat
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => ref.current?.click()} className="flex w-full items-center gap-2 rounded-xl bg-fill px-3 py-2.5 text-[15px] text-slate-300">
          <Icon name="plus" size={16} /> {busy ? 'Načítám…' : 'Přidat fotku'}
        </button>
      )}
      {err && <span className="mt-1 block px-1 text-[12px] text-red-300">{err}</span>}
    </div>
  );
}
