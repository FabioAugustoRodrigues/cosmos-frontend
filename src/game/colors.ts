/** Colors of the palette in ../cosmos-docs/design/art-and-sound.md. */
export const SMOKE_BLACK = '#1A1A1A';
export const GRAPHITE = '#303030';
export const SILVER_GRAY = '#606060';
export const LIGHT_SILVER = '#909090';
export const IVORY = '#D9D2C4';

/** The dust of Poeira Baixa in the wind. */
export const DUST = '#5698B0';
export const LIGHT_DUST = '#9CC8CA';

/** The light of a candle, the warmest of the scene (RN90). */
export const CANDLELIGHT = '#A8662C';
export const FLAME = '#FFE0A0';

/** What people make by hand: clay, cloth and wool. */
export const RUST = '#C06650';
export const OCHRE = '#C6984E';
export const PLUM = '#A07C9A';
export const CREAM = '#E6D4B6';
export const DARK_BROWN = '#5A3626';

/** The same color in the format of Phaser shapes. */
export function colorNumber(color: string): number {
  return Number.parseInt(color.slice(1), 16);
}
