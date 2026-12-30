import { describe, expect, it } from 'vitest';
import { formatProblem } from '../content/checkContent.ts';
import { checkMaps } from './checkMaps.ts';

const TILESET = { image: 'a.png', tilewidth: 16, tileheight: 16 };
const START = { type: 'entrance', name: 'start', point: true, x: 40, y: 72, width: 0, height: 0 };
const KIPI = { ...START, type: 'character', name: 'character_kipi' };
const TABLE = { ...START, type: 'object', name: 'object_test_desk', y: 160, width: 32, height: 16 };
const WALL = { name: 'wall', rotation: 0, x: 0, y: 0, width: 640, height: 16 };
const COLLISION = { type: 'objectgroup', name: 'collision', objects: [WALL] };
const DOOR = { ...TABLE, type: 'door', name: 'house/start' };

const SPOT = { ...TABLE, type: 'spot', name: 'kitchen' };

const FURNITURE = {
  tiles: [
    {
      id: 3,
      image: 'furniture/jar.png',
      imagewidth: 20,
      imageheight: 30,
      objectgroup: { objects: [{ rotation: 0, x: 2, y: 24, width: 16, height: 6 }] },
    },
  ],
};
const JAR = { gid: 103, name: 'jar', rotation: 0, x: 200, y: 130, width: 20, height: 30 };

const points = (...objects: object[]) => ({ type: 'objectgroup', name: 'points', objects });

function map(objects: object[], changes: object = {}, furniture: object[] = []): object {
  return {
    orientation: 'orthogonal',
    infinite: false,
    width: 40,
    height: 23,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [
      { firstgid: 1, source: 'tiles/a.tsj' },
      { firstgid: 100, source: 'tiles/furniture.tsj' },
    ],
    layers: [
      { type: 'tilelayer', name: 'floor', data: [] },
      { type: 'objectgroup', name: 'furniture', objects: furniture },
      { type: 'tilelayer', name: 'light', data: [] },
      COLLISION,
      { type: 'objectgroup', name: 'points', objects },
    ],
    ...changes,
  };
}

function check(maps: Record<string, object>, tileset: object = TILESET, jarClass = '') {
  const furniture = { tiles: FURNITURE.tiles.map((tile) => ({ ...tile, type: jarClass })) };
  return checkMaps({
    maps: Object.entries(maps).map(([id, value]) => ({
      path: `${id}.tmj`,
      source: JSON.stringify(value),
    })),
    tilesets: [
      { path: 'tiles/a.tsj', source: JSON.stringify(tileset) },
      { path: 'tiles/furniture.tsj', source: JSON.stringify(furniture) },
    ],
    images: ['tiles/a.png', 'tiles/furniture/jar.png'],
    sounds: new Set(['hum']),
    music: new Set(['string']),
    drawings: new Set(['house']),
    contentIds: { 'pt-BR': new Set(['character_kipi']) },
  });
}

function problemsOf(...args: Parameters<typeof check>): string[] {
  return check(...args).problems.map(formatProblem);
}

describe('map checker', () => {
  it('RF02: reads the special points and joins the tileset to the map', () => {
    const { rooms, images, problems } = check({ house: map([START, KIPI, TABLE, DOOR]) });

    expect(problems).toEqual([]);
    expect(images).toEqual({ 'tiles/a': 'tiles/a.png' });
    expect(rooms.house).toMatchObject({
      columns: 40,
      rows: 23,
      points: [
        { type: 'entrance', name: 'start', x: 40, y: 72 },
        { type: 'character', contentId: 'character_kipi' },
        { type: 'object', contentId: 'object_test_desk', width: 32, height: 16 },
        { type: 'door', room: 'house', entrance: 'start' },
      ],
      map: { tilesets: [{ firstgid: 1, name: 'tiles/a', image: 'a.png' }] },
    });
  });

  it('RF07: reads what is seen around the room', () => {
    const around = (value: string) => ({ properties: [{ name: 'outside', value }] });
    const { rooms, images } = check({ house: map([START], around('tiles/a.png')) });

    expect(rooms.house?.outside).toBe('tiles/a.png');
    expect(images['tiles/a.png']).toBe('tiles/a.png');
    expect(problemsOf({ house: map([START], around('tiles/sand.png')) })).toEqual([
      expect.stringContaining('"tiles/sand.png" does not exist'),
    ]);
  });

  it('RF144: reads the map that Rember draws of a place', () => {
    const area = { ...TABLE, type: 'area', name: 'square' };
    const frame = { ...TABLE, type: 'frame', name: '' };
    const inside = { ...START, type: 'inside', name: 'house' };
    const withMap = (...objects: object[]) => {
      const { layers, ...rest } = map([START]) as { layers: object[] };
      return { ...rest, layers: [...layers, { type: 'objectgroup', name: 'map', objects }] };
    };

    const { rooms, problems } = check({ house: withMap(frame, area, inside) });
    expect(problems).toEqual([]);
    expect(rooms.house?.placeMap).toMatchObject({
      frame: { x: 40, y: 160, width: 32, height: 16 },
      areas: [{ name: 'square' }],
      insides: [{ room: 'house', x: 40, y: 72 }],
    });

    const home = withMap(frame, { ...area, type: 'home' });
    expect(check({ house: home }).rooms.house?.placeMap?.areas[0]?.isHome).toBe(true);

    expect(problemsOf({ house: withMap(area) })[0]).toContain('must have one frame');
    expect(problemsOf({ house: withMap(frame, area, area) })[0]).toContain('needs its own name');
    expect(problemsOf({ house: withMap(frame, { ...inside, name: 'ship' }) })[0]).toContain(
      'this room does not exist',
    );
    expect(problemsOf({ house: withMap(frame, { ...area, type: 'view' }) })[0]).toContain(
      'this ID does not exist',
    );
    expect(problemsOf({ shop: withMap(frame) })[0]).toContain('no drawing assets/maps/shop.png');
  });

  it('RN07: refuses a character that does not exist in the content', () => {
    const unknown = { ...KIPI, name: 'character_unica' };

    expect(problemsOf({ house: map([unknown]) })).toEqual([
      expect.stringContaining('character "character_unica" (tile 2, 4): this ID does not exist'),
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
    ['a character that points to an object', { ...KIPI, name: 'object_test_desk' }, 'an ID'],
    ['an object that points to a character', { ...TABLE, name: 'character_kipi' }, 'an ID'],
    ['a point without a class', { ...KIPI, type: '' }, 'the class must be'],
    ['a door without an entrance', { ...DOOR, name: 'house' }, '"room/entrance"'],
    ['a door without an area', { ...DOOR, width: 0, height: 0 }, 'a rectangle'],
    ['a character with an area', { ...KIPI, point: undefined, width: 16 }, 'a point'],
    ['a point outside the room', { ...KIPI, x: 641 }, 'outside the room'],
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
    [
      'compressed layers',
      { layers: [{ type: 'tilelayer', name: 'a', data: 'eJw' }, COLLISION] },
      'CSV',
    ],
    ['an image layer', { layers: [{ type: 'imagelayer', name: 'a' }, COLLISION] }, 'tile layer'],
  ])('RF02: refuses %s, which the game cannot show', (_name, changes, message) => {
    expect(problemsOf({ house: map([], changes) })).toEqual([expect.stringContaining(message)]);
  });

  it('RF02: refuses a tileset whose image does not exist', () => {
    expect(problemsOf({ house: map([]) }, { ...TILESET, image: 'b.png' })).toEqual([
      'tiles/a.tsj  The image "b.png" does not exist.',
    ]);
  });

  it('RF07: puts the furniture on the map, with the parts that touch the floor', () => {
    const hidden = { ...JAR, name: 'full_jar', visible: false, x: 300 };
    const { rooms, images, problems } = check({ house: map([START], {}, [JAR, hidden]) });
    const image = 'tiles/furniture/jar.png';

    expect(problems).toEqual([]);
    expect(images).toHaveProperty([image]);
    expect(rooms.house?.pieces).toEqual([
      { image, name: 'jar', visible: true, x: 200, y: 100, width: 20, height: 30 },
      { image, name: 'full_jar', visible: false, x: 300, y: 100, width: 20, height: 30 },
    ]);
    expect(rooms.house?.solids[1]).toEqual([
      { x: 202, y: 124 },
      { x: 218, y: 124 },
      { x: 218, y: 130 },
      { x: 202, y: 130 },
    ]);
  });

  it('RN139: reads what a piece does when Rember is close', () => {
    const { rooms, problems } = check({ house: map([START], {}, [JAR]) }, TILESET, 'wobbles');

    expect(problems).toEqual([]);
    expect(rooms.house?.pieces[0]?.reacts).toBe('wobbles');
    expect(check({ house: map([START], {}, [JAR]) }, TILESET, 'dances').problems).toEqual([
      expect.objectContaining({ message: expect.stringContaining('must be wobbles') }),
    ]);
  });

  it.each([
    ['an ellipse', { ellipse: true }],
    ['a turned rectangle', { rotation: 45 }],
    ['a line', { width: 0 }],
  ])('RF07: refuses %s as something solid', (_name, changes) => {
    const collision = { ...COLLISION, objects: [WALL, { ...WALL, ...changes }] };

    expect(problemsOf({ house: map([], { layers: [collision] }) })).toEqual([
      expect.stringContaining('a rectangle or a polygon'),
    ]);
  });

  it('RF50: accepts a spot that people can reach', () => {
    const { rooms, problems } = check({ house: map([START, SPOT]) });

    expect(problems).toEqual([]);
    expect(rooms.house?.points[1]).toMatchObject({ type: 'spot', name: 'kitchen' });
  });

  it('RF50: refuses a spot closed by something solid, and a repeated one', () => {
    const wall = { ...WALL, y: 120, height: 8 };
    const collision = { ...COLLISION, objects: [WALL, wall] };

    expect(
      problemsOf({ house: map([START, SPOT], { layers: [collision, points(START, SPOT)] }) }),
    ).toEqual([expect.stringContaining('nobody can walk to its middle')]);
    expect(problemsOf({ house: map([START, SPOT, SPOT]) })).toEqual([
      expect.stringContaining('another spot with this name'),
    ]);
  });

  it('RF02: keeps in front of the people only the layers above the furniture', () => {
    expect(check({ house: map([START]) }).rooms.house?.frontLayers).toEqual(['light']);
  });

  it.each([
    ['a larger piece', { ...JAR, width: 40 }, 'original size'],
    ['a turned piece', { ...JAR, rotation: 90 }, 'original size'],
    ['a piece that does not exist', { ...JAR, gid: 104 }, 'furniture tileset'],
  ])('RF90: refuses %s', (_name, piece, message) => {
    expect(problemsOf({ house: map([START], {}, [piece]) })).toEqual([
      expect.stringContaining(message),
    ]);
  });

  it('RF07: refuses a room that does not say what is solid', () => {
    const changes = { layers: [{ type: 'tilelayer', name: 'floor', data: [] }] };

    expect(problemsOf({ house: map([], changes) })).toEqual([expect.stringContaining('RF07')]);
  });

  it.each([
    ['an entrance inside a wall', { ...START, y: 10 }],
    ['a character inside a wall', { ...KIPI, y: 18 }],
    ['a character inside the furniture', { ...KIPI, x: 210, y: 127 }],
  ])('RF07: refuses %s', (_name, point) => {
    expect(problemsOf({ house: map([point], {}, [JAR]) })).toEqual([
      expect.stringContaining('something solid'),
    ]);
  });

  it('RF01: refuses an entrance on a door', () => {
    const objects = [START, DOOR, { ...START, name: 'other', y: 165 }];

    expect(problemsOf({ house: map(objects) })).toEqual([expect.stringContaining('on a door')]);
  });

  describe('life of the room', () => {
    const RECT = { rotation: 0, x: 32, y: 32, width: 16, height: 32 };
    const LINE = { ...RECT, width: 0, height: 0 };
    const corners = [
      { x: 0, y: 0 },
      { x: 9, y: 0 },
      { x: 9, y: 9 },
    ];
    const withLife = (...objects: object[]) => {
      const base = map([START], {}, [JAR]) as { layers: object[] };
      return { ...base, layers: [...base.layers, { type: 'objectgroup', name: 'life', objects }] };
    };

    it('RF96: reads what moves, and the layer or piece it goes with', () => {
      const house = withLife(
        { ...RECT, type: 'slit', name: 'light' },
        { ...RECT, type: 'dust', name: 'jar' },
        { ...RECT, type: 'cloth', name: '' },
        { ...RECT, type: 'passer', name: 'light' },
        { ...RECT, type: 'hanging', name: 'jar' },
        { ...RECT, type: 'screen', name: '' },
        { ...LINE, type: 'burrower', name: 'light', point: true },
        { ...RECT, type: 'steam', name: '' },
        { ...RECT, type: 'whirl', name: '' },
        { ...LINE, type: 'soft_floor', name: '', polygon: corners },
        { ...LINE, type: 'wind', name: '', polygon: corners },
        { ...LINE, type: 'current', name: 'light', polyline: corners },
        { ...LINE, type: 'sound', name: 'light/hum' },
        { ...LINE, type: 'sound', name: 'hum' },
        { ...RECT, type: 'music', name: 'light/string' },
      );
      const { rooms, problems } = check({ house });

      expect(problems).toEqual([]);
      expect(rooms.house?.life).toMatchObject([
        { type: 'slit', goesWith: 'light', x: 32, height: 32 },
        { type: 'dust', goesWith: 'jar' },
        { type: 'cloth', goesWith: '', width: 16 },
        { type: 'passer', goesWith: 'light' },
        { type: 'hanging', goesWith: 'jar' },
        { type: 'screen', goesWith: '', width: 16 },
        { type: 'burrower', goesWith: 'light', x: 32, y: 32 },
        { type: 'steam', goesWith: '' },
        { type: 'whirl', goesWith: '' },
        { type: 'soft_floor', goesWith: '', shape: [{ x: 32, y: 32 }, { x: 41 }, { y: 41 }] },
        { type: 'wind', goesWith: '', shape: [{ x: 32, y: 32 }, { x: 41 }, { y: 41 }] },
        { type: 'current', goesWith: 'light', shape: [{ x: 32, y: 32 }, { x: 41 }, { y: 41 }] },
        { type: 'sound', goesWith: 'light', sound: 'hum' },
        { type: 'sound', goesWith: '', sound: 'hum' },
        { type: 'music', goesWith: 'light', music: 'string', x: 32, height: 32 },
      ]);
    });

    it('RF96: reads the sky, and its image goes with the game', () => {
      const { rooms, images, problems } = check({
        house: withLife(
          { ...RECT, type: 'sky', name: 'light/a' },
          { ...LINE, type: 'star', name: 'light', point: true },
        ),
      });

      expect(problems).toEqual([]);
      expect(rooms.house?.life).toMatchObject([
        { type: 'sky', goesWith: 'light', image: 'tiles/a.png', x: 32, width: 16 },
        { type: 'star', goesWith: 'light', x: 32, y: 32 },
      ]);
      expect(images['tiles/a.png']).toBe('tiles/a.png');
    });

    it('RN136: reads the layer that takes the color away', () => {
      const house = withLife({ ...LINE, type: 'color_loss', name: 'light' });
      const { rooms, problems } = check({ house });

      expect(problems).toEqual([]);
      expect(rooms.house?.life).toEqual([{ type: 'color_loss', goesWith: 'light' }]);
    });

    it.each([
      [{ ...RECT, type: 'slit', name: 'lihgt' }, 'no layer or piece of furniture "lihgt"'],
      [{ ...LINE, type: 'flame', name: 'light' }, 'must be a rectangle'],
      [{ ...LINE, type: 'cloth', name: '' }, 'must be a rectangle'],
      [{ ...LINE, type: 'wind', name: '' }, 'must be a rectangle or a polygon'],
      [{ ...LINE, type: 'current', name: 'light' }, 'must be a line'],
      [{ ...LINE, type: 'sound', name: 'light/boom' }, 'no assets/sounds/boom.wav'],
      [{ ...RECT, type: 'music', name: 'boom' }, 'no assets/music/boom.mp3'],
      [{ ...LINE, type: 'music', name: 'string' }, 'must be a rectangle'],
      [{ ...RECT, type: 'sky', name: 'moon' }, 'no maps/tiles/moon.png'],
      [{ ...LINE, type: 'sky', name: 'a' }, 'must be a rectangle'],
      [{ ...RECT, type: 'star', name: '' }, 'must be a point'],
      [{ ...RECT, type: 'smoke', name: 'light' }, 'the class must be'],
    ])('RN130: refuses what would not move (%#)', (object, message) => {
      expect(problemsOf({ house: withLife(object) })).toEqual([expect.stringContaining(message)]);
    });
  });
});
