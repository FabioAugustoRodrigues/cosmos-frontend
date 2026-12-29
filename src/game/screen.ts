/** Base resolution of the game, in pixels (RF90). The game shows about this much in any window. */
export const SCREEN_WIDTH = 640;
export const SCREEN_HEIGHT = 360;

/** The game never shows less than this from top to bottom, except in a very small window. */
const LEAST_HEIGHT = 288;

/** The browser reports sizes such as 1079.9999. */
const TOLERANCE = 0.01;

export interface WindowSize {
  /** Size of the browser window, in CSS pixels. */
  width: number;
  height: number;
  /** Physical pixels for each CSS pixel. It is not 1 on many laptops. */
  pixelRatio: number;
}

export interface View {
  /** What the game shows, in game pixels. */
  width: number;
  height: number;
  /** How many physical pixels each game pixel takes. */
  scale: number;
  /** The zoom Phaser must apply to the canvas, in CSS pixels. */
  zoom: number;
}

/**
 * Fills the window, with no border. Each game pixel takes a whole number of physical pixels, so
 * that all of them have the same size, and the game shows a little more or less of the room.
 */
export function viewOf({ width, height, pixelRatio }: WindowSize): View {
  const [physicalWidth, physicalHeight] = [width * pixelRatio, height * pixelRatio];
  // Rounded up: what does not fit is less than one game pixel, and leaves no gap.
  const viewAt = (scale: number): View => ({
    width: Math.ceil(physicalWidth / scale - TOLERANCE),
    height: Math.ceil(physicalHeight / scale - TOLERANCE),
    scale,
    zoom: scale / pixelRatio,
  });
  const difference = (view: View) => Math.abs(view.height - SCREEN_HEIGHT);

  let best = viewAt(1);
  for (let scale = 2; ; scale++) {
    const view = viewAt(scale);
    if (view.width < SCREEN_WIDTH || view.height < LEAST_HEIGHT) break;
    if (difference(view) <= difference(best)) best = view;
  }

  // A window smaller than the game hides a part of it.
  return {
    ...best,
    width: Math.max(SCREEN_WIDTH, best.width),
    height: Math.max(LEAST_HEIGHT, best.height),
  };
}
