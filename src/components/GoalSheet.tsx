import { useMemo } from 'react';
import { useStore } from '../store/AppStore';
import { GroupLabel, Segmented, Sheet } from './ui';
import { effectiveTime } from '../lib/stats';
import { formatDuration, plural } from '../lib/format';

const DAY = 86_400_000;

/** Weekly goal: minutes of practice and days with practice, with where you stand this week. */
export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings } = useStore();
  const min = data.settings.weekGoalMin ?? 30;
  const days = data.settings.weekGoalDays ?? 3;
  const week = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    const from = d.getTime() - 6 * DAY;
    const ss = data.solves.filter((x) => x.date >= from);
    const dk = (t: number) => new Date(t).setHours(0, 0, 0, 0);
    return {
      time: ss.reduce((a, x) => a + (Number.isFinite(effectiveTime(x)) ? effectiveTime(x) : x.time), 0),
      days: new Set(ss.map((x) => dk(x.date))).size,
    };
  }, [data.solves]);
  const goalMs = min * 60_000;
  const pTime = Math.min(1, week.time / goalMs);
  const pDays = Math.min(1, week.days / days);
  return (
    <Sheet open={open} onClose={onClose} title="Týdenní cíl">
      <div className="card p-4">
        <Bar label="Čas s otevíráním" value={`${formatDuration(week.time)} z ${formatDuration(goalMs)}`} p={pTime} color="#d9791f" />
        <div className="h-3" />
        <Bar label="Dny s tréninkem" value={`${week.days} z ${days}`} p={pDays} color="#3a62c9" />
        <p className="mt-3 text-[13px] text-slate-400">
          {pTime >= 1 && pDays >= 1
            ? 'Tenhle týden máš splněno.'
            : `Ještě ${pTime < 1 ? formatDuration(goalMs - week.time) : ''}${pTime < 1 && pDays < 1 ? ' a ' : ''}${pDays < 1 ? `${days - week.days} ${plural(days - week.days, 'den', 'dny', 'dní')} s tréninkem` : ''}. Počítá se posledních 7 dní.`}
        </p>
      </div>
      <p className="mt-4 px-1 text-[15px] text-slate-400">Krátce a často je lepší než jednou dlouho. Prsty si pamatují pocit z napínáku jen pár dní.</p>
      <GroupLabel>Čas s otevíráním za týden</GroupLabel>
      <Segmented
        value={String(min)}
        onChange={(v) => updateSettings({ weekGoalMin: +v })}
        options={[15, 30, 60, 120].map((m) => ({ id: String(m), label: m < 60 ? `${m} min` : `${m / 60} h` }))}
      />
      <GroupLabel>Dny s tréninkem</GroupLabel>
      <Segmented
        value={String(days)}
        onChange={(v) => updateSettings({ weekGoalDays: +v })}
        options={[2, 3, 5, 7].map((d) => ({ id: String(d), label: `${d} ${plural(d, 'den', 'dny', 'dní')}` }))}
      />
      <p className="mt-3 px-1 text-[13px] text-slate-500">Počítá se čas změřený stopkami. Cíl uvidíš v kroužcích ve Statistikách a v přesýpacích hodinách na stole.</p>
    </Sheet>
  );
}

function Bar({ label, value, p, color }: { label: string; value: string; p: number; color: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[14px]">
        <span className="font-medium text-slate-100">{label}</span>
        <span className="font-mono text-[13px] text-slate-400">{value}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sep">
        <div className="h-full rounded-full" style={{ width: `${p * 100}%`, background: color }} />
      </div>
    </div>
  );
}
