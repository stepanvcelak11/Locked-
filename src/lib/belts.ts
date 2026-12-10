import type { AppData, Belt, LockItem } from '../types';
import { BELTS, beltRank } from '../data/labels';
import { LOCK_CATALOG, catalogKey, type CatalogLock } from '../data/lockCatalog';
import { effectiveTime } from './stats';

/**
 * Your belt, the way the locksport community ranks locks: you hold a belt once you
 * have opened a lock of that belt (or a harder one). The next belt says exactly which
 * locks would get you there – your own unopened ones first, then ones to buy.
 */
export interface BeltProgress {
  /** highest belt you have opened, null before the first opening */
  current: Belt | null;
  /** the belt to aim for next, null at the top */
  next: Belt | null;
  /** the lock that earned the current belt */
  earnedWith: LockItem | null;
  /** your own locks of the next belt (or harder) you have not opened yet */
  ownNext: LockItem[];
  /** catalogue locks of the next belt you do not own */
  buyNext: CatalogLock[];
  /** belts you hold, white first */
  held: Belt[];
}

export function openedLockIds(data: AppData): Set<string> {
  const s = new Set<string>();
  for (const x of data.solves) if (x.lockId && Number.isFinite(effectiveTime(x))) s.add(x.lockId);
  return s;
}

export function beltProgress(data: AppData): BeltProgress {
  const opened = openedLockIds(data);
  let current: Belt | null = null;
  let earnedWith: LockItem | null = null;
  for (const l of data.locks) {
    if (!opened.has(l.id)) continue;
    if (current === null || beltRank(l.belt) > beltRank(current)) {
      current = l.belt;
      earnedWith = l;
    }
  }
  const idx = current ? beltRank(current) : -1;
  const next = idx + 1 < BELTS.length ? BELTS[idx + 1].id : null;
  const owned = new Set(data.locks.map((l) => catalogKey(l.brand, l.name)));
  const ownNext = next
    ? data.locks.filter((l) => !opened.has(l.id) && beltRank(l.belt) >= beltRank(next)).sort((a, b) => beltRank(a.belt) - beltRank(b.belt))
    : [];
  const buyNext = next ? LOCK_CATALOG.filter((c) => c.belt === next && !owned.has(catalogKey(c.brand, c.name))) : [];
  const held = current ? BELTS.slice(0, idx + 1).map((b) => b.id) : [];
  return { current, next, earnedWith, ownNext, buyNext, held };
}
