import type { GameObjects, Scene } from 'phaser';
import type { Area } from '../rooms/room';

/**
 * The sky beyond the edge of the ground (RF96). Its image has a hole where the land is, so it stays
 * in front of the darkness: a blackout takes the light of the ground, and never the one of the stars.
 */
export class Sky {
  readonly #drawing: GameObjects.Image;
  /** The same place, to keep the color of the sky when the room loses its own (RN136). */
  readonly shape: GameObjects.Image;

  constructor(scene: Scene, image: string, { x, y }: Area, depth: number) {
    this.#drawing = scene.add.image(x, y, image).setOrigin(0).setDepth(depth);
    this.shape = scene.make.image({ x, y, key: image }, false).setOrigin(0);
  }

  show(isVisible: boolean): void {
    this.#drawing.setVisible(isVisible);
    this.shape.setVisible(isVisible);
  }
}
