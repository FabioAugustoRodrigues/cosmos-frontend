import type { GameObjects, Scene } from 'phaser';
import { tremble, wobble } from './life/motion';
import type { Reaction } from './rooms/room';

const WOBBLE_TIME = 620;
const TREMBLE_TIME = 700;
/** The parts of a pot, from the top, and how much each one leans. The base stays on the floor. */
const POT = [
  { until: 0.35, leans: 1 },
  { until: 0.68, leans: 0.5 },
  { until: 1, leans: 0 },
];
const ROPE_PARTS = 14;

/**
 * Moves the drawing of a piece for a moment (RN139). It is cut in parts that move in whole pixels,
 * because to turn or stretch it would break the art (RF90).
 */
export class PieceMotion {
  readonly #scene: Scene;
  readonly #moving = new Set<GameObjects.Image>();

  constructor(scene: Scene) {
    this.#scene = scene;
  }

  play(piece: GameObjects.Image, reaction: Exclude<Reaction, 'sings'>): void {
    if (!piece.visible || this.#moving.has(piece)) return;

    const { width, height } = piece;
    const cut = (x: number, y: number, right: number, bottom: number) =>
      this.#scene.add
        .image(piece.x, piece.y, piece.texture)
        .setOrigin(piece.originX, piece.originY)
        .setDepth(piece.depth)
        .setCrop(x, y, right - x, bottom - y);

    const parts =
      reaction === 'wobbles'
        ? POT.map(({ until, leans }, i) => ({
            image: cut(
              0,
              Math.round((POT[i - 1]?.until ?? 0) * height),
              width,
              Math.round(until * height),
            ),
            move: (time: number) => ({ x: wobble(time) * leans, y: 0 }),
          }))
        : Array.from({ length: ROPE_PARTS }, (_, i) => ({
            image: cut(
              Math.round((i / ROPE_PARTS) * width),
              0,
              Math.round(((i + 1) / ROPE_PARTS) * width),
              height,
            ),
            // The first part has the post, and the last one the knot on the next post.
            move: (time: number) => ({ x: 0, y: tremble(time, i / (ROPE_PARTS - 1)) }),
          }));

    this.#moving.add(piece);
    piece.setAlpha(0);
    this.#scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: reaction === 'wobbles' ? WOBBLE_TIME : TREMBLE_TIME,
      onUpdate: ({ progress }) => {
        for (const { image, move } of parts) {
          const { x, y } = move(progress);
          image.setPosition(piece.x + Math.round(x), piece.y + Math.round(y));
        }
      },
      onComplete: () => {
        for (const { image } of parts) image.destroy();
        piece.setAlpha(1);
        this.#moving.delete(piece);
      },
    });
  }
}
