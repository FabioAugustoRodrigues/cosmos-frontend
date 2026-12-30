import type { Area, Position } from '../rooms/room';

/** How far from its area a part of the music is still heard, in pixels. */
const HEARD_FROM = 300;
/** How long the music takes to go from silence to its whole strength, in seconds. */
const RISE_TIME = 2.5;
/** While someone speaks, so that the voices are clear. */
const WHILE_TALKING = 0.4;

/** How strong a part of the music should be for who stands here, from 0 to 1 (RN137). */
export function musicAt(feet: Position, area: Area, isTalking: boolean): number {
  const across = Math.max(area.x - feet.x, 0, feet.x - (area.x + area.width));
  const down = Math.max(area.y - feet.y, 0, feet.y - (area.y + area.height));
  const near = Math.max(0, 1 - Math.hypot(across, down) / HEARD_FROM);
  return near * (isTalking ? WHILE_TALKING : 1);
}

/** The music never jumps: it goes little by little to the strength it should have. */
export function towards(strength: number, wanted: number, seconds: number): number {
  const step = seconds / RISE_TIME;
  return strength + Math.max(-step, Math.min(step, wanted - strength));
}
