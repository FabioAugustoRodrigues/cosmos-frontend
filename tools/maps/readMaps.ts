import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Problem } from '../content/checkContent.ts';
import { languages, readContent } from '../content/readContent.ts';
import { type CheckedMaps, checkMaps, type MapFile } from './checkMaps.ts';

export const MAPS_FOLDER = 'maps';

/** Files of Tiled that are not part of the game. */
const IGNORED = /(^|\/)\.|\.tiled-(project|session)$/;

/** Reads and checks every map. Without valid content there is nothing to compare with. */
export function readMaps(root: string): CheckedMaps {
  const contentIds: Record<string, Set<string>> = {};
  for (const language of languages(root)) {
    const { texts, problems } = readContent(root, language);
    if (problems.length > 0) return { rooms: {}, images: {}, problems };
    contentIds[language] = new Set(Object.keys(texts));
  }

  const folder = join(root, MAPS_FOLDER);
  const maps: MapFile[] = [];
  const tilesets: MapFile[] = [];
  const images: string[] = [];
  const wrongFiles: Problem[] = [];

  const files = readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((path) => !IGNORED.test(path))
    .sort();

  for (const path of files) {
    const inTiles = path.startsWith('tiles/');

    if (!inTiles && path.endsWith('.tmj') && !path.includes('/')) {
      maps.push({ path, source: readFileSync(join(folder, path), 'utf8') });
    } else if (inTiles && path.endsWith('.tsj')) {
      tilesets.push({ path, source: readFileSync(join(folder, path), 'utf8') });
    } else if (inTiles && path.endsWith('.png')) {
      images.push(path);
    } else {
      wrongFiles.push({
        path,
        message: 'Maps must be ".tmj" files in maps/, with ".tsj" and ".png" files in maps/tiles/.',
      });
    }
  }

  const namesIn = (assets: string) =>
    new Set(readdirSync(join(root, assets)).map((file) => file.replace(/\.\w+$/, '')));
  const sounds = namesIn('assets/sounds');
  const music = namesIn('assets/music');
  const drawings = namesIn('assets/maps');
  const checked = checkMaps({ maps, tilesets, images, sounds, music, drawings, contentIds });
  const problems = [...wrongFiles, ...checked.problems].map((problem) => ({
    ...problem,
    path: `${MAPS_FOLDER}/${problem.path}`,
  }));

  return { ...checked, problems };
}
