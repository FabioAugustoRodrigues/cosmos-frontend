import type { GameObjects, Scene } from 'phaser';
import { colorNumber, SMOKE_BLACK } from '../colors';
import type { Area, Position } from '../rooms/room';
import { random } from './motion';

/** How dark it is where the light does not reach, from 0 to 1. */
const DARKEST = 0.72;
const RADIUS = 160;
/** The floor is seen a little from the front. */
const FLATNESS = 0.8;
/** Up to this part of the way, there is no darkness. */
const CLEAR = 0.2;
/** A window larger than the room also shows what is around it. */
const AROUND = 1000;

const TEXTURE = 'darkness';

/** A dark room with a light that moves: everything is dark, except around it (RF59). */
export class Darkness {
  readonly #room: Area;
  readonly #opening: GameObjects.Image;
  readonly #rest: GameObjects.Graphics;

  constructor(scene: Scene, room: Area, depth: number) {
    this.#room = room;
    if (!scene.textures.exists(TEXTURE)) drawOpening(scene);
    this.#opening = scene.add.image(0, 0, TEXTURE).setOrigin(0).setDepth(depth);
    this.#rest = scene.add.graphics().setDepth(depth);
  }

  hide(): void {
    this.#opening.setVisible(false);
    this.#rest.clear();
  }

  show({ x, y }: Position): void {
    const { width, height } = this.#opening;
    const [left, top] = [Math.round(x - width / 2), Math.round(y - height / 2)];
    this.#opening.setPosition(left, top).setVisible(true);

    const start = { x: this.#room.x - AROUND, y: this.#room.y - AROUND };
    const end = {
      x: this.#room.x + this.#room.width + AROUND,
      y: this.#room.y + this.#room.height + AROUND,
    };
    this.#rest
      .clear()
      .fillStyle(colorNumber(SMOKE_BLACK), DARKEST)
      .fillRect(start.x, start.y, end.x - start.x, top - start.y)
      .fillRect(start.x, top + height, end.x - start.x, end.y - top - height)
      .fillRect(start.x, top, left - start.x, height)
      .fillRect(left + width, top, end.x - left - width, height);
  }
}

/** Darker as it goes away. A little chance in each dot avoids visible rings. */
function drawOpening(scene: Scene): void {
  const [width, height] = [RADIUS * 2, Math.round(RADIUS * FLATNESS) * 2];
  const texture = scene.textures.createCanvas(TEXTURE, width, height);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = SMOKE_BLACK;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5) * 2;
      const part = Math.min(1, Math.max(0, (distance - CLEAR) / (1 - CLEAR)));
      const chance = part < 1 ? (random(x * 3.7 + y * 911.3) - 0.5) * 0.06 : 0;
      context.globalAlpha = Math.min(
        DARKEST,
        Math.max(0, DARKEST * part ** 1.3 + chance * Math.min(1, part * 4)),
      );
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}
