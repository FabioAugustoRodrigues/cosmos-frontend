import type { HintAction } from '../core/scenes/script';

/** The tutorials that wait for the player to learn an action, one at a time (RF54). */
export class Hints {
  readonly #waiting = new Map<HintAction, string>();

  add(text: string, action: HintAction): void {
    this.#waiting.set(action, text);
  }

  /** The player did it, so the tutorial never appears again. */
  done(action: HintAction): void {
    this.#waiting.delete(action);
  }

  /** The first tutorial of something the player can do now. */
  current(canDo: Readonly<Record<HintAction, boolean>>): string | undefined {
    for (const [action, text] of this.#waiting) if (canDo[action]) return text;
    return undefined;
  }
}
