import { type Filters, type GameObjects, type Scene, WEBGL } from 'phaser';
import { SMOKE_BLACK } from '../colors';
import type { Position } from '../rooms/room';

/** How far from the flame there is still some color. */
const RADIUS = 170;
/** The floor is seen a little from the front. */
const FLATNESS = 0.8;
/** Up to this part of the way, every color is whole. */
const WHOLE = 0.3;
/** The color goes away in steps, mixed with dots, as in the rest of the art. */
const STEPS = 8;
const DOTS = [0, 0.5, 0.75, 0.25];

/** A mask is drawn even when it is hidden, so it goes far away from the room. */
const NOWHERE: Position = { x: -10_000, y: -10_000 };

const TEXTURE = 'color_around_flame';

/**
 * Without light, the room loses its color, and a flame gives it back only around itself (RN136).
 * Without WebGL, the colors stay, and the room is only dark.
 */
export class ColorLoss {
  readonly #filter: Filters.ParallelFilters | undefined;
  /** Where there is color. It is never drawn on the screen. */
  readonly #around: GameObjects.Image | undefined;

  /** The sky keeps its own color, because the stars do not depend on the power. */
  constructor(scene: Scene, skies: readonly GameObjects.Image[]) {
    if (scene.game.renderer.type !== WEBGL) return;

    if (!scene.textures.exists(TEXTURE)) drawAround(scene);
    this.#around = scene.make.image({ key: TEXTURE }, false);
    const colored = [...skies, this.#around];
    const mask = skies.length === 0 ? this.#around : scene.make.container({}, false).add(colored);
    this.#filter = scene.cameras.main.filters.external.addParallelFilters();
    this.#filter.top.addColorMatrix().colorMatrix.grayscale(1);
    this.#filter.top.addMask(mask, true, scene.cameras.main);
    this.hide();
  }

  hide(): void {
    this.#filter?.setActive(false);
  }

  /** The flame is optional: without one, there is no color anywhere. */
  show(flame: Position = NOWHERE): void {
    this.#filter?.setActive(true);
    this.#around?.setPosition(Math.round(flame.x), Math.round(flame.y));
  }
}

function drawAround(scene: Scene): void {
  const [width, height] = [RADIUS * 2, Math.round(RADIUS * FLATNESS) * 2];
  const texture = scene.textures.createCanvas(TEXTURE, width, height);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = SMOKE_BLACK;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const far = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5) * 2;
      const part = Math.min(1, (1 - far) / (1 - WHOLE));
      const dot = DOTS[(x % 2) + (y % 2) * 2] ?? 0;
      const step = Math.min(STEPS, Math.floor(part * STEPS + dot));
      if (step <= 0) continue;
      context.globalAlpha = step / STEPS;
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}
