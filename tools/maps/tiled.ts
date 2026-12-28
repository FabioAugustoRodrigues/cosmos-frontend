import { posix } from 'node:path';
import type { Area, Solid } from '../../src/game/rooms/room.ts';

/** Helpers to read the files of Tiled. */
export type Json = Record<string, unknown>;

export function parse(source: string): Json | null {
  try {
    const value: unknown = JSON.parse(source);
    return typeof value === 'object' && value !== null ? (value as Json) : null;
  } catch {
    return null;
  }
}

export function list(value: unknown): Json[] {
  return Array.isArray(value) ? (value as Json[]) : [];
}

/** The path of a file written inside another one, such as "tiles/a.tsj" inside "room.tmj". */
export function besides(path: string, file: string): string {
  return posix.join(posix.dirname(path), file);
}

export function areaOf({ x, y, width, height }: Json): Area {
  return { x: Number(x), y: Number(y), width: Number(width), height: Number(height) };
}

function rectangle({ x, y, width, height }: Area): Solid {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** The shape of a rectangle or polygon drawn in Tiled, or null when it is something else. */
export function solidOf(object: Json): Solid | null {
  const area = areaOf(object);
  const corners = list(object.polygon);

  if (object.rotation !== 0 || object.ellipse === true) return null;
  if (corners.length > 2) {
    return corners.map(({ x, y }) => ({ x: area.x + Number(x), y: area.y + Number(y) }));
  }
  return area.width > 0 && area.height > 0 ? rectangle(area) : null;
}
