import { PEEK } from './peek';
import type { TabId } from '../types';

/**
 * The desk camera. Desk and section are one plane: tapping an object moves the camera
 * into it, and the section is laid on that plane exactly over the object, already
 * scaled down to the object's size. Both are moved by the same camera, so the object
 * simply grows until it *is* the page – nothing blinks or swaps.
 *
 * Only transform, opacity and clip-path are animated (the first two on the compositor).
 * The desk starts moving at once; the section joins mid-flight when React has built it,
 * with its animation clock set to the desk's, so the two always line up.
 */

const EASE = 'cubic-bezier(0.45, 0, 0.2, 1)';
const DUR_IN = 620;
const DUR_OUT = 560;
const I = 'translate(0px, 0px) scale(1)';

type Rect = { x: number; y: number; w: number; h: number };
type Plan = { T: string; from: string; clipObj: string; clipFull: string };

interface Flight {
  tab: TabId;
  key: string;
  plan: Plan;
  desk: Animation;
  done: boolean;
}

export const camera = {
  /** wrapper around the section page (set by Screens) */
  layer: null as HTMLElement | null,
  flight: null as Flight | null,
  /** true while the camera pulls back to the desk (taps wait for it) */
  returning: false,
  /** Screens lets the outgoing section go once the camera is back on the desk */
  onReturnDone: null as null | (() => void),
};

export const reducedMotion = () => PEEK || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

/**
 * Where the object ends up: the page's column (full width on a phone, a centred column
 * on wider screens), at the top of the screen. The desk scene is scaled from its own
 * top-left corner; the section layer from the viewport's.
 */
function plan(scene: HTMLElement, obj: Element, radius: number): Plan {
  const S = rectOf(scene);
  const R = rectOf(obj);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gw = Math.min(vw, 760);
  const gx = (vw - gw) / 2;
  const gy = 0;
  const s = gw / R.w;
  const gh = R.h * s;
  const tx = gx - S.x - s * (R.x - S.x);
  const ty = gy - S.y - s * (R.y - S.y);
  const r = radius * s;
  return {
    T: `translate(${tx}px, ${ty}px) scale(${s})`,
    from: `translate(${R.x - gx / s}px, ${R.y - gy / s}px) scale(${1 / s})`,
    clipObj: `inset(${gy}px ${vw - gx - gw}px ${Math.max(0, vh - gy - gh)}px ${gx}px round ${r}px)`,
    clipFull: `inset(0px 0px 0px 0px round 0px)`,
  };
}

function topbarBottom() {
  return document.querySelector('[data-topbar]')?.getBoundingClientRect().bottom ?? 0;
}

/** Take the section page out of the flow, onto the camera plane, dressed in its desk material. */
function lift(layer: HTMLElement, key: string, scrollTop: number) {
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '25',
    overflow: 'hidden',
    paddingTop: `${topbarBottom()}px`,
    transformOrigin: '0 0',
    pointerEvents: 'none',
  });
  layer.classList.add('surface');
  layer.dataset.surface = key;
  layer.scrollTop = scrollTop;
}

function drop(layer: HTMLElement | null) {
  if (!layer) return;
  layer.getAnimations().forEach((a) => a.cancel());
  layer.removeAttribute('style');
  layer.classList.remove('surface');
  delete layer.dataset.surface;
}

const surfaceKey = (key: string) => key.replace(/-postit$/, '');
const setBg = (bg: string) => {
  document.documentElement.dataset.bg = bg;
};

/** Fly into `obj`. `go` switches the app to the section; `park` hides the desk afterwards. */
export function flyIn(scene: HTMLElement, obj: HTMLElement, key: string, tab: TabId, radius: number, go: () => void, park: () => void) {
  const p = plan(scene, obj, radius);
  const html = document.documentElement;
  html.style.overflow = 'hidden';
  html.dataset.fly = '';
  const desk = scene.animate([{ transform: I }, { transform: p.T }], { duration: DUR_IN, easing: EASE, fill: 'forwards' });
  const flight: Flight = { tab, key, plan: p, desk, done: false };
  camera.flight = flight;
  const land = () => {
    if (flight.done) return;
    flight.done = true;
    if (camera.flight === flight) camera.flight = null;
    drop(camera.layer);
    park();
    setBg(tab);
    html.style.overflow = '';
    delete html.dataset.fly;
  };
  desk.onfinish = land;
  // never leave the app frozen if a browser drops the finish event
  window.setTimeout(land, DUR_IN + 700);
  go();
}

/** Called by Screens once the section page has been rendered during a flight in. */
export function attachSection(tab: TabId) {
  const f = camera.flight;
  const layer = camera.layer;
  if (!f || f.done || f.tab !== tab || !layer) return;
  lift(layer, surfaceKey(f.key), 0);
  // the camera brings the page in: skip its own fade-in (finished, so it never replays)
  layer.querySelectorAll('.section-in').forEach((el) => el.getAnimations().forEach((a) => a.finish()));
  const timing: KeyframeAnimationOptions = { duration: DUR_IN, easing: EASE, fill: 'forwards' };
  const move = layer.animate([{ transform: f.plan.from }, { transform: I }], timing);
  // the page resolves out of the object's drawing, then unrolls to the whole screen
  const show = layer.animate(
    [
      { clipPath: f.plan.clipObj, opacity: 0, offset: 0 },
      { clipPath: f.plan.clipObj, opacity: 0, offset: 0.1 },
      { clipPath: f.plan.clipObj, opacity: 1, offset: 0.5 },
      { clipPath: f.plan.clipFull, opacity: 1, offset: 1 },
    ],
    timing,
  );
  const sync = () => {
    const t = f.desk.startTime;
    if (t == null || f.done) return;
    move.startTime = t;
    show.startTime = t;
  };
  Promise.all([f.desk.ready, move.ready, show.ready]).then(sync, () => {});
}

/**
 * Back on the desk: the page (still rendered in the layer) shrinks into its object while
 * the camera pulls out. Returns false when there is nothing to fly out of.
 */
export function flyOut(scene: HTMLElement, obj: Element | null, key: string, radius: number): boolean {
  const layer = camera.layer;
  const done = () => {
    camera.returning = false;
    drop(camera.layer);
    const html = document.documentElement;
    html.style.overflow = '';
    delete html.dataset.fly;
    camera.onReturnDone?.();
  };
  setBg('home');
  if (!obj || !layer || reducedMotion()) {
    done();
    if (!reducedMotion()) scene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    return false;
  }
  camera.returning = true;
  const scrollTop = window.scrollY;
  lift(layer, surfaceKey(key), scrollTop);
  window.scrollTo(0, 0);
  const html = document.documentElement;
  html.style.overflow = 'hidden';
  html.dataset.fly = '';
  const p = plan(scene, obj, radius);
  const timing: KeyframeAnimationOptions = { duration: DUR_OUT, easing: EASE, fill: 'forwards' };
  const desk = scene.animate([{ transform: p.T }, { transform: I }], { duration: DUR_OUT, easing: EASE });
  layer.animate([{ transform: I }, { transform: p.from }], timing);
  layer.animate(
    [
      { clipPath: p.clipFull, opacity: 1, offset: 0 },
      { clipPath: p.clipObj, opacity: 1, offset: 0.45 },
      { clipPath: p.clipObj, opacity: 1, offset: 0.7 },
      { clipPath: p.clipObj, opacity: 0, offset: 0.95 },
      { clipPath: p.clipObj, opacity: 0, offset: 1 },
    ],
    timing,
  );
  let finished = false;
  const end = () => {
    if (finished) return;
    finished = true;
    done();
  };
  desk.onfinish = end;
  window.setTimeout(end, DUR_OUT + 700);
  return true;
}
