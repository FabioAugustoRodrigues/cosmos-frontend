import type { HintAction } from '../core/scenes/script';

/** This one is only information, so it does not wait for the player to do it. */
const MENU_HINT_TIME = 6000;

/** The tutorials that wait for the player to learn an action, one at a time (RF54). */
export class Hints {
  readonly #waiting = new Map<HintAction, string>();

  readonly #learned = new Set<HintAction>();
  #menuTime = MENU_HINT_TIME;

  add(text: string, action: HintAction): void {
    if (!this.#learned.has(action)) this.#waiting.set(action, text);
  }

  /** The player did it, so the tutorial never appears again. */
  done(action: HintAction): void {
    // What was done before its tutorial still has to be taught.
    if (this.#waiting.delete(action)) this.#learned.add(action);
  }

  /** The first tutorial of something the player can do now. */
  current(canDo: Readonly<Record<HintAction, boolean>>, milliseconds = 0): string | undefined {
    for (const [action, text] of this.#waiting) {
      if (!canDo[action]) continue;

      if (action === 'menu') this.#menuTime -= milliseconds;
      if (this.#menuTime <= 0) this.done('menu');
      return text;
    }
    return undefined;
  }
}
