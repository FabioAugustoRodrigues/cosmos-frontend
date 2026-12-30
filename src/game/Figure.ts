import { GameObjects, type Scene } from 'phaser';
import { type Side, SIDES } from '../core/scenes/script';
import { assetKey } from './assets';
import { breathAt, hop, isBlinking, type Look, lookAt } from './life/motion';
import {
  BELOW_FEET,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  frameAt,
  IDLE_COLUMNS,
  IDLE_ROWS,
  idleFrameAt,
  isFloatSheet,
  isStrip,
  isWalkSheet,
  playingColumn,
  WIDE_FRAME,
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
  /** Drawings that play with the time (RF59): one row for each side, or a single row. */
  #plays: 'sides' | 'strip' | undefined;
  #time = 0;
  /** When the pose started, so that its drawings start from the first. */
  #poseTime = 0;
  #pose: string | undefined;
  /** When the person started to speak, and to which side the listener is. */
  #spoke = { at: Number.NEGATIVE_INFINITY, side: 0 };

  constructor(scene: Scene, id: string, position: Position) {
    super(scene, 0, 0, assetKey('people', id));
    this.#id = id;
    this.pose();
    this.standAt(position);
    scene.add.existing(this);
  }

  /** Whether it is two people who carry something together. */
  get isWide(): boolean {
    return this.#walks && this.texture.get('__BASE').width > FRAME_WIDTH * 5;
  }

  /** Whoever floats leaves no marks on the floor. */
  get floats(): boolean {
    return this.#plays === 'sides';
  }

  /** How much higher the drawing is for a moment, when the person starts to speak. */
  get lift(): number {
    return this.floats ? 0 : hop(this.#time - this.#spoke.at);
  }

  /** A small movement, so that the player sees who speaks (RN139). */
  speak(listener: Position): void {
    this.#spoke = { at: this.#time, side: Math.sign(listener.x - this.x) };
  }

  /** The top of the drawing, a little above the head. */
  get top(): number {
    return this.y - this.displayOriginY;
  }

  get currentPose(): string | undefined {
    return this.#pose;
  }

  hasPose(pose: string): boolean {
    return this.scene.textures.exists(assetKey('people', `${this.#id}_${pose}`));
  }

  /** Changes the image, such as to carry something. Without a pose, returns to normal. */
  pose(pose?: string): void {
    this.#pose = pose;
    const idle = assetKey('people', `${this.#id}_idle`);
    this.#isIdle = pose === undefined && this.scene.textures.exists(idle);
    const name = pose === undefined ? this.#id : `${this.#id}_${pose}`;
    this.setTexture(this.#isIdle ? idle : assetKey('people', name));
    const { width, height } = this.texture.get('__BASE');
    this.#walks = isWalkSheet(width, height);
    this.#plays = isFloatSheet(width, height)
      ? 'sides'
      : isStrip(width, height)
        ? 'strip'
        : undefined;
    this.#poseTime = this.#time;
    this.show('down', 0);
  }

  /**
   * Moves the drawings that play with the time, breathes, blinks and follows this place with the
   * eyes. Only who has the drawings for it. Runs in every frame, before anything calls "show".
   */
  live(time: number, target: Position): void {
    this.#time = time;
    this.#look = this.#isIdle && isBlinking(time) ? 'closed' : lookAt(this, target);
    this.#breath = breathAt(time);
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
      const width = this.isWide ? WIDE_FRAME : FRAME_WIDTH;
      this.#showPart({ x: (x / FRAME_WIDTH) * width, y }, width, FRAME_HEIGHT);
    } else if (this.#isIdle) {
      const { width, height } = this.texture.get('__BASE');
      const [partWidth, partHeight] = [width / IDLE_COLUMNS, height / IDLE_ROWS];
      const { column, row } = idleFrameAt(this.#look, this.#breath);
      this.#showPart({ x: column * partWidth, y: row * partHeight }, partWidth, partHeight);
    } else if (this.#plays !== undefined) this.#play(side, walked);
    // Whoever floats leans to the listener, and who stands jumps a little.
    const lean = this.floats ? hop(this.#time - this.#spoke.at) * this.#spoke.side : 0;
    this.setDisplayOrigin(this.width / 2 - lean, this.height - BELOW_FEET + this.lift);
  }

  #play(side: Side, walked: number): void {
    const column = playingColumn(this.#time - this.#poseTime, this.texture.get('__BASE').width);
    // Whoever floats and is still turns to what the eyes follow.
    const eyes = this.#look === 'left' || this.#look === 'right' ? this.#look : 'down';
    const row = this.#plays === 'strip' ? 0 : SIDES.indexOf(walked === 0 ? eyes : side);
    this.#showPart({ x: column * FRAME_WIDTH, y: row * FRAME_HEIGHT }, FRAME_WIDTH, FRAME_HEIGHT);
  }

  #showPart({ x, y }: Position, width: number, height: number): void {
    const name = `${x},${y}`;
    if (!this.texture.has(name)) this.texture.add(name, 0, x, y, width, height);
    this.setFrame(name);
  }
}
