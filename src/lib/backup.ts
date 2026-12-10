import type { AppData } from '../types';

const KEY = 'locked.lastBackup';
const DAY = 86_400_000;

export function lastBackup(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function markBackup() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('locked:backup'));
}

/** Enough of your own data that losing it would hurt, and no backup for a month (or ever). */
export function backupDue(d: AppData, now = Date.now()): boolean {
  const own = d.solves.length + d.locks.length * 3 + d.tools.length;
  if (own < 15) return false;
  const last = lastBackup();
  if (!last) return true;
  const newer = d.solves.filter((s) => s.date > last).length;
  return now - last > 30 * DAY && newer > 0;
}

/** Ask the browser not to evict our localStorage under storage pressure (Safari clears idle sites after 7 days otherwise). */
export async function requestPersist(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function isPersisted(): Promise<boolean | null> {
  try {
    return navigator.storage?.persisted ? await navigator.storage.persisted() : null;
  } catch {
    return null;
  }
}
