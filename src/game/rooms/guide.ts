import type { Area, Position } from './room';

/** A new goal shows the way for this long. */
const NEW_TIME = 6000;
/** Who looked at the map sees the way again for this long. */
const REMINDER_TIME = 4000;
/** Without getting closer for this long, the player may be lost. */
const LOST_TIME = 20_000;
/** Less than this is not getting closer, in pixels. */
const CLOSER = 24;
/** Who was lost and got this much closer knows the way again. */
const FOUND_THE_WAY = 64;

/** Decides how much the player needs to see the way to the goal (RF146, RN154). */
export class Guide {
  #goal: string | undefined;
  /** How long this goal still counts as new. */
  #new = 0;
  /** From where the player has to get closer, and for how long they did not. */
  #mark = Infinity;
  #waited = 0;
  #isLost = false;

  get isLost(): boolean {
    return this.#isLost;
  }

  /** The rest of the time, the star is small and weak. */
  get isStrong(): boolean {
    return this.#new > 0 || this.#isLost;
  }

  /** Runs in every frame in which the player walks and has a goal. */
  update(goal: string, distance: number, milliseconds: number): void {
    if (goal !== this.#goal) {
      this.#goal = goal;
      this.#new = NEW_TIME;
      this.#start(distance);
      this.#isLost = false;
      return;
    }
    this.#new = Math.max(0, this.#new - milliseconds);

    if (this.#isLost) {
      if (distance > this.#mark - FOUND_THE_WAY) return;
      this.#isLost = false;
      this.#start(distance);
      return;
    }
    if (distance <= this.#mark - CLOSER) {
      this.#start(distance);
      return;
    }
    this.#waited += milliseconds;
    if (this.#waited < LOST_TIME) return;
    this.#isLost = true;
    this.#mark = distance;
  }

  /** Who talks or looks at something is exploring, and is not lost. */
  explores(): void {
    this.#waited = 0;
  }

  /** The player just looked at the map. */
  remind(): void {
    if (this.#goal !== undefined) this.#new = Math.max(this.#new, REMINDER_TIME);
  }

  /** In another room, or without a goal, everything starts again. */
  forget(): void {
    this.#goal = undefined;
    this.#new = 0;
    this.#isLost = false;
  }

  #start(distance: number): void {
    this.#mark = distance;
    this.#waited = 0;
  }
}

/** How far from each edge the star stays: below the name of the objective, and above the hints. */
const SPACE = { side: 24, top: 76, bottom: 44 };

/** Where the star is on the screen, and to which side it points. */
export interface Way extends Position {
  /** From -1 to 1 each. */
  side: Position;
}

/** The place at the edge of the screen in the direction of the goal, or none when it is in view. */
export function wayTo(goal: Position, from: Position, view: Area): Way | undefined {
  // The camera only knows what it shows after the first frame.
  if (view.width === 0) return undefined;
  const isInView =
    goal.x >= view.x &&
    goal.x < view.x + view.width &&
    goal.y >= view.y &&
    goal.y < view.y + view.height;
  if (isInView) return undefined;

  const start = { x: from.x - view.x, y: from.y - view.y };
  const [across, down] = [goal.x - from.x, goal.y - from.y];
  const far = Math.hypot(across, down);
  if (far === 0) return undefined;

  const room = (start: number, move: number, first: number, last: number) =>
    move === 0 ? Infinity : Math.max(0, ((move > 0 ? last : first) - start) / move);
  const part = Math.min(
    room(start.x, across, SPACE.side, view.width - SPACE.side),
    room(start.y, down, SPACE.top, view.height - SPACE.bottom),
  );
  // One of eight directions, so that the arrow is always well drawn (RF90).
  const turn = (Math.round((Math.atan2(down, across) / Math.PI) * 4) * Math.PI) / 4;
  return {
    x: Math.round(start.x + across * part),
    y: Math.round(start.y + down * part),
    side: { x: Math.round(Math.cos(turn)) + 0, y: Math.round(Math.sin(turn)) + 0 },
  };
}
