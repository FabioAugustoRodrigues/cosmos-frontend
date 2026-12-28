/** Base resolution of the game, in pixels (RF90). */
export const SCREEN_WIDTH = 640;
export const SCREEN_HEIGHT = 360;

export interface WindowSize {
  /** Size of the browser window, in CSS pixels. */
  width: number;
  height: number;
  /** Physical pixels for each CSS pixel. It is not 1 on many laptops. */
  pixelRatio: number;
}

/**
 * How many physical pixels each game pixel takes. Always a whole number, so that every pixel of
 * the art has the same size, and never less than 1.
 */
export function wholeScale({ width, height, pixelRatio }: WindowSize): number {
  const scale = Math.min(
    (width * pixelRatio) / SCREEN_WIDTH,
    (height * pixelRatio) / SCREEN_HEIGHT,
  );

  return Math.max(1, Math.floor(scale));
}

/** The zoom Phaser must apply to the canvas, in CSS pixels. */
export function canvasZoom(size: WindowSize): number {
  return wholeScale(size) / size.pixelRatio;
}
