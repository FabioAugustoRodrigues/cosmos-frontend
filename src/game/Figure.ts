import { GameObjects, type Scene } from 'phaser';
import type { Side } from '../core/scenes/script';
import { assetKey } from './assets';
import { breathAt, isBlinking, type Look, lookAt } from './life/motion';
import {
  BELOW_FEET,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  frameAt,
  IDLE_COLUMNS,
  IDLE_ROWS,
  idleFrameAt,
  isWalkSheet,
} from './people/sheet';
import type { Position } from './rooms/room';

/** The drawing of a person, from assets/people. The position is where the feet are. */
export class Figure extends GameObjects.Image {
  readonly #id: string;
  #walks = false;
  /** The drawings of someone still who breathes and looks around, if there are any (RF96). */
  #isIdle = false;
  #look: Look | 'closed' = 'front';
  #breath = 0;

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
    const idle = assetKey('people', `${this.#id}_idle`);
    this.#isIdle = pose === undefined && this.scene.textures.exists(idle);
    const name = pose === undefined ? this.#id : `${this.#id}_${pose}`;
    this.setTexture(this.#isIdle ? idle : assetKey('people', name));
    const { width, height } = this.texture.get('__BASE');
    this.#walks = isWalkSheet(width, height);
    this.show('down', 0);
  }

  /** Breathes, blinks and follows this place with the eyes. Only who has the drawings for it. */
  live(time: number, target: Position): void {
    if (!this.#isIdle) return;
    this.#look = isBlinking(time) ? 'closed' : lookAt(this, target);
    this.#breath = breathAt(time);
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
      this.#showPart(frameAt(side, walked), FRAME_WIDTH, FRAME_HEIGHT);
    } else if (this.#isIdle) {
      const { width, height } = this.texture.get('__BASE');
      const [partWidth, partHeight] = [width / IDLE_COLUMNS, height / IDLE_ROWS];
      const { column, row } = idleFrameAt(this.#look, this.#breath);
      this.#showPart({ x: column * partWidth, y: row * partHeight }, partWidth, partHeight);
    }
    this.setDisplayOrigin(this.width / 2, this.height - BELOW_FEET);
  }

  #showPart({ x, y }: Position, width: number, height: number): void {
    const name = `${x},${y}`;
    if (!this.texture.has(name)) this.texture.add(name, 0, x, y, width, height);
    this.setFrame(name);
  }
}
