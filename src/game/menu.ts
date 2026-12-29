import type { Progress } from '../core/progress';
import type { Room } from './rooms/room';

export type MenuAction = 'continue' | 'new_game' | 'back' | 'restart';

/** The main menu: what can be chosen, and what is chosen now (RF61). */
export class Menu {
  readonly #hasSave: boolean;
  /** Before a new game goes over the saved one (RN66). */
  #confirming = false;
  #selected = 0;

  constructor(hasSave: boolean) {
    this.#hasSave = hasSave;
  }

  get confirming(): boolean {
    return this.#confirming;
  }

  /** The first one never loses anything. */
  get options(): readonly MenuAction[] {
    if (this.#confirming) return ['back', 'restart'];
    return this.#hasSave ? ['continue', 'new_game'] : ['new_game'];
  }

  get selected(): MenuAction | undefined {
    return this.options[this.#selected];
  }

  /** Goes down (1) or up (-1), and stops at the ends. */
  move(step: number): void {
    this.#selected = Math.min(this.options.length - 1, Math.max(0, this.#selected + step));
  }

  /** Returns what the game must do, if it leaves the menu. */
  choose(): 'continue' | 'new_game' | undefined {
    const action = this.selected;
    if (action === 'continue') return 'continue';
    if (action === 'restart' || !this.#hasSave) return 'new_game';

    this.#confirming = action === 'new_game';
    this.#selected = 0;
    return undefined;
  }
}

/** Whether the place of this progress still exists. The game may have changed since then. */
export function canContinue(
  { room, entrance }: Progress,
  rooms: Readonly<Record<string, Room>>,
): boolean {
  const points = rooms[room]?.points ?? [];
  return points.some((point) => point.type === 'entrance' && point.name === entrance);
}
