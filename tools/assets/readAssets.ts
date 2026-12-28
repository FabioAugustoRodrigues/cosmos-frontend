import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { AssetsToCheck, ImageSize } from './checkAssets.ts';

const ASSETS_FOLDER = 'assets';

/** Finds the files of assets/ and reads the fonts and the size of the people. */
export function readAssets(root: string): Pick<AssetsToCheck, 'paths' | 'people' | 'fonts'> {
  const paths = readdirSync(join(root, ASSETS_FOLDER), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  const fonts = paths
    .filter((path) => path.endsWith('.xml'))
    .map((path) => [path, readFileSync(join(root, path), 'utf8')] as const);

  const people = paths
    .filter((path) => /^assets\/people\/.*\.png$/.test(path))
    .map((path) => [path, sizeOf(readFileSync(join(root, path)))] as const);

  return { paths, people: Object.fromEntries(people), fonts: Object.fromEntries(fonts) };
}

/** Every PNG has its size in the same place. */
function sizeOf(png: Buffer): ImageSize {
  if (png.length < 24) return { width: 0, height: 0 };
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
