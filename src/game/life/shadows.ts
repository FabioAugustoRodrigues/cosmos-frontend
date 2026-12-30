import { type Area, type Position, type Solid } from '../rooms/room.ts';
import { touchesSolid } from '../rooms/walking.ts';

/** Further than this from the flame, there is not enough light to make a shadow. */
const REACH = 170;
/** What is on top of the same table as the flame has no shadow. */
const TOO_CLOSE = 12;
const LONGEST = 46;
const STEP = 4;
/** A shadow opens as it goes away from the light. */
const OPENING = 1.5;
/** How much the shadow turns with the flame, as part of its length. */
const TURN = 0.22;
/** The floor is seen a little from the front, so what is up and down looks shorter. */
const FLATNESS = 0.6;
const DARKEST = 0.95;

/** Something on the floor, with the middle of its base. */
export interface Caster extends Position {
  width: number;
}

/** Something with a thin base, such as a rope between posts, only has the shadow of its base. */
const THIN = 0.5;

/** What makes the shadow of a piece of furniture: the whole piece, or only what touches the floor. */
export function castersOf(piece: Area, solids: readonly Solid[]): Caster[] {
  const bottom = piece.y + piece.height;
  const bases = solids.flatMap((solid) => {
    const [across, down] = [solid.map(({ x }) => x), solid.map(({ y }) => y)];
    const [left, right] = [Math.min(...across), Math.max(...across)];
    const isInside =
      left >= piece.x &&
      right <= piece.x + piece.width &&
      Math.min(...down) >= piece.y &&
      Math.max(...down) <= bottom;
    return isInside ? [{ x: (left + right) / 2, y: Math.max(...down), width: right - left }] : [];
  });
  const isThin = bases.length > 0 && bases.every(({ width }) => width < piece.width * THIN);
  return isThin ? bases : [{ x: piece.x + piece.width / 2, y: bottom, width: piece.width }];
}

export interface Shadow {
  corners: Position[];
  /** From 0 to 1. */
  alpha: number;
}

/**
 * The shadow of something on the floor, away from the light. The movement of the flame, from -1 to
 * 1, turns and stretches it. It ends at the first wall.
 */
export function shadowOf(
  { x, y, width }: Caster,
  light: Position,
  movement: number,
  walls: readonly Solid[],
): Shadow | undefined {
  const [dx, dy] = [x - light.x, (y - light.y) / FLATNESS];
  const distance = Math.hypot(dx, dy);
  if (distance < TOO_CLOSE || distance > REACH) return undefined;

  const [awayX, awayY] = [dx / distance, dy / distance];
  const [sideX, sideY] = [-awayY - movement * TURN * awayX, awayX - movement * TURN * awayY];
  const wanted = LONGEST * (0.55 + distance / REACH) * (1 + movement * 0.12);
  const place = (ahead: number, side: number): Position => ({
    x: x + (awayX + sideX * movement * TURN) * ahead + sideX * side,
    y: y - 2 + ((awayY + sideY * movement * TURN) * ahead + sideY * side) * FLATNESS,
  });

  let length = 0;
  while (length < wanted && !touchesSolid(place(length + STEP, 0), walls)) length += STEP;
  if (length === 0) return undefined;
  // Between two steps the end moves with the flame, and not in jumps.
  length = Math.min(length, wanted);

  const [near, far] = [width * 0.4, width * 0.4 * (1 + (OPENING - 1) * (length / LONGEST))];
  return {
    corners: [place(0, -near), place(length, -far), place(length, far), place(0, near)],
    alpha: DARKEST * (1 - (distance / REACH) ** 2),
  };
}
