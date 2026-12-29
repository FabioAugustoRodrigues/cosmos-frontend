import { BlendModes, type GameObjects, type Scene } from 'phaser';
import { CANDLELIGHT } from '../colors';
import type { Position } from '../rooms/room';
import { random } from './motion';

/** The light of a flame 7 pixels high. It is drawn in some sizes, so that its pixels stay whole. */
const RADIUS = 126;
const SIZES = 7;
const SIZE_STEP = 3;
/** The floor is seen a little from the front. */
const FLATNESS = 0.8;
const FULL_HEIGHT = 7;

/** Stronger on the floor, so that the shadows can be seen on it. */
const FLOOR_ALPHA = 0.75;
const FRONT_ALPHA = 0.18;

/** The warm light around a flame, on the floor and on what is near (RN95). */
export class FlameGlow {
  readonly #lights: { image: GameObjects.Image; alpha: number }[];

  constructor(scene: Scene, floorDepth: number, frontDepth: number) {
    for (let size = 0; size < SIZES; size++) {
      if (!scene.textures.exists(nameOf(size))) drawGlow(scene, size);
    }
    const light = (depth: number, alpha: number) => ({
      image: scene.add
        .image(0, 0, nameOf(0))
        .setDepth(depth)
        .setBlendMode(BlendModes.ADD)
        .setVisible(false),
      alpha,
    });
    this.#lights = [light(floorDepth, FLOOR_ALPHA), light(frontDepth, FRONT_ALPHA)];
  }

  hide(): void {
    for (const { image } of this.#lights) image.setVisible(false);
  }

  /** The strength goes from -1 to 1, and makes the light larger and brighter. */
  show({ x, y }: Position, flameHeight: number, strength: number): void {
    const size = Math.round(((strength + 1) / 2) * (SIZES - 1));
    for (const { image, alpha } of this.#lights) {
      image
        .setTexture(nameOf(Math.min(SIZES - 1, Math.max(0, size))))
        .setPosition(Math.round(x), Math.round(y))
        .setAlpha(alpha * (flameHeight / FULL_HEIGHT) * (0.92 + strength * 0.08))
        .setVisible(true);
    }
  }
}

function nameOf(size: number): string {
  return `flame_glow_${size}`;
}

/** Weaker as it goes away. A little chance in each dot avoids visible rings. */
function drawGlow(scene: Scene, size: number): void {
  const radius = RADIUS - (SIZES - 1 - size) * SIZE_STEP;
  const [width, height] = [radius * 2, Math.round(radius * FLATNESS) * 2];
  const texture = scene.textures.createCanvas(nameOf(size), width, height);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = CANDLELIGHT;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5) * 2;
      if (distance >= 1) continue;
      // The same dots in every size, seen from the middle, so that the light does not boil.
      const dot = random((x - width / 2) * 3.7 + (y - height / 2) * 911.3);
      context.globalAlpha = Math.max(
        0,
        (1 - distance) ** 1.4 + (dot - 0.5) * 0.06 * (1 - distance),
      );
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}
