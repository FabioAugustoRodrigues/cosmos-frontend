import type { Position } from '../rooms/room.ts';
import { random } from './motion.ts';

/** Two steps of the drawing. A sound for each one would be too fast for the calm of the game. */
const HEARD_EVERY = 36;
/** The first step is heard as soon as Rember starts to walk. */
const FIRST_STEP = 6;
/** Someone who went this far in one frame was placed there, and did not walk. */
const JUMP = 24;
/** Still for this long, in milliseconds, and the next step is a first one again. */
const RESTS_AFTER = 120;

/** The files assets/sounds/step_dust_1.wav and on, and the same for step_floor. */
const DRAWN = 4;

export interface Step {
  /** Which one of the sounds of this floor, from 1. */
  sound: number;
  /** A little faster or slower, and a little louder or softer, so that no step is the same. */
  rate: number;
  strength: number;
}

/** Counts the steps that are heard while someone walks (RN139). */
export class Steps {
  #last: Position | undefined;
  #left = FIRST_STEP;
  #still = 0;
  #count = 0;
  #sound = 0;

  /** Returns the step that was heard in this frame, if there was one. */
  update(milliseconds: number, { x, y }: Position): Step | undefined {
    const distance = Math.hypot(x - (this.#last?.x ?? x), y - (this.#last?.y ?? y));
    this.#last = { x, y };
    if (distance < 0.1 || distance > JUMP) {
      this.#still += milliseconds;
      if (this.#still >= RESTS_AFTER) this.#left = FIRST_STEP;
      return undefined;
    }

    this.#still = 0;
    this.#left -= distance;
    if (this.#left > 0) return undefined;
    this.#left += HEARD_EVERY;
    this.#count += 1;
    // Never the same sound twice.
    const others = 1 + Math.floor(random(this.#count) * (DRAWN - 1));
    this.#sound = (this.#sound + others) % DRAWN;
    return {
      sound: this.#sound + 1,
      rate: 0.92 + random(this.#count + 0.3) * 0.16,
      strength: 0.75 + random(this.#count + 0.6) * 0.25,
    };
  }
}
