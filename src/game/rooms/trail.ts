import { followPath } from './path.ts';
import type { Position } from './room.ts';

/** How far behind someone stays, in pixels. */
export const TRAIL_GAP = 26;
/** Closer than this, it is not worth going around the same corners. */
const CLOSE = TRAIL_GAP / 2;

/** The way someone walked, so that who goes with them passes by the same places (RF59). */
export class Trail {
  #points: Position[] = [];

  /** Whoever follows left the way, such as to make room, so the old places are of no use. */
  restart(): void {
    this.#points = [];
  }

  /** Moves whoever is here up to this distance, along the way of the leader. */
  follow(from: Position, leader: Position, distance: number) {
    const last = this.#points.at(-1);
    if (last?.x !== leader.x || last.y !== leader.y) this.#points.push({ ...leader });
    if (Math.hypot(leader.x - from.x, leader.y - from.y) < CLOSE) this.#points = [{ ...leader }];

    const left = lengthOf([from, ...this.#points]) - TRAIL_GAP;
    if (left <= 0) return { position: from, direction: { x: 0, y: 0 } };

    const next = followPath(from, this.#points, Math.min(distance, left));
    this.#points = [...next.points];
    return { position: next.position, direction: next.direction };
  }
}

function lengthOf(points: readonly Position[]): number {
  return points.reduce((sum, { x, y }, i) => {
    const before = points[i - 1];
    return before === undefined ? 0 : sum + Math.hypot(x - before.x, y - before.y);
  }, 0);
}
