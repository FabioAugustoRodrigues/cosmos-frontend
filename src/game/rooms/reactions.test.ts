import { describe, expect, it } from 'vitest';
import { Reactions } from './reactions';
import type { Piece, Reaction } from './room';

const piece = (x: number, reacts?: Reaction): Piece => ({
  image: 'a.png',
  name: '',
  visible: true,
  x,
  y: 60,
  width: 20,
  height: 40,
  ...(reacts && { reacts }),
});
const FAR = { x: 0, y: 95 };

describe('reactions', () => {
  it('RN139: a pot shakes once when Rember touches it, and again only after he leaves', () => {
    const room = new Reactions([piece(100), piece(200, 'wobbles')]);

    expect(room.update(FAR, false)).toEqual([]);
    expect(room.update({ x: 194, y: 95 }, false)).toEqual([1]);
    expect(room.update({ x: 194, y: 95 }, false)).toEqual([]);
    expect(room.update({ x: 184, y: 95 }, false)).toEqual([]);
    expect(room.update({ x: 194, y: 95 }, false)).toEqual([]);
    room.update(FAR, false);
    expect(room.update({ x: 194, y: 95 }, false)).toEqual([1]);
  });

  it('RN139: pots on a slab shake only when he walks against it', () => {
    const room = new Reactions([piece(200, 'wobbles')]);
    room.update(FAR, false);

    expect(room.update({ x: 210, y: 112 }, false)).toEqual([]);
    expect(room.update({ x: 210, y: 112 }, true)).toEqual([0]);
  });

  it('RN139: a flute answers from farther than a pot', () => {
    const room = new Reactions([piece(200, 'sings'), piece(200, 'wobbles')]);
    room.update(FAR, false);

    expect(room.update({ x: 178, y: 95 }, false)).toEqual([0]);
  });

  it('RN139: what is close when he comes into the room stays quiet', () => {
    expect(new Reactions([piece(200, 'wobbles')]).update({ x: 194, y: 95 }, false)).toEqual([]);
  });
});
