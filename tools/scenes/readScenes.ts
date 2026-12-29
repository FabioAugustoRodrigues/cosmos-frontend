import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readAssets } from '../assets/readAssets.ts';
import { languages, readContent } from '../content/readContent.ts';
import { readMaps } from '../maps/readMaps.ts';
import { type CheckedScenes, checkScenes } from './checkScenes.ts';

export const SCENES_FOLDER = 'scenes';

/** Reads and checks every scene. Without valid texts and maps there is nothing to compare with. */
export function readScenes(root: string): CheckedScenes {
  const { rooms, problems } = readMaps(root);
  if (problems.length > 0) return { scenes: [], problems };

  const files = readdirSync(join(root, SCENES_FOLDER))
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => ({
      path: `${SCENES_FOLDER}/${name}`,
      source: readFileSync(join(root, SCENES_FOLDER, name), 'utf8'),
    }));
  const { paths } = readAssets(root);
  const namesIn = (format: RegExp) =>
    new Set(paths.flatMap((path) => format.exec(path)?.[1] ?? []));

  return checkScenes({
    files,
    rooms,
    texts: Object.fromEntries(languages(root).map((l) => [l, readContent(root, l).texts])),
    sounds: namesIn(/^assets\/sounds\/(.+)\.wav$/),
    people: namesIn(/^assets\/people\/(.+)\.png$/),
    portraits: namesIn(/^assets\/portraits\/(.+)\.png$/),
  });
}
