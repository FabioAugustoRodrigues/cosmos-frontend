import type { Scene } from 'phaser';
import { Figure } from './Figure';
import { followPath } from './rooms/path';
import type { Area, Position, Solid } from './rooms/room';
import { personSolid } from './rooms/walking';

/** Someone in the room, who can walk alone in a scene (RF50). */
export class Person {
  readonly figure: Figure;
  #position: Position;
  #facing: Position = { x: 0, y: 1 };
  #path: readonly Position[] = [];
  #arrived: (() => void) | undefined;

  constructor(scene: Scene, { x, y }: Position) {
    this.#position = { x, y };
    this.figure = new Figure(scene, this.#position);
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
    return { x: x - 7, y: y - 4, width: 14, height: 6 };
  }

  get solid(): Solid {
    return personSolid(this.#position);
  }

  moveTo(position: Position, direction: Position): void {
    this.#position = position;
    if (direction.x !== 0 || direction.y !== 0) this.#facing = direction;
    this.figure.standAt(position);
    this.figure.lookTo(direction);
  }

  /** Starts to walk. The promise ends when the person arrives. */
  walkAlong(path: readonly Position[]): Promise<void> {
    this.#path = path;
    return new Promise((resolve) => (this.#arrived = resolve));
  }

  /** Walks this distance along the path, if there is one. Runs in every frame. */
  follow(distance: number): void {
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
