import { GameObjects, type Scene } from 'phaser';
import { colorNumber, IVORY, LIGHT_SILVER, SMOKE_BLACK } from './colors';
import type { Position } from './rooms/room';

/**
 * Temporary: a person made of rectangles, 40 pixels high (RN104), until the art of item 2.6. The
 * position is where the feet are.
 */
export class Figure extends GameObjects.Container {
  readonly #eyes: GameObjects.Rectangle[];

  constructor(scene: Scene, position: Position) {
    super(scene);
    const body = scene.add.rectangle(0, -14, 14, 28, colorNumber(LIGHT_SILVER));
    const head = scene.add.rectangle(0, -34, 10, 12, colorNumber(IVORY));
    this.#eyes = [-2, 2].map((x) => scene.add.rectangle(x, -34, 1, 2, colorNumber(SMOKE_BLACK)));

    this.add([body, head, ...this.#eyes]);
    this.standAt(position);
    scene.add.existing(this);
  }

  /** Whoever is lower on the screen is closer, and stays in front. */
  standAt({ x, y }: Position): void {
    // Whole pixels keep the art sharp (RF90).
    this.setPosition(Math.round(x), Math.round(y)).setDepth(y);
  }

  /** Turns the eyes to where the person walks. From behind, there are no eyes. */
  lookTo({ x, y }: Position): void {
    if (x === 0 && y === 0) return;

    this.#eyes.forEach((eye, i) => {
      eye.setX((i === 0 ? -2 : 2) + Math.round(x * 2)).setVisible(y > -0.5);
    });
  }
}
