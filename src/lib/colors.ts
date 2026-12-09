/** Bright, playful system palette – used for icon tiles, rings and charts. */
export const IOS = {
  blue: '#4a5cff',
  green: '#1fbf5a',
  orange: '#ff8a1f',
  red: '#ff4757',
  purple: '#9b4dff',
  indigo: '#6c5cff',
  teal: '#12b5a6',
  cyan: '#1fb0f0',
  mint: '#14c9a8',
  pink: '#ff4f8b',
  yellow: '#ffbf1a',
  brown: '#b07f55',
  gray: '#8a85a3',
} as const;

/** Each tab's own colour (light / dark), mirrored from the CSS --tint values. */
export const SECTION = {
  library: '#f2650c',
  arcade: '#8b45f0',
  timer: '#4a5cff',
  stats: '#ec2d6a',
  gear: '#0a9a8c',
} as const;
