import type { Scene } from 'phaser';
import type { Side } from '../core/scenes/script';
import { Figure } from './Figure';
import { directionOf, flameAt, sideOf } from './people/sheet';
import { followPath } from './rooms/path';
import type { Area, Position, Solid } from './rooms/room';
import { personSolid } from './rooms/walking';

/** Someone in the room, who can walk alone in a scene (RF50). */
export class Person {
  readonly figure: Figure;
  #position: Position;
  #facing: Position = { x: 0, y: 1 };
  #side: Side = 'down';
  /** Since the person started to walk. */
  #walked = 0;
  #moved = false;
  #path: readonly Position[] = [];
  #arrived: (() => void) | undefined;

  constructor(scene: Scene, id: string, { x, y }: Position) {
    this.#position = { x, y };
    this.figure = new Figure(scene, id, this.#position);
  }

  /** Where the feet are. */
  get position(): Position {
    return this.#position;
  }

  /** Where the person looks. */
  get facing(): Position {
    return this.#facing;
  }

  /** The space on the floor, to interact with. */
  get area(): Area {
    const { x, y } = this.#position;
    const half = this.#halfWidth;
    return { x: x - half, y: y - 4, width: half * 2, height: 6 };
  }

  /** The flame of the candle in the hands, and whether the body hides it (RF59). */
  get flame(): { area: Area; isHidden: boolean } {
    const { x, y } = this.figure;
    const walked = this.#moved ? this.#walked : 0;
    const hands = { x, y: y - this.figure.lift };
    return { area: flameAt(hands, this.#side, walked), isHidden: this.#side === 'up' };
  }

  get solid(): Solid {
    return personSolid(this.#position, this.#halfWidth);
  }

  /** Whether the person is on the way to somewhere, alone. */
  get isWalking(): boolean {
    return this.#arrived !== undefined;
  }

  /** Whether the person is doing something, such as cooking. */
  get isBusy(): boolean {
    return this.figure.currentPose !== undefined;
  }

  get #halfWidth(): number {
    return this.figure.isWide ? 38 : 7;
  }

  moveTo(position: Position, direction: Position): void {
    const { x, y } = this.#position;
    const distance = Math.hypot(position.x - x, position.y - y);
    // Against a wall, the legs do not move.
    if (distance > 0.1) {
      this.#walked += distance;
      this.#moved = true;
    }

    this.#position = position;
    if (direction.x !== 0 || direction.y !== 0) this.#facing = direction;
    this.#side = sideOf(direction, this.#side);
    this.figure.standAt(position);
    this.figure.show(this.#side, this.#moved ? this.#walked : 0);
  }

  /** Goes at once to another place, and forgets where it was going. */
  appearAt(position: Position): void {
    this.stop();
    this.#position = position;
    this.figure.standAt(position);
  }

  stop(): void {
    this.#path = [];
    this.#arrived?.();
    this.#arrived = undefined;
  }

  /** Turns to one side, without walking. */
  look(side: Side): void {
    this.moveTo(this.#position, directionOf(side));
  }

  /** Turns to this place, without walking. */
  lookAt({ x, y }: Position): void {
    this.moveTo(this.#position, { x: x - this.#position.x, y: y - this.#position.y });
  }

  /** Changes the drawing, such as to carry something. Without a pose, returns to normal. */
  pose(pose?: string): void {
    this.figure.pose(pose);
    this.figure.show(this.#side, 0);
  }

  /** Starts to walk. The promise ends when the person arrives. */
  walkAlong(path: readonly Position[]): Promise<void> {
    this.#path = path;
    return new Promise((resolve) => (this.#arrived = resolve));
  }

  /**
   * Walks this distance along the path, if there is one. Runs in every frame, before anything else
   * moves the person: whoever does not move again stands still.
   */
  follow(distance: number): void {
    if (!this.#moved) this.#walked = 0;
    this.#moved = false;
    this.figure.show(this.#side, 0);
    if (this.#arrived === undefined) return;

    const { position, points, direction } = followPath(this.#position, this.#path, distance);
    this.moveTo(position, direction);
    this.#path = points;

    if (points.length === 0) {
      this.#arrived();
      this.#arrived = undefined;
    }
  }
}
