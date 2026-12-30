import { REACTIONS, type Reaction, type Solid, TILE_SIZE } from '../../src/game/rooms/room.ts';
import type { Problem } from '../content/checkContent.ts';
import type { MapFile } from './checkMaps.ts';
import { besides, type Json, list, parse, solidOf } from './tiled.ts';

export interface PieceModel {
  image: string;
  width: number;
  height: number;
  /** The parts that touch the floor, drawn in the collision editor of Tiled. */
  feet: Solid[];
  /** The class of the piece in Tiled. */
  reacts?: Reaction;
}

/** Either one image cut in tiles, or a collection of furniture with one image for each piece. */
export interface Tileset {
  source: Json;
  image?: string;
  pieces: ReadonlyMap<number, PieceModel>;
}

export function checkTilesets(
  files: readonly MapFile[],
  images: readonly string[],
  problems: Problem[],
): Map<string, Tileset> {
  const tilesets = new Map<string, Tileset>();

  for (const { path, source: text } of files) {
    const report = (message: string) => problems.push({ path, message });
    const source = parse(text);

    const findImage = (file: unknown): string => {
      const image = besides(path, String(file));
      if (!images.includes(image)) report(`The image "${file}" does not exist.`);
      return image;
    };

    if (source === null) {
      report('The file is not valid JSON.');
      continue;
    }

    if (source.image !== undefined) {
      if (source.tilewidth !== TILE_SIZE || source.tileheight !== TILE_SIZE) {
        report(`The tiles must be ${TILE_SIZE} x ${TILE_SIZE} pixels (RF90).`);
      }
      tilesets.set(path, { source, image: findImage(source.image), pieces: new Map() });
      continue;
    }

    const pieces = new Map<number, PieceModel>();
    for (const tile of list(source.tiles)) {
      const shapes = list((tile.objectgroup as Json | undefined)?.objects);
      const feet = shapes.map(solidOf).filter((solid) => solid !== null);

      if (feet.length < shapes.length) {
        report(`The collision of "${tile.image}" must have only rectangles and polygons.`);
      }
      const type = String(tile.type ?? '');
      const reacts = REACTIONS.find((reaction) => reaction === type);
      if (type !== '' && reacts === undefined) {
        report(`The class of "${tile.image}" must be ${REACTIONS.join(', ')} or empty (RN139).`);
      }
      pieces.set(Number(tile.id), {
        image: findImage(tile.image),
        width: Number(tile.imagewidth),
        height: Number(tile.imageheight),
        feet,
        ...(reacts !== undefined && { reacts }),
      });
    }
    tilesets.set(path, { source, pieces });
  }

  return tilesets;
}
