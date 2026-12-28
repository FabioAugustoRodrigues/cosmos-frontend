import { Actions, Math as PhaserMath, type Scene, WEBGL } from 'phaser';
import { IVORY, SMOKE_BLACK } from './colors';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './screen';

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

  if (!scene.textures.exists(VIGNETTE)) drawVignette(scene);
  scene.add.image(0, 0, VIGNETTE).setOrigin(0).setScrollFactor(0).setDepth(depth);

  if (!scene.textures.exists(GRAIN)) drawGrain(scene);
  const grain = scene.add
    .tileSprite(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, GRAIN)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(depth);
  scene.time.addEvent({
    delay: GRAIN_TIME,
    loop: true,
    callback: () => {
      const place = () => PhaserMath.Between(0, GRAIN_SIZE - 1);
      grain.setTilePosition(place(), place());
    },
  });
}

function drawVignette(scene: Scene): void {
  const texture = scene.textures.createCanvas(VIGNETTE, SCREEN_WIDTH, SCREEN_HEIGHT);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = SMOKE_BLACK;
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const distance = Math.hypot(x / SCREEN_WIDTH - 0.5, y / SCREEN_HEIGHT - 0.5) / Math.SQRT1_2;
      const dark = Math.max(0, (distance - VIGNETTE_START) / (1 - VIGNETTE_START));
      if (dark === 0) continue;
      // A little chance in each dot avoids visible rings.
      context.globalAlpha = Math.min(1, dark * VIGNETTE_ALPHA + Math.random() * 0.02);
      context.fillRect(x, y, 1, 1);
    }
  }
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
