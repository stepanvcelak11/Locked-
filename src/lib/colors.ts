/** Calm workshop palette – used for icon tiles, rings and charts. */
export const IOS = {
  blue: '#3a62c9',
  green: '#2e9a5a',
  orange: '#d9791f',
  red: '#d24545',
  purple: '#7a55d0',
  indigo: '#5a5fd0',
  teal: '#1d9488',
  cyan: '#2a92c4',
  mint: '#23a88c',
  pink: '#cc4f78',
  yellow: '#d9a21a',
  brown: '#9a7050',
  gray: '#81848b',
} as const;

/** Each tab's own colour (light / dark), mirrored from the CSS --tint values. */
export const SECTION = {
  library: '#c2601c',
  arcade: '#7050c4',
  timer: '#3a62c9',
  stats: '#bf3d60',
  gear: '#177d6e',
} as const;
