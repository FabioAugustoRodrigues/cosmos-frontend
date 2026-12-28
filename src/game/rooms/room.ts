// This file is also used by tools/maps, which needs the ".ts" ending.
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen.ts';

/** Size of a tile, in pixels (RF90). */
export const TILE_SIZE = 16;

/** The smallest room, in tiles (RN09). It covers the whole screen. */
export const MIN_COLUMNS = Math.ceil(SCREEN_WIDTH / TILE_SIZE);
export const MIN_ROWS = Math.ceil(SCREEN_HEIGHT / TILE_SIZE);

/** Position and size on the map, in pixels, from the top left corner. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A special point of a room (RF02). */
export type RoomPoint = Area &
  (
    | { type: 'character' | 'object'; contentId: string }
    | { type: 'door'; room: string; entrance: string }
    | { type: 'entrance'; name: string }
  );

/** A room made in Tiled, already checked by tools/maps. */
export interface Room {
  columns: number;
  rows: number;
  points: RoomPoint[];
  /** The map in the format of Tiled, with its tilesets inside. Only Phaser reads it. */
  map: object;
}

export interface RoomFiles {
  /** Every room, by ID. */
  rooms: Record<string, Room>;
  /** The address of each tileset image, by the name of the tileset. */
  tilesets: Record<string, string>;
}

/**
 * The part of the room the camera can show, in pixels. The screen is 22.5 tiles high, so a room of
 * 23 tiles loses half a tile at the top, where there is usually a wall (RN09).
 */
export function cameraArea({ columns, rows }: Pick<Room, 'columns' | 'rows'>): Area {
  const width = columns * TILE_SIZE;
  const height = rows * TILE_SIZE;
  const top = rows === MIN_ROWS ? height - SCREEN_HEIGHT : 0;

  return { x: 0, y: top, width, height: height - top };
}
