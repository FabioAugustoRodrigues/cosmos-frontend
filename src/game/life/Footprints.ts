import type { Position } from '../rooms/room';

const STEP = 10;
/** How far each foot is from the middle. */
const BESIDE = 2;
/** How long the wind takes to cover a footprint, in milliseconds. */
const LASTS = 9000;

export interface Footprint extends Position {
  /** From 1, just made, to 0. */
  strength: number;
  /** Since it was made, in milliseconds. */
  age: number;
}

/** The marks that people leave in the dust, until the wind covers them (RF96). */
export class Footprints {
  #prints: (Position & { left: number; age: number })[] = [];
  readonly #walkers = new Map<object, Position & { steps: number }>();

  /** With a strong wind, they disappear faster. */
  update(milliseconds: number, wind: number, walkers: readonly { who: object; feet: Position }[]) {
    for (const print of this.#prints) {
      print.left -= (milliseconds / LASTS) * wind;
      print.age += milliseconds;
    }
    this.#prints = this.#prints.filter(({ left }) => left > 0);

    for (const { who, feet } of walkers) {
      const last = this.#walkers.get(who);
      const [dx, dy] = [feet.x - (last?.x ?? feet.x), feet.y - (last?.y ?? feet.y)];
      const distance = Math.hypot(dx, dy);
      if (last === undefined || distance < STEP) {
        if (last === undefined) this.#walkers.set(who, { ...feet, steps: 0 });
        continue;
      }
      const side = last.steps % 2 === 0 ? BESIDE : -BESIDE;
      this.#prints.push({
        x: feet.x - (dy / distance) * side,
        y: feet.y + (dx / distance) * side,
        left: 1,
        age: 0,
      });
      this.#walkers.set(who, { ...feet, steps: last.steps + 1 });
    }
  }

  get all(): Footprint[] {
    return this.#prints.map(({ x, y, left, age }) => ({ x, y, strength: left, age }));
  }
}
