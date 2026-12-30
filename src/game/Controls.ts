import { Input, type Scene } from 'phaser';
import type { Position } from './rooms/room';

const { KeyCodes } = Input.Keyboard;

/** The keys of the game (RNF06). */
export class Controls {
  readonly #keys;
  #interacted = false;
  #steps = 0;
  #sideSteps = 0;
  #menu = false;
  #map = false;

  constructor(scene: Scene) {
    const keyboard = scene.input.keyboard;
    if (keyboard === null) throw new Error('The game needs a keyboard.');

    this.#keys = {
      up: [keyboard.addKey(KeyCodes.UP), keyboard.addKey(KeyCodes.W)],
      down: [keyboard.addKey(KeyCodes.DOWN), keyboard.addKey(KeyCodes.S)],
      left: [keyboard.addKey(KeyCodes.LEFT), keyboard.addKey(KeyCodes.A)],
      right: [keyboard.addKey(KeyCodes.RIGHT), keyboard.addKey(KeyCodes.D)],
    };
    for (const key of this.#keys.up) key.on('down', () => this.#steps--);
    for (const key of this.#keys.down) key.on('down', () => this.#steps++);
    for (const key of this.#keys.left) key.on('down', () => this.#sideSteps--);
    for (const key of this.#keys.right) key.on('down', () => this.#sideSteps++);
    // Holding the key counts only once.
    keyboard.addKey(KeyCodes.SPACE).on('down', (_key: unknown, event: KeyboardEvent) => {
      if (!event.repeat) this.#interacted = true;
    });
    keyboard.addKey(KeyCodes.ESC).on('down', (_key: unknown, event: KeyboardEvent) => {
      if (!event.repeat) this.#menu = true;
    });
    keyboard.addKey(KeyCodes.M).on('down', (_key: unknown, event: KeyboardEvent) => {
      if (!event.repeat) this.#map = true;
    });
  }

  /** Where the player wants to walk. Opposite keys cancel each other. */
  direction(): Position {
    const { up, down, left, right } = this.#keys;
    const pressed = (keys: Input.Keyboard.Key[]) => Number(keys.some((key) => key.isDown));

    return { x: pressed(right) - pressed(left), y: pressed(down) - pressed(up) };
  }

  /** How many times the player pressed down, less the times up, since the last time this was asked. */
  steps(): number {
    const steps = this.#steps;
    this.#steps = 0;
    return steps;
  }

  /** The same, to the right and to the left. */
  sideSteps(): number {
    const steps = this.#sideSteps;
    this.#sideSteps = 0;
    return steps;
  }

  /** Whether the player pressed the key to interact and advance since the last time this was asked. */
  interacts(): boolean {
    const interacted = this.#interacted;
    this.#interacted = false;
    return interacted;
  }

  /** Whether the player pressed the key of the menu since the last time this was asked. */
  togglesMenu(): boolean {
    const menu = this.#menu;
    this.#menu = false;
    return menu;
  }

  /** The same, for the key of the map. */
  togglesMap(): boolean {
    const map = this.#map;
    this.#map = false;
    return map;
  }
}
