import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { AssetsToCheck } from './checkAssets.ts';

const ASSETS_FOLDER = 'assets';

/** Finds the files of assets/ and reads the fonts. */
export function readAssets(root: string): Pick<AssetsToCheck, 'paths' | 'fonts'> {
  const paths = readdirSync(join(root, ASSETS_FOLDER), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  const fonts = paths
    .filter((path) => path.endsWith('.xml'))
    .map((path) => [path, readFileSync(join(root, path), 'utf8')] as const);

  return { paths, fonts: Object.fromEntries(fonts) };
}
