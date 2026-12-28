import { Input, type Scene } from 'phaser';
import type { Position } from './rooms/room';

const { KeyCodes } = Input.Keyboard;

/** The keys of the game (RNF06). */
export class Controls {
  readonly #keys;

  constructor(scene: Scene) {
    const keyboard = scene.input.keyboard;
    if (keyboard === null) throw new Error('The game needs a keyboard.');

    this.#keys = {
      up: [keyboard.addKey(KeyCodes.UP), keyboard.addKey(KeyCodes.W)],
      down: [keyboard.addKey(KeyCodes.DOWN), keyboard.addKey(KeyCodes.S)],
      left: [keyboard.addKey(KeyCodes.LEFT), keyboard.addKey(KeyCodes.A)],
      right: [keyboard.addKey(KeyCodes.RIGHT), keyboard.addKey(KeyCodes.D)],
    };
  }

  /** Where the player wants to walk. Opposite keys cancel each other. */
  direction(): Position {
    const { up, down, left, right } = this.#keys;
    const pressed = (keys: Input.Keyboard.Key[]) => Number(keys.some((key) => key.isDown));

    return { x: pressed(right) - pressed(left), y: pressed(down) - pressed(up) };
  }
}
