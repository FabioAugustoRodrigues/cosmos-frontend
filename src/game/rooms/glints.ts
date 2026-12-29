import type { Target } from './reach';
import type { Area, Position } from './room';

/** From time to time, each glint has a stronger light, which lasts much less than the wait. */
const FLASH_EVERY = 5200;
const FLASH_TIME = 700;

/** A target and the place of its star. */
export interface MarkedTarget extends Target {
  star: Position;
}

/**
 * How strong the flash of this glint is now, from 0 to 1. Each one has its own moment, so that the
 * screen never blinks as a whole (RN126).
 */
export function flashAt(time: number, id: string): number {
  let start = 0;
  for (const letter of id) start = (start * 31 + letter.charCodeAt(0)) % FLASH_EVERY;

  const passed = (time + start) % FLASH_EVERY;
  return passed < FLASH_TIME ? Math.sin((passed / FLASH_TIME) * Math.PI) : 0;
}

/** From a place to the closest side of the area. Inside it, zero. */
export function distanceTo({ x, y, width, height }: Area, from: Position): number {
  const across = Math.max(x - from.x, 0, from.x - (x + width));
  return Math.hypot(across, Math.max(y - from.y, 0, from.y - (y + height)));
}
