import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  type CheckedContent,
  checkContent,
  type ContentFile,
  type Problem,
} from './checkContent.ts';

export const CONTENT_FOLDER = 'content';
/** The same in every language (RN56). */
const SONGS_FILE = 'songs.yaml';

/** The languages that have a folder in content/. */
export function languages(root: string): string[] {
  return readdirSync(join(root, CONTENT_FOLDER), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** Reads and checks every file of a language, including the ones in subfolders. */
export function readContent(root: string, language: string): CheckedContent {
  const folder = join(root, CONTENT_FOLDER, language);
  const songs = join(root, CONTENT_FOLDER, SONGS_FILE);
  const files: ContentFile[] = existsSync(songs)
    ? [
        {
          path: `${CONTENT_FOLDER}/${SONGS_FILE}`,
          source: readFileSync(songs, 'utf8'),
          shared: true,
        },
      ]
    : [];
  const wrongFiles: Problem[] = [];

  const entries = readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();

  for (const file of entries) {
    const path = relative(root, file).split(sep).join('/');

    if (file.endsWith('.yaml')) {
      files.push({ path, source: readFileSync(file, 'utf8') });
    } else {
      wrongFiles.push({ path, line: 1, message: 'Content files must end in ".yaml".' });
    }
  }

  const { texts, problems } = checkContent(files);
  return { texts, problems: [...wrongFiles, ...problems] };
}
