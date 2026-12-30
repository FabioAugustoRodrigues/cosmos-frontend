import type { GameObjects, Scene } from 'phaser';
import { colorNumber, IVORY, SMOKE_BLACK } from './colors';
import type { Way } from './rooms/guide';
import { paintHalo, paintStar } from './star';

const POINT = 5;
/** While the player knows the way (RN154). */
const WEAK = { point: 3, alpha: 0.6 };
const WEAKENING_TIME = 500;
/** The light around it is the one of a star of this size. */
const LIGHT_POINT = 9;
/** From the middle of the star to the middle of the arrow. */
const ARROW = { straight: 13, diagonal: 9 };

const FADE_TIME = 180;
/** It comes from this far, and then goes a little to the side of the goal and back. */
const FROM = 6;
const PULL = 2;
const PULL_TIME = 1400;

/** The star of the goal, at the edge of the screen while the goal is outside it (RF146). */
export class EdgeStar {
  readonly #light: GameObjects.Graphics;
  readonly #star: GameObjects.Graphics;
  readonly #arrow: GameObjects.Graphics;
  readonly #all: GameObjects.Container;
  #way: Way | undefined;
  #presence = 0;
  /** From 0 to 1. */
  #strength = 1;
  #shownPoint = POINT;
  #time = 0;

  constructor(scene: Scene) {
    this.#light = scene.add.graphics();
    paintHalo(this.#light, LIGHT_POINT, IVORY);
    this.#star = paintStar(scene.add.graphics(), POINT, IVORY, SMOKE_BLACK);
    this.#arrow = scene.add.graphics();
    this.#all = scene.add.container(0, 0, [this.#light, this.#star, this.#arrow]).setAlpha(0);
  }

  /** Runs in every frame. Without a way, the star goes out where it is. */
  show(way: Way | undefined, milliseconds: number, isStrong: boolean): void {
    if (way !== undefined) {
      const { side } = way;
      if (side.x !== this.#way?.side.x || side.y !== this.#way.side.y) this.#point(side);
      this.#way = way;
    }
    const change = milliseconds / FADE_TIME;
    this.#presence = Math.max(
      0,
      Math.min(1, this.#presence + (way === undefined ? -change : change)),
    );
    this.#time = this.#presence === 0 ? 0 : this.#time + milliseconds;
    // A new star is never weak at first and then strong.
    const step = this.#time === 0 ? 1 : milliseconds / WEAKENING_TIME;
    this.#strength = Math.max(0, Math.min(1, this.#strength + (isStrong ? step : -step)));
    const point = Math.round(WEAK.point + (POINT - WEAK.point) * this.#strength);
    if (point !== this.#shownPoint) paintStar(this.#star, point, IVORY, SMOKE_BLACK);
    this.#shownPoint = point;
    this.#light.setAlpha(this.#strength);
    this.#all.setAlpha(this.#presence * (WEAK.alpha + (1 - WEAK.alpha) * this.#strength));
    if (this.#way === undefined) return;

    const { x, y, side } = this.#way;
    // It only calls when it is strong.
    const pull =
      this.#strength * PULL * (0.5 - 0.5 * Math.cos((this.#time / PULL_TIME) * Math.PI * 2));
    const move = Math.round(pull - FROM * (1 - this.#presence) ** 2);
    this.#all.setPosition(x + side.x * move, y + side.y * move);
  }

  /** A small triangle, made of whole pixels (RF90). */
  #point({ x: right, y: down }: { x: number; y: number }): void {
    const isDiagonal = right !== 0 && down !== 0;
    const far = isDiagonal ? ARROW.diagonal : ARROW.straight;
    const isInside = (x: number, y: number) => {
      if (isDiagonal) return x * right <= 2 && y * down <= 2 && x * right + y * down >= 1;
      const [along, across] = right !== 0 ? [x * right, y] : [y * down, x];
      return along >= -1 && Math.abs(across) <= 2 - along;
    };
    const dots: [number, number][] = [];
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) if (isInside(x, y)) dots.push([x, y]);

    this.#arrow.clear().setPosition(right * far, down * far);
    this.#arrow.fillStyle(colorNumber(SMOKE_BLACK));
    for (const [x, y] of dots) this.#arrow.fillRect(x - 1, y - 1, 3, 3);
    this.#arrow.fillStyle(colorNumber(IVORY));
    for (const [x, y] of dots) this.#arrow.fillRect(x, y, 1, 1);
  }
}
