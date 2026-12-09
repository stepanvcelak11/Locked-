import { beltOf } from '../data/labels';
import { formatTime } from './format';
import type { Belt } from '../types';

export interface RecordCard {
  time: number;
  lock: string;
  belt?: Belt;
  technique?: string;
  date: number;
  /** e.g. "Osobní rekord" or "Nový rekord!" */
  title?: string;
}

const FONT = "'Fredoka Variable', 'Nunito Variable', system-ui, sans-serif";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a 1080×1350 (Instagram portrait) card for a personal record. */
export async function renderRecordCard(c: RecordCard): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  try {
    await document.fonts?.load("700 64px 'Fredoka Variable'");
    await document.fonts?.ready;
  } catch {
    /* fonts API missing */
  }

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1a8cff');
  g.addColorStop(0.55, '#3b5bdb');
  g.addColorStop(1, '#5e3bd6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // soft pins motif
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#fff';
  [180, 330, 480, 630, 780, 930].forEach((x, i) => {
    const h = 110 + ((i * 97) % 90);
    roundRect(ctx, x - 40, H - h - 40, 80, h, 24);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // padlock mark + wordmark
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(120, 150, 34, Math.PI, 0);
  ctx.lineTo(154, 182);
  ctx.moveTo(86, 150);
  ctx.lineTo(86, 182);
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  roundRect(ctx, 66, 176, 108, 82, 18);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 58px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Locked', 200, 205);

  ctx.textAlign = 'center';
  ctx.font = `600 54px ${FONT}`;
  ctx.globalAlpha = 0.9;
  ctx.fillText(c.title ?? 'Osobní rekord', W / 2, 430);
  ctx.globalAlpha = 1;

  ctx.font = `800 230px ${FONT}`;
  ctx.fillText(formatTime(c.time), W / 2, 600);
  ctx.font = `500 44px ${FONT}`;
  ctx.globalAlpha = 0.8;
  ctx.fillText('sekund', W / 2, 735);
  ctx.globalAlpha = 1;

  ctx.font = `700 64px ${FONT}`;
  let lock = c.lock;
  while (ctx.measureText(lock).width > W - 160 && lock.length > 4) lock = lock.slice(0, -2);
  if (lock !== c.lock) lock += '…';
  ctx.fillText(lock, W / 2, 880);

  if (c.belt) {
    const b = beltOf(c.belt);
    const label = `${b.label} pás`;
    ctx.font = `700 40px ${FONT}`;
    const w = ctx.measureText(label).width + 70;
    ctx.fillStyle = b.color;
    roundRect(ctx, W / 2 - w / 2, 935, w, 72, 36);
    ctx.fill();
    ctx.fillStyle = b.text;
    ctx.fillText(label, W / 2, 972);
  }

  ctx.fillStyle = '#fff';
  ctx.font = `500 40px ${FONT}`;
  ctx.globalAlpha = 0.85;
  const meta = [c.technique, new Date(c.date).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ');
  ctx.fillText(meta, W / 2, 1080);
  ctx.globalAlpha = 0.6;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText('Locksport · otevírám jen vlastní zámky', W / 2, 1270);
  ctx.globalAlpha = 1;

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Obrázek se nepodařilo vytvořit.'))), 'image/png'));
}

/** Opens the system share sheet with the card, or downloads it where sharing files is not supported. */
export async function shareRecord(c: RecordCard): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await renderRecordCard(c);
  const file = new File([blob], `locked-rekord-${formatTime(c.time).replace(/[:.]/g, '-')}.png`, { type: 'image/png' });
  const text = `${c.title ?? 'Osobní rekord'}: ${formatTime(c.time)} s – ${c.lock}`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Locked', text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return 'downloaded';
}
