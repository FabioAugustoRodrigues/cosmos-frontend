/** Colors of the palette in ../cosmos-docs/design/art-and-sound.md. */
export const SMOKE_BLACK = '#1A1A1A';
export const GRAPHITE = '#303030';
export const SILVER_GRAY = '#606060';
export const LIGHT_SILVER = '#909090';
export const IVORY = '#D9D2C4';
export const OLD_GOLD = '#786048';
export const DUST_BLUE = '#486078';
export const LED_RED = '#B5361F';

/** The same color in the format of Phaser shapes. */
export function colorNumber(color: string): number {
  return Number.parseInt(color.slice(1), 16);
}
