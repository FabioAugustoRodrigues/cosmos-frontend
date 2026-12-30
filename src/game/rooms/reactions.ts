import { distanceTo } from './glints.ts';
import type { Area, Piece, Position, Reaction } from './room.ts';

/** From how far Rember makes each one react, from his feet to the base of the piece. */
const REACH: Record<Reaction, number> = { wobbles: 7, trembles: 20, sings: 26 };
/** Pots on top of something shake when he walks against it. */
const PUSH_REACH = 15;
/** He has to go this much further before it reacts again. */
const LEAVES = 12;
/** The part of the drawing that is on the floor. */
const BASE = 12;

/** Which pieces react now. Each one does it once each time that Rember comes close (RN139). */
export class Reactions {
  readonly #pieces: readonly { index: number; base: Area; reacts: Reaction }[];
  #near: Set<number> | undefined;

  constructor(pieces: readonly Piece[]) {
    this.#pieces = pieces.flatMap(({ x, y, width, height, reacts }, index) => {
      const base = { x, y: y + height - BASE, width, height: BASE };
      return reacts === undefined ? [] : [{ index, base, reacts }];
    });
  }

  /** Returns the places of the pieces in the room. */
  update(feet: Position, isPushing: boolean): number[] {
    const distances = this.#pieces.map(({ index, base, reacts }) => {
      const pushes = isPushing && reacts === 'wobbles';
      return { index, far: distanceTo(base, feet) - (pushes ? PUSH_REACH : REACH[reacts]) };
    });
    const isNew = ({ index }: { index: number }) => this.#near?.has(index) === false;
    const close = distances.filter(({ far }) => far <= 0);
    // What was already close when he came into the room stays quiet.
    const started = this.#near === undefined ? [] : close.filter(isNew);

    const stays = distances.filter(
      ({ index, far }) => far <= LEAVES && this.#near?.has(index) === true,
    );
    this.#near = new Set([...close, ...stays].map(({ index }) => index));
    return started.map(({ index }) => index);
  }
}
