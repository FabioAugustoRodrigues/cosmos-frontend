import type { GameObjects, Scene } from 'phaser';
import { colorNumber, IVORY } from './colors';
import type { Position } from './rooms/room';
import { drawLargeStar } from './star';

/** The light on the floor is a circle seen from above and a little from the front. */
const RADIUS = 22;
const FLATNESS = 0.45;

/** How visible the light is, from 0 to 1: far from Rember, and with him on it. */
const ALPHA = 0.8;
const NEAR_ALPHA = 1;
/** The light gets weaker and stronger slowly, like breathing. */
const BREATH_TIME = 2400;
const BREATH = 0.35;
/** How much of the way to the new strength it goes in each frame. */
const CHANGE = 0.12;

/** The reward. Short, because the player waits for it. */
const REWARD_TIME = 900;
const WAVE_RADIUS = 58;
const STAR_RADIUS = 20;
const SPARKS = 12;
const SPARK_HEIGHT = 46;

const TEXTURE = 'goal_light';

/** Marks on the floor what the scene waits for, and rewards the player for doing it (RF58). */
export class GoalLight {
  readonly #scene: Scene;
  readonly #light: GameObjects.Image;
  readonly #floorDepth: number;
  readonly #frontDepth: number;
  #strength = 0;

  constructor(scene: Scene, floorDepth: number, frontDepth: number) {
    this.#scene = scene;
    this.#floorDepth = floorDepth;
    this.#frontDepth = frontDepth;
    if (!scene.textures.exists(TEXTURE)) drawLight(scene);
    this.#light = scene.add.image(0, 0, TEXTURE).setDepth(floorDepth).setVisible(false);
  }

  /** Runs in every frame. Without a place, there is no light. */
  show(place: Position | undefined, feet: Position, time: number): void {
    this.#light.setVisible(place !== undefined);
    if (place === undefined) {
      this.#strength = 0;
      return;
    }

    const isNear = Math.hypot(feet.x - place.x, (feet.y - place.y) / FLATNESS) <= RADIUS;
    const breath = 1 - BREATH * (0.5 + 0.5 * Math.cos((time / BREATH_TIME) * Math.PI * 2));
    const goal = isNear ? NEAR_ALPHA : ALPHA * breath;
    this.#strength += (goal - this.#strength) * CHANGE;
    this.#light.setPosition(Math.round(place.x), Math.round(place.y)).setAlpha(this.#strength);
  }

  /** The star opens, the light spreads over the floor and sparks go up. Ends with the last of them. */
  reward(place: Position, star: Position): Promise<void> {
    const { add, tweens } = this.#scene;
    const color = colorNumber(IVORY);
    const wave = add.graphics().setPosition(place.x, place.y).setDepth(this.#floorDepth);
    const sparks = add.graphics().setPosition(place.x, place.y).setDepth(this.#frontDepth);
    let shine: GameObjects.Graphics | undefined;

    return new Promise((resolve) => {
      tweens.addCounter({
        from: 0,
        to: 1,
        duration: REWARD_TIME,
        onUpdate: ({ progress }) => {
          const slowing = 1 - (1 - progress) ** 3;
          const left = 1 - progress;

          wave.clear();
          drawRing(wave, color, 8 + (WAVE_RADIUS - 8) * slowing, left * 0.9);
          drawRing(wave, color, 4 + (WAVE_RADIUS - 24) * slowing, left * 0.5);

          // Drawn again in each size, so that its pixels stay whole (RF90).
          shine?.destroy();
          const size = Math.round(5 + (STAR_RADIUS - 5) * Math.sin(Math.PI * Math.min(1, slowing)));
          shine = drawLargeStar(this.#scene, IVORY, Math.max(1, size))
            .setPosition(Math.round(star.x), Math.round(star.y))
            .setDepth(this.#frontDepth)
            .setAlpha(Math.min(1, left * 1.6));

          sparks.clear().fillStyle(color, Math.min(1, left * 1.5));
          for (let i = 0; i < SPARKS; i++) {
            const angle = (i / SPARKS) * Math.PI * 2;
            const far = RADIUS * (0.6 + 0.5 * slowing);
            // Each one goes up at its own pace.
            const up = SPARK_HEIGHT * slowing * (0.45 + 0.55 * ((i * 7) % SPARKS) * (1 / SPARKS));
            const x = Math.round(Math.cos(angle) * far);
            const y = Math.round(Math.sin(angle) * far * FLATNESS - up);
            const side = i % 3 === 0 ? 2 : 1;
            sparks.fillRect(x, y, side, side);
          }
        },
        onComplete: () => {
          for (const drawing of [wave, sparks, shine]) drawing?.destroy();
          resolve();
        },
      });
    });
  }
}

/** Stronger in the middle. The order of the dots avoids visible rings. */
function drawLight(scene: Scene): void {
  const [width, height] = [RADIUS * 2 + 2, Math.ceil(RADIUS * FLATNESS) * 2 + 2];
  const texture = scene.textures.createCanvas(TEXTURE, width, height);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = IVORY;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5 - width / 2) / RADIUS;
      const dy = (y + 0.5 - height / 2) / (RADIUS * FLATNESS);
      const distance = Math.hypot(dx, dy);
      if (distance > 1) continue;
      const isEdge = distance > 0.88;
      const step = Math.floor((1 - distance) * 4 + ((x + y) % 2) * 0.5);
      context.globalAlpha = isEdge ? 0.95 : 0.24 + step * 0.13;
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}

/** A circle on the floor, made of whole pixels. */
export function drawRing(
  graphics: GameObjects.Graphics,
  color: number,
  radius: number,
  alpha: number,
): void {
  graphics.fillStyle(color, alpha);
  const drawn = new Set<string>();
  const dots = Math.ceil(radius * 8);

  for (let i = 0; i < dots; i++) {
    const angle = (i / dots) * Math.PI * 2;
    const x = Math.round(Math.cos(angle) * radius);
    const y = Math.round(Math.sin(angle) * radius * FLATNESS);
    if (drawn.has(`${x},${y}`)) continue;
    drawn.add(`${x},${y}`);
    graphics.fillRect(x, y, 1, 1);
  }
}
