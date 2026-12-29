import type { GameObjects, Scene } from 'phaser';
import { IVORY } from './colors';
import type { Position } from './rooms/room';

/** A circle seen from above and a little from the front. */
const WIDTH = 150;
const HEIGHT = 92;
const STRONGEST = 0.26;
/** The strength changes in steps, mixed with dots, as in the rest of the art. */
const STEPS = 5;
const DOTS = [0, 0.5, 0.75, 0.25];

const TEXTURE = 'floor_light';

/** The soft light of someone who shines, such as Kípi. It never blinks. */
export class FloorLight {
  readonly #image: GameObjects.Image;

  constructor(scene: Scene, depth: number) {
    if (!scene.textures.exists(TEXTURE)) drawLight(scene);
    this.#image = scene.add.image(0, 0, TEXTURE).setDepth(depth);
  }

  show({ x, y }: Position, alpha: number): void {
    this.#image.setPosition(Math.round(x), Math.round(y) - 6).setAlpha(alpha);
  }
}

function drawLight(scene: Scene): void {
  const texture = scene.textures.createCanvas(TEXTURE, WIDTH, HEIGHT);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = IVORY;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const far = Math.hypot((x + 0.5) / WIDTH - 0.5, (y + 0.5) / HEIGHT - 0.5) * 2;
      const dot = DOTS[(x % 2) + (y % 2) * 2] ?? 0;
      const step = Math.floor((1 - far) * STEPS + dot);
      if (step <= 0) continue;
      context.globalAlpha = (step / STEPS) * STRONGEST;
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}
