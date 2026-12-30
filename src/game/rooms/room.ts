// This file is also used by tools/maps, which needs the ".ts" ending.
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen.ts';

/** Size of a tile, in pixels (RF90). */
export const TILE_SIZE = 16;

/** The smallest room, in tiles (RN09). It covers the whole screen. */
export const MIN_COLUMNS = Math.ceil(SCREEN_WIDTH / TILE_SIZE);
export const MIN_ROWS = Math.ceil(SCREEN_HEIGHT / TILE_SIZE);

export interface Position {
  x: number;
  y: number;
}

/** Position and size on the map, in pixels, from the top left corner. */
export interface Area extends Position {
  width: number;
  height: number;
}

/** A special point of a room (RF02). */
export type RoomPoint = Area &
  (
    | { type: 'character' | 'object'; contentId: string }
    | { type: 'door'; room: string; entrance: string }
    | { type: 'entrance'; name: string }
    /** A place that the scenes use. */
    | { type: 'spot'; name: string }
  );

/** Something nobody can walk through: the corners of its shape on the floor, in order. */
export type Solid = readonly Position[];

/**
 * What a piece does when Rember is close (RN139): a pot shakes on its base, a rope moves between its
 * ends, and a flute gives a note.
 */
export const REACTIONS = ['wobbles', 'trembles', 'sings'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** A loose piece of furniture. People pass in front of it and behind it. */
export interface Piece extends Area {
  image: string;
  /** The scenes use it to show or hide the piece. More than one can have the same name. */
  name: string;
  visible: boolean;
  reacts?: Reaction;
}

/**
 * Something that moves by itself in a room (RF96). It goes with a layer or a piece, and stops when
 * the scene hides it. With an empty name, it never stops.
 */
export type LifePart = { goesWith: string } & (
  | ({
      type:
        | 'whirl'
        | 'slit'
        | 'flame'
        | 'dust'
        | 'dial'
        | 'cloth'
        | 'passer'
        | 'hanging'
        | 'screen'
        | 'flag'
        | 'steam';
    } & Area)
  /** The corners of an area, or the places of a line in order. */
  | { type: 'wind' | 'soft_floor' | 'current'; shape: Position[] }
  /** A little creature that lives in the dust and looks at Rember. */
  | ({ type: 'burrower' } & Position)
  /** The room has no color while its layer shows (RN136). */
  | { type: 'color_loss' }
  /** The image of what is beyond the edge of the ground, in front of the darkness. */
  | ({ type: 'sky'; image: string } & Area)
  /** A star of the sky that sometimes shines more. */
  | ({ type: 'star' } & Position)
  /** The name of a file of assets/sounds that repeats. */
  | { type: 'sound'; sound: string }
  /** The name of a file of assets/music, which repeats, and where it is heard (RN137). */
  | ({ type: 'music'; music: string } & Area)
);

/** The map that Rember draws of a place (RF144). The drawing is assets/maps/<room>.png. */
export interface PlaceMap {
  /** The part of the room that the whole drawing shows. */
  frame: Area;
  /** Each one is drawn when Rember walks through it, except the one he knows by heart (RN155). */
  areas: (Area & { name: string; isHome?: true })[];
  /** What is far away, drawn after a scene shows it. */
  views: (Area & { scene: string })[];
  /** The middle of the top of each name, and the ID of its text. */
  labels: (Position & { text: string })[];
  /** Where the map shows Rember while he is in another room, such as his house. */
  insides: (Position & { room: string })[];
}

/** A room made in Tiled, already checked by tools/maps. */
export interface Room {
  columns: number;
  rows: number;
  points: RoomPoint[];
  pieces: Piece[];
  solids: Solid[];
  /** The solids that are not furniture. */
  walls: Solid[];
  life: LifePart[];
  /** The tile layers that stay in front of the furniture and the people, such as light. */
  frontLayers: string[];
  /** The image that repeats around the room, if there is one. Its corner is on the corner of the room. */
  outside?: string;
  /** What the map in the menu needs, if this place has one (RF144). */
  placeMap?: PlaceMap;
  /** The tile layers in the format of Tiled, with their tilesets inside. Only Phaser reads it. */
  map: object;
}

export interface RoomFiles {
  /** Every room, by ID. */
  rooms: Record<string, Room>;
  /** The address of each image, by the name the rooms use. */
  images: Record<string, string>;
}

/** The whole room, in pixels. */
export function roomArea({ columns, rows }: Pick<Room, 'columns' | 'rows'>): Area {
  return { x: 0, y: 0, width: columns * TILE_SIZE, height: rows * TILE_SIZE };
}

/** The middle of an area, on whole pixels. */
export function centerOf({ x, y, width, height }: Area): Position {
  return { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
}

export function isInside({ x, y }: Position, area: Area): boolean {
  return x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
}

/** The door under these feet, if there is one (RF01). */
export function doorAt(position: Position, points: readonly RoomPoint[]) {
  for (const point of points) {
    if (point.type === 'door' && isInside(position, point)) return point;
  }
  return undefined;
}
