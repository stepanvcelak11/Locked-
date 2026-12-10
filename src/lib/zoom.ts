import type { NavIntent } from '../store/AppStore';
import type { TabId } from '../types';

/** A tap on a desk object: the section colour grows out of the object, then the section opens. */
export interface ZoomRequest {
  rect: { left: number; top: number; width: number; height: number };
  color: string;
  tab: TabId;
  extra?: Omit<NavIntent, 'tab' | 'stamp'>;
}

export function zoomTo(req: ZoomRequest) {
  window.dispatchEvent(new CustomEvent<ZoomRequest>('locked:zoom', { detail: req }));
}
