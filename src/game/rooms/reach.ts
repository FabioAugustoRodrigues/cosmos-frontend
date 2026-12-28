import type { Area, Position } from './room';

/** How far from the feet something can be, in pixels. */
export const REACH = 24;

/** Rember must look at it: up to 60 degrees to each side. */
const FACING = 0.5;

export interface Target {
  /** ID of the person or object. */
  id: string;
  area: Area;
}

/** What Rember can interact with: the closest target in front of him (RN113). */
export function targetInReach<T extends Target>(
  { x, y }: Position,
  facing: Position,
  targets: readonly T[],
): T | undefined {
  let closest: T | undefined;
  let shortest = REACH;

  for (const target of targets) {
    const { area } = target;
    const dx = Math.min(area.x + area.width, Math.max(area.x, x)) - x;
    const dy = Math.min(area.y + area.height, Math.max(area.y, y)) - y;
    const distance = Math.hypot(dx, dy);
    const length = distance * Math.hypot(facing.x, facing.y);
    // Whoever is inside the area does not need to look at it.
    const inFront = distance === 0 || (dx * facing.x + dy * facing.y) / length >= FACING;

    if (inFront && distance <= shortest) [closest, shortest] = [target, distance];
  }
  return closest;
}
