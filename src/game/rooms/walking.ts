import type { Position, Solid } from './room.ts';

/** Pixels per second. Crosses Rember's house in about 8 seconds. */
export const WALK_SPEED = 90;

/** The feet are a circle, so that Rember slides along walls and around corners. */
export const FEET_RADIUS = 5;

/** The longest move checked at once. Smaller than the feet, so nothing thin is skipped. */
const MAX_MOVE = 2;

const TOLERANCE = 0.01;

/** Deeper than any piece of furniture. */
const FARTHEST_FLOOR = 64;

/** How far someone walks in this direction, at the same speed in all eight (RF07). */
export function stride(direction: Position, seconds: number): Position {
  const length = Math.hypot(direction.x, direction.y);
  if (length === 0) return { x: 0, y: 0 };

  const distance = (WALK_SPEED * seconds) / length;
  return { x: direction.x * distance, y: direction.y * distance };
}

/** How long Rember takes to reach his speed and to stop, in seconds. Too short to feel like a delay. */
const STARTS_IN = 0.12;
const STOPS_IN = 0.09;
/** The first step already moves him, so that the key answers at once. */
const FIRST_PACE = 0.4;

/** How fast Rember goes now, from 0 to 1, after these seconds with or without a key pressed. */
export function paceAfter(pace: number, wantsToWalk: boolean, seconds: number): number {
  if (!wantsToWalk) return Math.max(0, pace - seconds / STOPS_IN);
  return Math.min(1, Math.max(FIRST_PACE, pace + seconds / STARTS_IN));
}

/** Moves the feet, stopping at what is solid and sliding along it (RF07). */
export function walk(from: Position, move: Position, solids: readonly Solid[]): Position {
  const steps = Math.ceil(Math.hypot(move.x, move.y) / MAX_MOVE);
  let position = from;

  for (let i = 0; i < steps; i++) {
    const next = pushOut(
      { x: position.x + move.x / steps, y: position.y + move.y / steps },
      solids,
    );
    // Between two solids there may be no room for the feet.
    if (touchesSolid(next, solids)) break;
    position = next;
  }

  return position;
}

/** Whether feet in this position would be on something solid. */
export function touchesSolid(position: Position, solids: readonly Solid[]): boolean {
  return solids.some((solid) => {
    if (isFar(position, solid)) return false;
    const { distance, inside } = nearestEdge(position, solid);
    return inside || distance < FEET_RADIUS - TOLERANCE;
  });
}

/** The first place in front of something, towards the screen, where a person can stand. */
export function floorInFront({ x, y }: Position, solids: readonly Solid[]): Position {
  for (let down = 0; down <= FARTHEST_FLOOR; down++) {
    const place = { x, y: y + down };
    if (!touchesSolid(place, solids)) return place;
  }
  return { x, y };
}

/** The space a standing person takes on the floor. */
export function personSolid({ x, y }: Position, halfWidth = 7): Solid {
  return [
    { x: x - halfWidth, y: y - 4 },
    { x: x + halfWidth, y: y - 4 },
    { x: x + halfWidth, y: y + 2 },
    { x: x - halfWidth, y: y + 2 },
  ];
}

const boxes = new WeakMap<Solid, { left: number; right: number; top: number; bottom: number }>();

/** A quick check that avoids measuring every edge of what is not close. */
function isFar({ x, y }: Position, solid: Solid): boolean {
  let box = boxes.get(solid);
  if (box === undefined) {
    const [xs, ys] = [solid.map((corner) => corner.x), solid.map((corner) => corner.y)];
    box = {
      left: Math.min(...xs) - FEET_RADIUS,
      right: Math.max(...xs) + FEET_RADIUS,
      top: Math.min(...ys) - FEET_RADIUS,
      bottom: Math.max(...ys) + FEET_RADIUS,
    };
    boxes.set(solid, box);
  }
  return x < box.left || x > box.right || y < box.top || y > box.bottom;
}

function pushOut(position: Position, solids: readonly Solid[]): Position {
  let { x, y } = position;

  // Leaving one solid may enter another, as in a corner.
  for (let i = 0; i < 4; i++) {
    for (const solid of solids) {
      const { nearest, distance, inside } = nearestEdge({ x, y }, solid);
      if (distance === 0 || (!inside && distance >= FEET_RADIUS)) continue;

      const scale = (inside ? -FEET_RADIUS : FEET_RADIUS) / distance;
      x = nearest.x + (x - nearest.x) * scale;
      y = nearest.y + (y - nearest.y) * scale;
    }
  }

  return { x, y };
}

function nearestEdge({ x, y }: Position, solid: Solid) {
  let nearest: Position = { x, y };
  let distance = Infinity;
  let inside = false;
  let a = solid[solid.length - 1];

  for (const b of solid) {
    if (a === undefined) break;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
    const part = Math.min(1, Math.max(0, along));
    const point = { x: a.x + dx * part, y: a.y + dy * part };
    const length = Math.hypot(x - point.x, y - point.y);

    if (length < distance) [nearest, distance] = [point, length];
    // Counts the edges to the right: an odd number means inside.
    if (a.y > y !== b.y > y && x < a.x + (dx * (y - a.y)) / dy) inside = !inside;
    a = b;
  }

  return { nearest, distance, inside };
}
