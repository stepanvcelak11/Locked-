import { useEffect, useRef } from 'react';

/**
 * Back-button layers. Every open sheet or sub-page pushes one history entry, so the
 * phone's back gesture (or the browser's Back) closes the top layer first instead of
 * leaving the section. Closing a layer from the UI removes its entry again.
 */
interface Layer {
  id: number;
  close: () => void;
}

const stack: Layer[] = [];
let seq = 0;
let skipPops = 0;
// a layer opened while an earlier close is still travelling back waits for it
let pendingPushes = 0;

function push() {
  history.pushState({ ...history.state, layers: stack.length - pendingPushes + 1 }, '');
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (skipPops > 0) {
      skipPops--;
      if (skipPops === 0)
        while (pendingPushes > 0) {
          push();
          pendingPushes--;
        }
      return;
    }
    const depth = (history.state?.layers as number | undefined) ?? 0;
    while (stack.length > depth) stack.pop()!.close();
  });
}

function openLayer(close: () => void): number {
  const id = ++seq;
  stack.push({ id, close });
  if (skipPops > 0) pendingPushes++;
  else history.pushState({ ...history.state, layers: stack.length }, '');
  return id;
}

function closeLayer(id: number) {
  const i = stack.findIndex((l) => l.id === id);
  if (i < 0) return; // already closed by Back
  const n = stack.length - i;
  stack.splice(i);
  // the newest layers may still be waiting for their history entry
  const unpushed = Math.min(pendingPushes, n);
  pendingPushes -= unpushed;
  if (n - unpushed > 0) {
    skipPops++;
    history.go(-(n - unpushed));
  }
}

export function layerCount() {
  return stack.length;
}

/** Forget all open layers (the section is being left); returns how many history entries they hold. */
export function dropLayers(): number {
  const n = stack.length - pendingPushes;
  stack.length = 0;
  pendingPushes = 0;
  return n;
}

/** While `active`, Back calls `close` instead of navigating away. */
export function useBackLayer(active: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!active) return;
    const id = openLayer(() => closeRef.current());
    return () => closeLayer(id);
  }, [active]);
}
