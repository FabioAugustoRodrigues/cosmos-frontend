import { describe, expect, it } from 'vitest';
import { formatProblem } from '../content/checkContent.ts';
import { checkMaps } from './checkMaps.ts';

const TILESET = { image: 'a.png', tilewidth: 16, tileheight: 16 };
const START = { type: 'entrance', name: 'start', point: true, x: 32, y: 32, width: 0, height: 0 };
const SEIVA = { ...START, type: 'character', name: 'character_seiva' };
const TABLE = { ...START, type: 'object', name: 'scene_test_table', width: 32, height: 16 };
const DOOR = { ...TABLE, type: 'door', name: 'house/start' };

function map(objects: object[], changes: object = {}): object {
  return {
    orientation: 'orthogonal',
    infinite: false,
    width: 40,
    height: 23,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [{ firstgid: 1, source: 'tiles/a.tsj' }],
    layers: [
      { type: 'tilelayer', name: 'floor', data: [] },
      { type: 'objectgroup', name: 'points', objects },
    ],
    ...changes,
  };
}

function check(maps: Record<string, object>, tileset: object = TILESET) {
  return checkMaps({
    maps: Object.entries(maps).map(([id, value]) => ({
      path: `${id}.tmj`,
      source: JSON.stringify(value),
    })),
    tilesets: [{ path: 'tiles/a.tsj', source: JSON.stringify(tileset) }],
    images: ['tiles/a.png'],
    contentIds: { 'pt-BR': new Set(['character_seiva', 'scene_test_table']) },
  });
}

function problemsOf(...args: Parameters<typeof check>): string[] {
  return check(...args).problems.map(formatProblem);
}

describe('map checker', () => {
  it('RF02: reads the special points and joins the tileset to the map', () => {
    const { rooms, tilesets, problems } = check({ house: map([START, SEIVA, TABLE, DOOR]) });

    expect(problems).toEqual([]);
    expect(tilesets).toEqual({ 'tiles/a': 'tiles/a.png' });
    expect(rooms.house).toMatchObject({
      columns: 40,
      rows: 23,
      points: [
        { type: 'entrance', name: 'start', x: 32, y: 32 },
        { type: 'character', contentId: 'character_seiva' },
        { type: 'object', contentId: 'scene_test_table', width: 32, height: 16 },
        { type: 'door', room: 'house', entrance: 'start' },
      ],
      map: { tilesets: [{ firstgid: 1, name: 'tiles/a', image: 'a.png' }] },
    });
  });

  it('RN07: refuses a character or object that does not exist in the content', () => {
    const objects = [
      { ...SEIVA, name: 'character_nobody' },
      { ...TABLE, name: 'item_nothing' },
    ];

    expect(problemsOf({ house: map(objects) })).toEqual([
      'house.tmj  character "character_nobody" (tile 2, 2): this ID does not exist in content/pt-BR (RN07).',
      'house.tmj  object "item_nothing" (tile 2, 2): this ID does not exist in content/pt-BR (RN07).',
    ]);
  });

  it('RN07: refuses a door to a room or an entrance that does not exist', () => {
    const objects = [START, { ...DOOR, name: 'street/start' }, { ...DOOR, name: 'house/window' }];

    expect(problemsOf({ house: map(objects) })).toEqual([
      expect.stringContaining('the room "street" does not exist'),
      expect.stringContaining('the room "house" has no entrance "window"'),
    ]);
  });

  it('RN07: accepts a door to a room that is read later', () => {
    const maps = { house: map([{ ...DOOR, name: 'street/start' }]), street: map([START]) };

    expect(problemsOf(maps)).toEqual([]);
  });

  it.each([
    ['a character that points to an object', { ...SEIVA, name: 'scene_test_table' }, 'an ID'],
    ['an object that points to a character', { ...TABLE, name: 'character_seiva' }, 'an ID'],
    ['a point without a class', { ...SEIVA, type: '' }, 'the class must be'],
    ['a door without an entrance', { ...DOOR, name: 'house' }, '"room/entrance"'],
    ['a door without an area', { ...DOOR, width: 0, height: 0 }, 'a rectangle'],
    ['a character with an area', { ...SEIVA, point: undefined, width: 16 }, 'a point'],
    ['a point outside the room', { ...SEIVA, x: 641 }, 'outside the room'],
  ])('RF02: refuses %s', (_name, object, message) => {
    expect(problemsOf({ house: map([START, object]) })).toEqual([expect.stringContaining(message)]);
  });

  it('RF02: refuses two entrances with the same name', () => {
    expect(problemsOf({ house: map([START, START]) })).toEqual([
      expect.stringContaining('another entrance'),
    ]);
  });

  it.each([
    ['39 x 23', { width: 39 }],
    ['40 x 22', { height: 22 }],
  ])('RN09: refuses a room of %s tiles', (size, changes) => {
    expect(problemsOf({ house: map([], changes) })).toEqual([expect.stringContaining(size)]);
  });

  it('RF90: refuses tiles that are not 16 x 16', () => {
    expect(problemsOf({ house: map([], { tilewidth: 32 }) })).toEqual([
      expect.stringContaining('RF90'),
    ]);
    expect(problemsOf({ house: map([]) }, { ...TILESET, tileheight: 32 })).toEqual([
      expect.stringContaining('RF90'),
    ]);
  });

  it.each([
    ['an infinite map', { infinite: true }, 'not infinite'],
    ['a tileset inside the map', { tilesets: [{ firstgid: 1 }] }, '".tsj"'],
    ['compressed layers', { layers: [{ type: 'tilelayer', name: 'a', data: 'eJw' }] }, 'CSV'],
    ['an image layer', { layers: [{ type: 'imagelayer', name: 'a' }] }, 'tile layer'],
  ])('RF02: refuses %s, which the game cannot show', (_name, changes, message) => {
    expect(problemsOf({ house: map([], changes) })).toEqual([expect.stringContaining(message)]);
  });

  it('RF02: refuses a tileset whose image does not exist', () => {
    expect(problemsOf({ house: map([]) }, { ...TILESET, image: 'b.png' })).toEqual([
      'tiles/a.tsj  The image "b.png" does not exist.',
    ]);
  });
});
