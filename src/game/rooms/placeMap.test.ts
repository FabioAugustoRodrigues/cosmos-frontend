import { describe, expect, it } from 'vitest';
import { areasAt, drawnParts, homeOf, onPaper, placeAround } from './placeMap';
import type { PlaceMap, Room } from './room';

const MAP: PlaceMap = {
  frame: { x: 0, y: 0, width: 1000, height: 400 },
  areas: [
    { name: 'west', x: 0, y: 0, width: 500, height: 400 },
    { name: 'east', x: 500, y: 0, width: 500, height: 400 },
  ],
  views: [{ scene: 'scene_far', x: 0, y: 0, width: 1000, height: 80 }],
  labels: [],
  insides: [{ room: 'house', x: 900, y: 200 }],
};
const SIZE = { width: 200, height: 80 };
const ROOMS = { village: { placeMap: MAP }, house: {}, cave: {} } as unknown as Record<
  string,
  Room
>;

describe('map of a place', () => {
  it('RF144: shows Rember where he is, and at the door while he is inside', () => {
    expect(placeAround(ROOMS, 'village', { x: 5, y: 6 })).toMatchObject({
      room: 'village',
      at: { x: 5, y: 6 },
      isInside: false,
    });
    expect(placeAround(ROOMS, 'house', { x: 5, y: 6 })).toMatchObject({
      room: 'village',
      at: { x: 900, y: 200 },
      isInside: true,
    });
    expect(placeAround(ROOMS, 'cave', { x: 5, y: 6 })).toBeUndefined();
  });

  it('RF144: puts a place of the room on the paper', () => {
    expect(onPaper({ x: 500, y: 200 }, MAP, SIZE)).toEqual({ x: 100, y: 40 });
    expect(onPaper({ x: -300, y: 900 }, MAP, SIZE)).toEqual({ x: 0, y: 79 });
  });

  it('RN155: the paper starts empty, and each part appears after Rember walks there', () => {
    expect(areasAt({ x: 20, y: 300 }, MAP)).toEqual(['west']);
    const empty = drawnParts(MAP, SIZE, new Set());
    const west = drawnParts(MAP, SIZE, new Set(['west']));

    for (let x = 0; x < SIZE.width; x++) expect(empty(x, 50)).toBe(false);
    for (let x = 0; x < 90; x++) expect(west(x, 50)).toBe(true);
    for (let x = 110; x < SIZE.width; x++) expect(west(x, 50)).toBe(false);
  });

  it('RN155: the part with the house of Rember is there from the start', () => {
    const [west, east] = MAP.areas;
    if (west === undefined || east === undefined) throw new Error('The map needs two areas.');
    const map: PlaceMap = { ...MAP, areas: [west, { ...east, isHome: true }] };

    expect(homeOf(map)).toEqual(['east']);
    expect(areasAt({ x: 900, y: 300 }, map)).toEqual([]);
    expect(homeOf(MAP)).toEqual([]);
  });

  it('RN156: what is far away appears only after its scene', () => {
    expect(drawnParts(MAP, SIZE, new Set(['west', 'east']))(20, 5)).toBe(false);
    const all = drawnParts(MAP, SIZE, new Set(['west', 'east', 'scene_far']));
    for (let x = 0; x < SIZE.width; x++) expect([all(x, 5), all(x, 50)]).toEqual([true, true]);
  });
});
