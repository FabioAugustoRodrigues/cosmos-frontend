import {
  type Area,
  centerOf,
  isInside,
  type LifePart,
  MIN_COLUMNS,
  MIN_ROWS,
  type Piece,
  type PlaceMap,
  type Position,
  type Room,
  type RoomPoint,
  type Solid,
  TILE_SIZE,
} from '../../src/game/rooms/room.ts';
import { findPath } from '../../src/game/rooms/path.ts';
import { personSolid, touchesSolid } from '../../src/game/rooms/walking.ts';
import type { Problem } from '../content/checkContent.ts';
import { checkTilesets, type Tileset } from './checkTilesets.ts';
import { areaOf, besides, type Json, list, parse, solidOf } from './tiled.ts';

export interface MapFile {
  /** Relative to the maps folder, such as rember_house.tmj. */
  path: string;
  source: string;
}

export interface MapsToCheck {
  maps: readonly MapFile[];
  tilesets: readonly MapFile[];
  /** The images that exist, relative to the maps folder. */
  images: readonly string[];
  /** The names of the files in assets/sounds. */
  sounds: ReadonlySet<string>;
  /** The names of the files in assets/music. */
  music: ReadonlySet<string>;
  /** The names of the files in assets/maps. */
  drawings: ReadonlySet<string>;
  /** The IDs that exist in the content of each language. */
  contentIds: Readonly<Record<string, ReadonlySet<string>>>;
}

export interface CheckedMaps {
  /** Every room, by ID. Only complete when there are no problems. */
  rooms: Record<string, Room>;
  /** The file of each image used, by the name the rooms use. */
  images: Record<string, string>;
  problems: Problem[];
}

type Report = (message: string) => void;

interface UsedTileset {
  firstgid: number;
  name: string;
  tileset: Tileset;
}

/** The types of content each point can refer to. */
const CONTENT_TYPES = { character: ['character'], object: ['item', 'object'] } as const;

/** The kinds of life that are a rectangle. */
const AREAS_OF_LIFE = [
  'slit',
  'flame',
  'dust',
  'dial',
  'cloth',
  'passer',
  'hanging',
  'screen',
  'flag',
  'steam',
  'whirl',
] as const;

const NAME = '[a-z0-9]+(?:_[a-z0-9]+)*';
const NAME_FORMAT = new RegExp(`^${NAME}$`);
const DOOR_FORMAT = new RegExp(`^(${NAME})/(${NAME})$`);

/** Checks every map made in Tiled and prepares it for the game. */
export function checkMaps({
  maps,
  tilesets,
  images,
  sounds,
  music,
  drawings,
  contentIds,
}: MapsToCheck): CheckedMaps {
  const problems: Problem[] = [];
  const rooms: Record<string, Room> = {};
  const usedImages: Record<string, string> = {};
  const readTilesets = checkTilesets(tilesets, images, problems);

  for (const { path, source } of maps) {
    const report: Report = (message) => problems.push({ path, message });
    const roomId = path.replace(/\.tmj$/, '');
    const map = parse(source);

    if (!NAME_FORMAT.test(roomId)) {
      report('The file name must have only lowercase letters without accents, numbers and "_".');
      continue;
    }
    if (map === null) {
      report('The file is not valid JSON.');
      continue;
    }
    if (map.orientation !== 'orthogonal' || map.infinite === true) {
      report('The map must be orthogonal and not infinite.');
      continue;
    }
    if (map.tilewidth !== TILE_SIZE || map.tileheight !== TILE_SIZE) {
      report(`The tiles must be ${TILE_SIZE} x ${TILE_SIZE} pixels (RF90).`);
      continue;
    }

    const columns = Number(map.width);
    const rows = Number(map.height);
    if (columns < MIN_COLUMNS || rows < MIN_ROWS) {
      report(
        `The room has ${columns} x ${rows} tiles. The minimum is ${MIN_COLUMNS} x ${MIN_ROWS} (RN09).`,
      );
    }

    const used = findTilesets(path, map, readTilesets, report);
    const layers = list(map.layers);
    const tileLayers = layers.filter((layer) => layer.type === 'tilelayer');
    const furnitureAt = layers.findIndex((layer) => layer.name === 'furniture');
    checkLayers(layers, tileLayers, report);

    const { pieces, feet } = readFurniture(objectsOf(layers, 'furniture'), used, report);
    const points = readPoints(objectsOf(layers, 'points'), contentIds, report);
    const walls = readCollision(objectsOf(layers, 'collision'), report);
    const solids = [...walls, ...feet];
    const names = new Set([...tileLayers, ...pieces].map(({ name }) => String(name)));
    const files = { sounds, music, images: new Set(images) };
    const life = readLife(objectsOf(layers, 'life'), names, files, report);
    checkPlaces(
      points,
      solids,
      { x: 0, y: 0, width: columns * TILE_SIZE, height: rows * TILE_SIZE },
      report,
    );

    const forTiles = used.filter(({ tileset }) => tileset.image !== undefined);
    for (const { name, tileset } of forTiles) {
      if (tileset.image !== undefined) usedImages[name] = tileset.image;
    }
    for (const { image } of pieces) usedImages[image] = image;
    for (const part of life) if (part.type === 'sky') usedImages[part.image] = part.image;
    const placeMap = readPlaceMap(objectsOf(layers, 'map'), contentIds, report);
    if (placeMap !== undefined && !drawings.has(roomId)) {
      report(`There is no drawing assets/maps/${roomId}.png (RF144).`);
    }
    const outside = readOutside(map, path, images, report);
    if (outside !== undefined) usedImages[outside] = outside;

    rooms[roomId] = {
      columns,
      rows,
      points,
      pieces,
      solids,
      walls,
      life,
      ...(outside !== undefined && { outside }),
      ...(placeMap !== undefined && { placeMap }),
      frontLayers: tileLayers
        .filter((layer) => furnitureAt !== -1 && layers.indexOf(layer) > furnitureAt)
        .map((layer) => String(layer.name)),
      map: {
        ...map,
        layers: tileLayers,
        tilesets: forTiles.map(({ firstgid, name, tileset }) => ({
          ...tileset.source,
          firstgid,
          name,
        })),
      },
    };
  }

  checkDoors(rooms, problems);
  checkInsides(rooms, problems);
  return { rooms, images: usedImages, problems };
}

/** The map property that says what repeats around the room, because Rember is always in the middle. */
function readOutside(
  map: Json,
  path: string,
  images: readonly string[],
  report: Report,
): string | undefined {
  const property = list(map.properties).find(({ name }) => name === 'outside');
  if (property === undefined) return undefined;

  const image = besides(path, String(property.value));
  if (images.includes(image)) return image;
  report(`The map property "outside" must be an image: "${image}" does not exist (RF07).`);
  return undefined;
}

function findTilesets(
  path: string,
  map: Json,
  tilesets: ReadonlyMap<string, Tileset>,
  report: Report,
): UsedTileset[] {
  const used: UsedTileset[] = [];

  for (const { firstgid, source } of list(map.tilesets)) {
    const tilesetPath = typeof source === 'string' ? besides(path, source) : '';
    const tileset = tilesets.get(tilesetPath);

    if (tileset === undefined) {
      report(`The tileset "${source ?? 'inside the map'}" must be a ".tsj" file in maps/tiles.`);
      continue;
    }
    // The path is unique, and the name written in Tiled may not be.
    used.push({ firstgid: Number(firstgid), name: tilesetPath.replace(/\.tsj$/, ''), tileset });
  }

  return used;
}

function checkLayers(layers: Json[], tileLayers: Json[], report: Report): void {
  const names = new Set<string>();

  for (const layer of tileLayers) {
    if (!Array.isArray(layer.data)) {
      report('In the map properties, "Tile Layer Format" must be CSV.');
    }
  }
  for (const layer of layers) {
    const name = String(layer.name);

    if (names.has(name)) report(`There are two layers with the name "${name}".`);
    names.add(name);

    if (layer.type === 'objectgroup') {
      if (!['furniture', 'collision', 'points', 'life', 'map'].includes(name)) {
        report(
          `The object layer "${name}" must be called furniture, collision, points, life or map.`,
        );
      }
    } else if (layer.type !== 'tilelayer') {
      report(`The layer "${name}" must be a tile layer or an object layer.`);
    }
  }
  if (objectsOf(layers, 'collision').length === 0) {
    report('The object layer "collision" must say what is solid (RF07).');
  }
}

function objectsOf(layers: Json[], name: string): Json[] {
  const layer = layers.find((layer) => layer.type === 'objectgroup' && layer.name === name);
  return list(layer?.objects);
}

function readFurniture(objects: Json[], tilesets: UsedTileset[], report: Report) {
  const pieces: Piece[] = [];
  const feet: Solid[] = [];

  for (const object of objects) {
    const gid = Number(object.gid ?? 0);
    const tileset = tilesets.findLast(({ firstgid }) => firstgid <= gid);
    const model = tileset?.tileset.pieces.get(gid - (tileset?.firstgid ?? 0));
    const { x, y, width, height } = areaOf(object);
    const label = labelOf('furniture', object);

    if (model === undefined) {
      report(`${label}: must be a piece of the furniture tileset, not flipped.`);
      continue;
    }
    if (width !== model.width || height !== model.height || object.rotation !== 0) {
      report(`${label}: must keep its original size, with no rotation (RF90).`);
      continue;
    }

    // Tiled counts the position of a piece from its bottom left corner.
    const corner = { x: Math.round(x), y: Math.round(y) - height };
    const [name, visible] = [String(object.name ?? ''), object.visible !== false];
    const { image, reacts } = model;
    pieces.push({
      image,
      name,
      visible,
      ...corner,
      width,
      height,
      ...(reacts !== undefined && { reacts }),
    });
    for (const solid of model.feet) {
      feet.push(solid.map((point) => ({ x: corner.x + point.x, y: corner.y + point.y })));
    }
  }

  return { pieces, feet };
}

function readCollision(objects: Json[], report: Report): Solid[] {
  return objects.flatMap((object) => {
    const solid = solidOf(object);
    if (solid !== null) return [solid];

    report(`${labelOf('collision', object)}: must be a rectangle or a polygon, not turned.`);
    return [];
  });
}

function readPoints(
  objects: Json[],
  contentIds: MapsToCheck['contentIds'],
  report: Report,
): RoomPoint[] {
  const points: RoomPoint[] = [];
  const named = new Set<string>();

  for (const object of objects) {
    const type = String(object.type ?? '');
    const name = String(object.name ?? '');
    const area = areaOf(object);
    const label = labelOf(type || 'point', object);

    const isRectangle = area.width > 0 && area.height > 0;
    if ((type === 'object' || type === 'door' || type === 'spot') && !isRectangle) {
      report(`${label}: must be a rectangle.`);
    }
    if ((type === 'character' || type === 'entrance') && object.point !== true) {
      report(`${label}: must be a point.`);
    }

    if (type === 'character' || type === 'object') {
      const allowed: readonly string[] = CONTENT_TYPES[type];
      if (!allowed.some((prefix) => name.startsWith(`${prefix}_`))) {
        report(`${label}: the name must be an ID that starts with ${allowed.join(' or ')}.`);
        continue;
      }
      // The interactions of the objects are checked with the scenes.
      for (const [language, ids] of Object.entries(type === 'character' ? contentIds : {})) {
        if (!ids.has(name)) {
          report(`${label}: this ID does not exist in content/${language} (RN07).`);
        }
      }
      points.push({ type, contentId: name, ...area });
    } else if (type === 'door') {
      const [, room, entrance] = DOOR_FORMAT.exec(name) ?? [];
      if (room === undefined || entrance === undefined) {
        report(`${label}: the name must be "room/entrance", such as "rember_house/start".`);
        continue;
      }
      points.push({ type, room, entrance, ...area });
    } else if (type === 'entrance' || type === 'spot') {
      if (!NAME_FORMAT.test(name)) {
        report(`${label}: the name must have only lowercase letters, numbers and "_".`);
      } else if (named.has(`${type} ${name}`)) {
        report(`${label}: there is another ${type} with this name in the room.`);
      }
      named.add(`${type} ${name}`);
      points.push({ type, name, ...area });
    } else {
      report(`${label}: the class must be character, object, door, entrance or spot.`);
    }
  }

  return points;
}

/** What moves by itself (RF96). Each one goes with a layer or a piece, or never stops. */
function readLife(
  objects: Json[],
  names: ReadonlySet<string>,
  files: Record<'sounds' | 'music' | 'images', ReadonlySet<string>>,
  report: Report,
): LifePart[] {
  const life: LifePart[] = [];

  for (const object of objects) {
    const type = String(object.type ?? '');
    const name = String(object.name ?? '');
    const area = areaOf(object);
    const label = labelOf(type || 'life', object);
    // A sound, a music and a sky also have the name of their file, at the end.
    const file = name.slice(name.lastIndexOf('/') + 1);
    const hasFile = ['sound', 'music', 'sky'].includes(type);
    const goesWith = hasFile ? name.slice(0, Math.max(0, name.lastIndexOf('/'))) : name;

    if (goesWith !== '' && !names.has(goesWith)) {
      report(`${label}: there is no layer or piece of furniture "${goesWith}" (RN130).`);
    }

    if (isAreaOfLife(type)) {
      if (!(area.width > 0 && area.height > 0)) report(`${label}: must be a rectangle.`);
      life.push({ type, goesWith, ...area });
    } else if (type === 'wind' || type === 'soft_floor') {
      const shape = solidOf(object);
      if (shape === null) report(`${label}: must be a rectangle or a polygon, not turned.`);
      else life.push({ type, goesWith, shape: [...shape] });
    } else if (type === 'current') {
      const shape = list(object.polyline).map((corner) => ({
        x: area.x + Number(corner.x),
        y: area.y + Number(corner.y),
      }));
      if (shape.length < 2 || object.rotation !== 0) {
        report(`${label}: must be a line, not turned.`);
      }
      life.push({ type, goesWith, shape });
    } else if (type === 'color_loss') {
      life.push({ type, goesWith });
    } else if (type === 'sound') {
      if (!files.sounds.has(file)) report(`${label}: there is no assets/sounds/${file}.wav.`);
      life.push({ type, goesWith, sound: file });
    } else if (type === 'music') {
      if (!files.music.has(file)) report(`${label}: there is no assets/music/${file}.mp3.`);
      if (!(area.width > 0 && area.height > 0)) report(`${label}: must be a rectangle.`);
      life.push({ type, goesWith, music: file, ...area });
    } else if (type === 'sky') {
      const image = `tiles/${file}.png`;
      if (!files.images.has(image)) report(`${label}: there is no maps/${image}.`);
      if (!(area.width > 0 && area.height > 0)) report(`${label}: must be a rectangle.`);
      life.push({ type, goesWith, image, ...area });
    } else if (type === 'star' || type === 'burrower') {
      if (object.point !== true) report(`${label}: must be a point.`);
      life.push({ type, goesWith, x: area.x, y: area.y });
    } else {
      report(
        `${label}: the class must be ${AREAS_OF_LIFE.join(', ')}, wind, soft_floor, current, color_loss, sky, star, burrower, sound or music.`,
      );
    }
  }

  return life;
}

/** The map that Rember draws of this place (RF144), if it has one. */
function readPlaceMap(
  objects: Json[],
  contentIds: MapsToCheck['contentIds'],
  report: Report,
): PlaceMap | undefined {
  if (objects.length === 0) return undefined;

  const frames: Area[] = [];
  const map: Omit<PlaceMap, 'frame'> = { areas: [], views: [], labels: [], insides: [] };
  for (const object of objects) {
    const type = String(object.type ?? '');
    const name = String(object.name ?? '');
    const area = areaOf(object);
    const label = labelOf(type || 'map', object);

    const isRectangle = area.width > 0 && area.height > 0;
    if (['frame', 'area', 'home', 'view'].includes(type) && !isRectangle) {
      report(`${label}: must be a rectangle.`);
    }
    if (['label', 'inside'].includes(type) && object.point !== true) {
      report(`${label}: must be a point.`);
    }
    if (['view', 'label'].includes(type)) {
      const isMissing = Object.values(contentIds).some((ids) => !hasText(ids, name));
      if (isMissing) report(`${label}: this ID does not exist in the content.`);
    }

    if (type === 'frame') frames.push(area);
    else if (type === 'area' || type === 'home') {
      if (!NAME_FORMAT.test(name) || map.areas.some((other) => other.name === name)) {
        report(`${label}: needs its own name, with only lowercase letters, numbers and "_".`);
      }
      map.areas.push({ name, ...area, ...(type === 'home' && { isHome: true }) });
    } else if (type === 'view') map.views.push({ scene: name, ...area });
    else if (type === 'label') map.labels.push({ text: name, x: area.x, y: area.y });
    else if (type === 'inside') map.insides.push({ room: name, x: area.x, y: area.y });
    else report(`${label}: the class must be frame, area, home, view, label or inside.`);
  }

  const [frame] = frames;
  if (frame !== undefined && frames.length === 1) return { frame, ...map };
  report('The object layer "map" must have one frame (RF144).');
  return undefined;
}

/** The lines of a scene are its ID with a number. */
function hasText(ids: ReadonlySet<string>, id: string): boolean {
  return ids.has(id) || ids.has(`${id}_1`);
}

function checkInsides(rooms: Record<string, Room>, problems: Problem[]): void {
  for (const [id, { placeMap }] of Object.entries(rooms)) {
    for (const { room, x, y } of placeMap?.insides ?? []) {
      if (rooms[room] !== undefined) continue;
      const label = labelOf('inside', { name: room, x, y });
      problems.push({ path: `${id}.tmj`, message: `${label}: this room does not exist (RF144).` });
    }
  }
}

function isAreaOfLife(type: string): type is (typeof AREAS_OF_LIFE)[number] {
  return AREAS_OF_LIFE.some((area) => area === type);
}

/** Whoever stands on a point needs a free place. */
function checkPlaces(points: RoomPoint[], solids: Solid[], room: Area, report: Report): void {
  const doors = points.filter((point) => point.type === 'door');

  for (const point of points) {
    const name = 'contentId' in point ? point.contentId : 'name' in point ? point.name : point.room;
    const label = labelOf(point.type, { ...point, name });
    const end: Position = { x: point.x + point.width, y: point.y + point.height };

    if (!isInside(point, room) || !isInside(end, room)) {
      report(`${label}: is outside the room.`);
    } else if (point.type === 'character' || point.type === 'entrance') {
      if (touchesSolid(point, solids)) report(`${label}: is on something solid (RF07).`);
    } else if (point.type === 'spot' && !isReachable(centerOf(point), points, solids, room)) {
      report(`${label}: nobody can walk to its middle from the first entrance (RF50).`);
    }
    if (point.type === 'entrance' && doors.some((door) => isInside(point, door))) {
      report(`${label}: is on a door, so Rember would leave right away (RF01).`);
    }
  }
}

function isReachable(goal: Position, points: RoomPoint[], solids: Solid[], room: Area): boolean {
  const start = points.find((point) => point.type === 'entrance');
  if (start === undefined) return !touchesSolid(goal, solids);

  const people = points.filter((point) => point.type === 'character').map(personSolid);
  return findPath(start, goal, [...solids, ...people], room).reached;
}

function checkDoors(rooms: Record<string, Room>, problems: Problem[]): void {
  for (const [id, { points }] of Object.entries(rooms)) {
    for (const point of points) {
      if (point.type !== 'door') continue;

      const { room, entrance } = point;
      const label = labelOf('door', { ...point, name: `${room}/${entrance}` });
      const report = (message: string) =>
        problems.push({ path: `${id}.tmj`, message: `${label}: ${message} (RN07).` });
      const target = rooms[room];

      if (target === undefined) {
        report(`the room "${room}" does not exist`);
      } else if (!target.points.some((p) => p.type === 'entrance' && p.name === entrance)) {
        report(`the room "${room}" has no entrance "${entrance}"`);
      }
    }
  }
}

/** The tile is the same one Tiled shows at the bottom of its window. */
function labelOf(type: string, object: { name?: unknown; x?: unknown; y?: unknown }): string {
  const tile = [object.x, object.y].map((value) => Math.floor(Number(value) / TILE_SIZE));
  return `${type} "${object.name ?? ''}" (tile ${tile.join(', ')})`;
}
