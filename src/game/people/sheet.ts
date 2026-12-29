import { type Side, SIDES } from '../../core/scenes/script.ts';
import type { Area, Position } from '../rooms/room.ts';

/**
 * The columns of the image of someone who walks: standing, and then the four moments of the walk.
 * The rows are the sides, in the order of SIDES. The format is in docs/content.md.
 */
const COLUMNS = 5;
const WALK_FRAMES = COLUMNS - 1;

export const FRAME_WIDTH = 32;
export const FRAME_HEIGHT = 48;
/** Two people who carry something together are a single drawing, three times wider. */
export const WIDE_FRAME = FRAME_WIDTH * 3;
/** From the feet to the bottom of the image. */
export const BELOW_FEET = 4;

/** How far a person walks with each drawing, so that the feet do not slide. */
const FRAME_DISTANCE = 9;

/** How long each drawing shows when they play with the time, in milliseconds. */
const DRAWING_TIME = 110;

/** Someone still who is alive (RF96): the columns are the eyes, and the rows are the breath. */
const IDLE_LOOKS = ['left', 'front', 'right', 'closed'] as const;
export const IDLE_COLUMNS = IDLE_LOOKS.length;
export const IDLE_ROWS = 3;

/** Where the drawing with these eyes and this moment of the breath is. */
export function idleFrameAt(look: (typeof IDLE_LOOKS)[number], breath: number) {
  return { column: IDLE_LOOKS.indexOf(look), row: Math.min(breath, IDLE_ROWS - 1) };
}

/** The drawings of `_idle` have the same size as the still one, to stay in the same place. */
export function isIdleSheet(
  sheet: { width: number; height: number },
  still: { width: number; height: number },
): boolean {
  return sheet.width === still.width * IDLE_COLUMNS && sheet.height === still.height * IDLE_ROWS;
}

/** An image of another size has a single drawing, such as someone sitting. */
export function isWalkSheet(width: number, height: number): boolean {
  const widths = [FRAME_WIDTH, WIDE_FRAME].map((frame) => frame * COLUMNS);
  return widths.includes(width) && height === FRAME_HEIGHT * SIDES.length;
}

/** Someone who floats: the rows are the sides, and the columns play with the time (RF59). */
export function isFloatSheet(width: number, height: number): boolean {
  return (
    height === FRAME_HEIGHT * SIDES.length &&
    width > FRAME_WIDTH &&
    width % FRAME_WIDTH === 0 &&
    !isWalkSheet(width, height)
  );
}

/** A single row of drawings that play with the time, the same for every side (RF59). */
export function isStrip(width: number, height: number): boolean {
  return height === FRAME_HEIGHT && width > FRAME_WIDTH && width % FRAME_WIDTH === 0;
}

/** The drawing of an image this wide, this long after it appeared. After the last, the first. */
export function playingColumn(time: number, width: number): number {
  return Math.floor(time / DRAWING_TIME) % (width / FRAME_WIDTH);
}

const DIRECTIONS: Record<Side, Position> = {
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function directionOf(side: Side): Position {
  return DIRECTIONS[side];
}

/** The side to draw. On an exact diagonal, the person does not turn without need. */
export function sideOf({ x, y }: Position, current: Side): Side {
  if (x === 0 && y === 0) return current;

  const horizontal = x < 0 ? 'left' : 'right';
  const vertical = y < 0 ? 'up' : 'down';
  // The computer does not give the two parts of a diagonal exactly the same length.
  if (Math.abs(Math.abs(x) - Math.abs(y)) < 0.01) {
    return current === vertical ? vertical : horizontal;
  }
  return Math.abs(x) > Math.abs(y) ? horizontal : vertical;
}

/** The flame of a candle in the hands, from the feet. From behind, the body hides it. */
const FLAMES: Record<Side, Position> = {
  down: { x: -2, y: -32 },
  up: { x: -2, y: -32 },
  left: { x: -9, y: -32 },
  right: { x: 5, y: -32 },
};
const FLAME_SIZE = { width: 4, height: 7 };

/** Where the flame that someone carries is (RF59). */
export function flameAt({ x, y }: Position, side: Side, walked: number): Area {
  // In these moments of the walk, the whole body is one pixel higher.
  const isHigher = [2, 4].includes(frameAt(side, walked).x / FRAME_WIDTH);
  const flame = FLAMES[side];
  return { x: x + flame.x, y: y + flame.y - (isHigher ? 1 : 0), ...FLAME_SIZE };
}

/** The place of the drawing in the image, after walking this distance. Standing is 0. */
export function frameAt(side: Side, walked: number): Position {
  const column = walked === 0 ? 0 : 1 + (Math.floor(walked / FRAME_DISTANCE) % WALK_FRAMES);
  return { x: column * FRAME_WIDTH, y: SIDES.indexOf(side) * FRAME_HEIGHT };
}
