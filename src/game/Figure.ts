import { GameObjects, type Scene } from 'phaser';
import type { Side } from '../core/scenes/script';
import { assetKey } from './assets';
import { BELOW_FEET, FRAME_HEIGHT, FRAME_WIDTH, frameAt, isWalkSheet } from './people/sheet';
import type { Position } from './rooms/room';

/** The drawing of a person, from assets/people. The position is where the feet are. */
export class Figure extends GameObjects.Image {
  readonly #id: string;
  #walks = false;

  constructor(scene: Scene, id: string, position: Position) {
    super(scene, 0, 0, assetKey('people', id));
    this.#id = id;
    this.pose();
    this.standAt(position);
    scene.add.existing(this);
  }

  /** The top of the drawing, a little above the head. */
  get top(): number {
    return this.y - this.displayOriginY;
  }

  /** Changes the image, such as to carry something. Without a pose, returns to normal. */
  pose(pose?: string): void {
    this.setTexture(assetKey('people', pose === undefined ? this.#id : `${this.#id}_${pose}`));
    const { width, height } = this.texture.get('__BASE');
    this.#walks = isWalkSheet(width, height);
    this.show('down', 0);
  }

  /** Whoever is lower on the screen is closer, and stays in front. */
  standAt({ x, y }: Position): void {
    // Whole pixels keep the art sharp (RF90).
    this.setPosition(Math.round(x), Math.round(y)).setDepth(y);
  }

  /** Turns the person and moves the legs. Someone with a single drawing stays the same. */
  show(side: Side, walked: number): void {
    if (this.#walks) {
      const { x, y } = frameAt(side, walked);
      const name = `${x},${y}`;
      if (!this.texture.has(name)) this.texture.add(name, 0, x, y, FRAME_WIDTH, FRAME_HEIGHT);
      this.setFrame(name);
    }
    this.setDisplayOrigin(this.width / 2, this.height - BELOW_FEET);
  }
}
