import { posix } from 'node:path';
import {
  type Area,
  MIN_COLUMNS,
  MIN_ROWS,
  type Room,
  type RoomPoint,
  TILE_SIZE,
} from '../../src/game/rooms/room.ts';
import type { Problem } from '../content/checkContent.ts';

export interface MapFile {
  /** Relative to the maps folder, such as test_room.tmj. */
  path: string;
  source: string;
}

export interface MapsToCheck {
  maps: readonly MapFile[];
  tilesets: readonly MapFile[];
  /** The images that exist, relative to the maps folder. */
  images: readonly string[];
  /** The IDs that exist in the content of each language. */
  contentIds: Readonly<Record<string, ReadonlySet<string>>>;
}

export interface CheckedMaps {
  /** Every room, by ID. Only complete when there are no problems. */
  rooms: Record<string, Room>;
  /** The image of each tileset used, by the name the map gives it. */
  tilesets: Record<string, string>;
  problems: Problem[];
}

type Json = Record<string, unknown>;

/** The types of content each point can refer to. */
const CONTENT_TYPES = { character: ['character'], object: ['item', 'scene'] } as const;

const NAME = '[a-z0-9]+(?:_[a-z0-9]+)*';
const NAME_FORMAT = new RegExp(`^${NAME}$`);
const DOOR_FORMAT = new RegExp(`^(${NAME})/(${NAME})$`);

/** Checks every map made in Tiled and prepares it for the game. */
export function checkMaps({ maps, tilesets, images, contentIds }: MapsToCheck): CheckedMaps {
  const problems: Problem[] = [];
  const rooms: Record<string, Room> = {};
  const usedImages: Record<string, string> = {};
  const readTilesets = new Map<string, Json>();
  // Doors are checked at the end, when every room is known.
  const doors: { path: string; label: string; room: string; entrance: string }[] = [];

  for (const { path, source } of tilesets) {
    const report = (message: string) => problems.push({ path, message });
    const tileset = parse(source);

    if (tileset === null) {
      report('The file is not valid JSON.');
      continue;
    }
    readTilesets.set(path, tileset);

    if (tileset.tilewidth !== TILE_SIZE || tileset.tileheight !== TILE_SIZE) {
      report(`The tiles must be ${TILE_SIZE} x ${TILE_SIZE} pixels (RF90).`);
    }
    if (typeof tileset.image !== 'string') {
      report('The tileset must be made from a single image.');
    } else if (!images.includes(besides(path, tileset.image))) {
      report(`The image "${tileset.image}" does not exist.`);
    }
  }

  for (const { path, source } of maps) {
    const report = (message: string) => problems.push({ path, message });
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

    const embedded: Json[] = [];
    for (const { firstgid, source: file } of list(map.tilesets)) {
      const tilesetPath = typeof file === 'string' ? besides(path, file) : '';
      const tileset = readTilesets.get(tilesetPath);

      if (tileset === undefined) {
        report(`The tileset "${file ?? 'inside the map'}" must be a ".tsj" file in maps/tiles.`);
        continue;
      }
      // The path is unique, and the name written in Tiled may not be.
      const name = tilesetPath.replace(/\.tsj$/, '');
      if (typeof tileset.image === 'string') usedImages[name] = besides(tilesetPath, tileset.image);
      embedded.push({ ...tileset, firstgid, name });
    }

    const points: RoomPoint[] = [];
    const entrances = new Set<string>();
    const layerNames = new Set<string>();

    for (const layer of list(map.layers)) {
      if (layer.type === 'tilelayer') {
        if (!Array.isArray(layer.data)) {
          report('In the map properties, "Tile Layer Format" must be CSV.');
        }
        if (layerNames.has(String(layer.name))) {
          report(`There are two layers with the name "${layer.name}".`);
        }
        layerNames.add(String(layer.name));
        continue;
      }
      if (layer.type !== 'objectgroup') {
        report(`The layer "${layer.name}" must be a tile layer or an object layer.`);
        continue;
      }

      for (const object of list(layer.objects)) {
        const type = String(object.type ?? '');
        const name = String(object.name ?? '');
        const area: Area = {
          x: Number(object.x),
          y: Number(object.y),
          width: Number(object.width),
          height: Number(object.height),
        };
        const column = Math.floor(area.x / TILE_SIZE);
        const row = Math.floor(area.y / TILE_SIZE);
        // The same coordinates Tiled shows at the bottom of its window.
        const label = `${type || 'point'} "${name}" (tile ${column}, ${row})`;

        if (
          area.x < 0 ||
          area.y < 0 ||
          area.x + area.width > columns * TILE_SIZE ||
          area.y + area.height > rows * TILE_SIZE
        ) {
          report(`${label}: is outside the room.`);
        }

        const isRectangle = area.width > 0 && area.height > 0;
        if ((type === 'object' || type === 'door') && !isRectangle) {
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
          for (const [language, ids] of Object.entries(contentIds)) {
            if (!ids.has(name)) {
              report(`${label}: this ID does not exist in content/${language} (RN07).`);
            }
          }
          points.push({ type, contentId: name, ...area });
        } else if (type === 'door') {
          const [, room, entrance] = DOOR_FORMAT.exec(name) ?? [];
          if (room === undefined || entrance === undefined) {
            report(`${label}: the name must be "room/entrance", such as "test_room/start".`);
            continue;
          }
          doors.push({ path, label, room, entrance });
          points.push({ type, room, entrance, ...area });
        } else if (type === 'entrance') {
          if (!NAME_FORMAT.test(name)) {
            report(`${label}: the name must have only lowercase letters, numbers and "_".`);
          } else if (entrances.has(name)) {
            report(`${label}: there is another entrance with this name in the room.`);
          }
          entrances.add(name);
          points.push({ type, name, ...area });
        } else {
          report(`${label}: the class must be character, object, door or entrance.`);
        }
      }
    }

    rooms[roomId] = { columns, rows, points, map: { ...map, tilesets: embedded } };
  }

  for (const { path, label, room, entrance } of doors) {
    const points = rooms[room]?.points;

    if (points === undefined) {
      problems.push({ path, message: `${label}: the room "${room}" does not exist (RN07).` });
    } else if (!points.some((point) => point.type === 'entrance' && point.name === entrance)) {
      problems.push({
        path,
        message: `${label}: the room "${room}" has no entrance "${entrance}" (RN07).`,
      });
    }
  }

  return { rooms, tilesets: usedImages, problems };
}

function parse(source: string): Json | null {
  try {
    const value: unknown = JSON.parse(source);
    return typeof value === 'object' && value !== null ? (value as Json) : null;
  } catch {
    return null;
  }
}

function list(value: unknown): Json[] {
  return Array.isArray(value) ? (value as Json[]) : [];
}

/** The path of a file written inside another one, such as "tiles/a.tsj" inside "room.tmj". */
function besides(path: string, file: string): string {
  return posix.join(posix.dirname(path), file);
}
