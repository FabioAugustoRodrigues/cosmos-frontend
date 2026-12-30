import type { GameObjects, Scene } from 'phaser';
import { colorNumber, IVORY } from './colors';
import { drawRing } from './GoalLight';
import type { Position } from './rooms/room';
import { drawLargeStar } from './star';

const SPARKS = 9;
/** Each spark leaves a little after the one before. */
const SPARK_DELAY = 35;
const FLIGHT_TIME = 620;
/** First they open around the star, and then they fly. */
const SPREAD = 26;
const ARRIVAL_TIME = 260;
const ARRIVAL_RADIUS = 9;

const TOUCH = { time: 230, radius: 7 };

const WAVE_TIME = 1500;
const WAVE_RADIUS = 340;
/** One ring behind the other. */
const WAVE_GAP = 26;

/** The glint of something that was seen turns into sparks, which someone keeps (RF145). */
export class FoundLight {
  readonly #scene: Scene;
  readonly #floorDepth: number;
  readonly #frontDepth: number;

  constructor(scene: Scene, floorDepth: number, frontDepth: number) {
    this.#scene = scene;
    this.#floorDepth = floorDepth;
    this.#frontDepth = frontDepth;
  }

  /** The sparks follow whoever receives them. Ends when all of them arrive. */
  gather(from: Position, to: () => Position, color: string): Promise<void> {
    const sparks = this.#scene.add.graphics().setDepth(this.#frontDepth);
    const total = FLIGHT_TIME + SPARK_DELAY * (SPARKS - 1);

    return this.#play(total, (progress) => {
      const end = to();
      sparks.clear();
      for (let i = 0; i < SPARKS; i++) {
        const time = (progress * total - i * SPARK_DELAY) / FLIGHT_TIME;
        if (time <= 0 || time >= 1) continue;

        const angle = (i / SPARKS) * Math.PI * 2;
        const middle = {
          x: from.x + Math.cos(angle) * SPREAD * 2,
          y: from.y + Math.sin(angle) * SPREAD * 2,
        };
        const t = time * time * (3 - 2 * time);
        const at = (a: number, b: number, c: number) =>
          Math.round((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c);
        const side = i % 3 === 0 ? 3 : 2;
        sparks
          .fillStyle(colorNumber(i % 2 === 0 ? color : IVORY))
          .fillRect(at(from.x, middle.x, end.x), at(from.y, middle.y, end.y), side, side);
      }
    }).then(() => {
      sparks.destroy();
      return this.#flash(to, ARRIVAL_TIME, ARRIVAL_RADIUS);
    });
  }

  /** The answer to the key, before anything else happens (RN139). */
  touch(place: Position): Promise<void> {
    return this.#flash(() => place, TOUCH.time, TOUCH.radius);
  }

  /** Nothing else shines here: a light goes over the floor of the whole place. */
  async spread(place: Position): Promise<void> {
    const wave = this.#scene.add.graphics().setPosition(place.x, place.y);
    wave.setDepth(this.#floorDepth);
    await this.#play(WAVE_TIME, (progress) => {
      const radius = WAVE_RADIUS * (1 - (1 - progress) ** 2);
      wave.clear();
      for (const [i, alpha] of [0.8, 0.45, 0.2].entries()) {
        const size = radius - i * WAVE_GAP;
        if (size > 4) drawRing(wave, colorNumber(IVORY), size, alpha * (1 - progress));
      }
    });
    wave.destroy();
  }

  /** A small star opens and closes. */
  async #flash(to: () => Position, time: number, largest: number): Promise<void> {
    let star: GameObjects.Graphics | undefined;
    await this.#play(time, (progress) => {
      const { x, y } = to();
      star?.destroy();
      star = drawLargeStar(
        this.#scene,
        IVORY,
        Math.max(1, Math.round(largest * Math.sin(Math.PI * progress))),
      )
        .setPosition(Math.round(x), Math.round(y))
        .setDepth(this.#frontDepth);
    });
    star?.destroy();
  }

  #play(duration: number, draw: (progress: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.#scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        onUpdate: ({ progress }) => draw(progress),
        onComplete: () => resolve(),
      });
    });
  }
}
