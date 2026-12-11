/**
 * The magnifying glass on the desk shows real pages: a second copy of the app runs in a
 * small iframe with ?peek. That copy only looks: it never saves, plays sounds, vibrates,
 * asks for the microphone, shows toasts or touches the history.
 */
export const PEEK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('peek');
