import { Actions, Math as PhaserMath, type Scene, Textures, WEBGL } from 'phaser';
import { colorNumber, IVORY, SMOKE_BLACK } from './colors';
import { onResize } from './onResize';

/** Only what is almost ivory shines, such as the flame and the slits of the column. */
const GLOW = { threshold: 0.7, blurRadius: 2, blurSteps: 2, blendAmount: 0.45 };

const VIGNETTE = 'filter_vignette';
/** Where the dark begins, from the center (0) to the corner (1), and how dark the corner is. */
const VIGNETTE_START = 0.55;
const VIGNETTE_ALPHA = 0.55;

const GRAIN = 'filter_grain';
const GRAIN_SIZE = 128;
/** The strongest grain, from 0 to 1. */
const GRAIN_ALPHA = 0.07;
/** Old film changes its grain with each picture, but not as fast as the screen. */
const GRAIN_TIME = 90;

/**
 * Makes the scene look like old film: light that spreads, dark corners and grain (RF92). Without
 * WebGL, the light does not spread.
 */
export function addFilters(scene: Scene, depth: number): void {
  if (scene.game.renderer.type === WEBGL) Actions.AddEffectBloom(scene.cameras.main, GLOW);

  if (!scene.textures.exists(VIGNETTE)) scene.textures.createCanvas(VIGNETTE, 1, 1);
  const vignette = scene.add.image(0, 0, VIGNETTE).setOrigin(0).setScrollFactor(0).setDepth(depth);

  if (!scene.textures.exists(GRAIN)) drawGrain(scene);
  const grain = scene.add
    .tileSprite(0, 0, scene.scale.width, scene.scale.height, GRAIN)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(depth);

  onResize(scene, (width, height) => {
    drawVignette(scene, width, height);
    vignette.setTexture(VIGNETTE);
    grain.setSize(width, height);
  });
  scene.time.addEvent({
    delay: GRAIN_TIME,
    loop: true,
    callback: () => {
      const place = () => PhaserMath.Between(0, GRAIN_SIZE - 1);
      grain.setTilePosition(place(), place());
    },
  });
}

function drawVignette(scene: Scene, width: number, height: number): void {
  const texture = scene.textures.get(VIGNETTE);
  if (!(texture instanceof Textures.CanvasTexture)) return;
  if (texture.width === width && texture.height === height) return;

  texture.setSize(width, height);
  const { context } = texture;
  const image = context.createImageData(width, height);
  const color = colorNumber(SMOKE_BLACK);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot(x / width - 0.5, y / height - 0.5) / Math.SQRT1_2;
      const dark = Math.max(0, (distance - VIGNETTE_START) / (1 - VIGNETTE_START));
      if (dark === 0) continue;
      // A little chance in each dot avoids visible rings.
      const alpha = Math.min(1, dark * VIGNETTE_ALPHA + Math.random() * 0.02);
      image.data.set(
        [color >> 16, (color >> 8) & 255, color & 255, alpha * 255],
        (y * width + x) * 4,
      );
    }
  }
  context.putImageData(image, 0, 0);
  texture.refresh();
}

/** Light and dark dots, each one more or less visible. */
function drawGrain(scene: Scene): void {
  const texture = scene.textures.createCanvas(GRAIN, GRAIN_SIZE, GRAIN_SIZE);
  if (texture === null) return;

  const { context } = texture;
  for (let y = 0; y < GRAIN_SIZE; y++) {
    for (let x = 0; x < GRAIN_SIZE; x++) {
      context.globalAlpha = Math.random() * GRAIN_ALPHA;
      context.fillStyle = Math.random() < 0.5 ? IVORY : SMOKE_BLACK;
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}
