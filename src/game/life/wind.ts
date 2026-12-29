import type { Position } from '../rooms/room.ts';
import { isInShape, random } from './motion.ts';

/** Pixels per second of the slowest and of the fastest grain, in the strongest gust. */
const SLOWEST = 70;
const FASTEST = 260;
/** One grain for this many pixels of area, and never less than a few. */
const AREA_OF_GRAIN = 2600;
const FEWEST = 6;
const SHORTEST_TRAIL = 5;
const LONGEST_TRAIL = 26;
/** How far to the side a grain looks for a way around a wall, for each pixel ahead. */
const DETOUR = 2;

export interface Grain {
  speed: number;
  /** The place of now and the ones before it, the newest first. */
  trail: Position[];
}

/** The dust that the wind carries to the right, only inside a shape and around what is not in it. */
export class Wind {
  readonly grains: Grain[];
  readonly #shape: readonly Position[];
  readonly #left: number;
  readonly #top: number;
  readonly #width: number;
  readonly #height: number;
  #seed = 1;

  constructor(shape: readonly Position[]) {
    const [xs, ys] = [shape.map(({ x }) => x), shape.map(({ y }) => y)];
    this.#shape = shape;
    [this.#left, this.#top] = [Math.min(...xs), Math.min(...ys)];
    this.#width = Math.max(...xs) - this.#left;
    this.#height = Math.max(...ys) - this.#top;

    const total = Math.max(FEWEST, Math.round((this.#width * this.#height) / AREA_OF_GRAIN));
    this.grains = Array.from({ length: total }, () => this.#newGrain(this.#next()));
  }

  /** The strength of each place is 1 in a normal gust. */
  blow(seconds: number, strengthAt: (x: number) => number): void {
    this.grains.forEach((grain, i) => {
      const strength = strengthAt(grain.trail[0]?.x ?? 0);
      let ahead = grain.speed * strength * seconds;
      while (ahead > 0) {
        const place = this.#after(grain.trail[0], Math.min(1, ahead));
        if (place === undefined) {
          this.grains[i] = this.#newGrain(0);
          return;
        }
        grain.trail.unshift(place);
        ahead -= 1;
      }
      grain.trail.length = Math.min(grain.trail.length, trailOf(grain.speed * strength));
    });
  }

  /** One step to the right, or along the wall that is in the way. */
  #after(from: Position | undefined, step: number): Position | undefined {
    if (from === undefined) return undefined;
    const x = from.x + step;
    for (const side of [0, -DETOUR, DETOUR]) {
      const place = { x, y: from.y + side * step };
      if (isInShape(place, this.#shape)) return place;
    }
    return undefined;
  }

  /** At this part of the way, from 0 to 1. When it is not inside, a little further. */
  #newGrain(part: number): Grain {
    const speed = SLOWEST + (FASTEST - SLOWEST) * this.#next() ** 2;
    const y = this.#top + this.#next() * this.#height;
    for (let x = this.#left + part * this.#width; x < this.#left + this.#width; x += 2) {
      if (isInShape({ x, y }, this.#shape)) return { speed, trail: [{ x, y }] };
    }
    return { speed, trail: [] };
  }

  #next(): number {
    return random(this.#seed++);
  }
}

/** The faster it goes, the longer the line that the eye sees. */
function trailOf(speed: number): number {
  return Math.max(SHORTEST_TRAIL, Math.round((speed / FASTEST) * LONGEST_TRAIL));
}
