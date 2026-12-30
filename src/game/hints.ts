import type { HintAction } from '../core/scenes/script';

/** These are only information, so they do not wait for the player to do it. */
const INFORMATION: readonly HintAction[] = ['menu', 'map'];
const INFORMATION_TIME = 6000;

/** The tutorials that wait for the player to learn an action, one at a time (RF54). */
export class Hints {
  readonly #waiting = new Map<HintAction, string>();

  readonly #learned = new Set<HintAction>();
  /** For how long each information was on the screen. */
  readonly #shown = new Map<HintAction, number>();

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

      if (INFORMATION.includes(action)) {
        const shown = (this.#shown.get(action) ?? 0) + milliseconds;
        this.#shown.set(action, shown);
        if (shown >= INFORMATION_TIME) this.done(action);
      }
      return text;
    }
    return undefined;
  }
}
