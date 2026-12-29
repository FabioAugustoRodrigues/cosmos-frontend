import { isMap, isScalar, LineCounter, parseDocument } from 'yaml';
import { forbiddenTimeWord } from './forbiddenWords.ts';

export interface ContentFile {
  /** Shown in the problems, such as content/pt-BR/ui.yaml. */
  path: string;
  source: string;
  /** Whether every language uses the same texts. */
  shared?: boolean;
}

export interface Problem {
  path: string;
  /** Not used for maps: Tiled does not show the lines of its files. */
  line?: number;
  message: string;
}

export interface CheckedContent {
  /** Every text, by ID. Only complete when there are no problems. */
  texts: Record<string, string>;
  problems: Problem[];
}

/** The types of content an ID can start with (RN51). */
const TYPES = [
  'character',
  'excerpt',
  'item',
  'objective',
  'place',
  'revelation',
  'room',
  'scene',
  'song',
  'statistic',
  'symbol',
  'ui',
];

const ID_FORMAT = new RegExp(`^(${TYPES.join('|')})(_[a-z0-9]+)+$`);

/** Checks all the files of one language and joins their texts. */
export function checkContent(files: readonly ContentFile[]): CheckedContent {
  const texts = new Map<string, string>();
  const firstUse = new Map<string, string>();
  const problems: Problem[] = [];

  for (const { path, source, shared = false } of files) {
    const lines = new LineCounter();
    const document = parseDocument(source, { lineCounter: lines, uniqueKeys: false });
    const report = (offset: number, message: string) => {
      problems.push({ path, line: Math.max(1, lines.linePos(offset).line), message });
    };

    if (document.errors.length > 0) {
      for (const error of document.errors) {
        report(error.pos[0], `The YAML is not valid: ${error.message.split('\n')[0]}`);
      }
      continue;
    }

    if (!isMap(document.contents)) {
      report(0, 'The file must be a list of "id: text".');
      continue;
    }

    for (const { key, value } of document.contents.items) {
      const offset = isScalar(key) ? (key.range?.[0] ?? 0) : 0;
      const id = isScalar(key) ? String(key.value) : '';

      if (!ID_FORMAT.test(id)) {
        report(
          offset,
          `The ID "${id}" is not valid. Use lowercase letters without accents, numbers and "_", ` +
            `starting with one of these types: ${TYPES.join(', ')} (RN51).`,
        );
        continue;
      }

      if (id.startsWith('song_') !== shared) {
        report(offset, `"${id}": songs, and only songs, are in content/songs.yaml (RN56).`);
        continue;
      }

      const used = firstUse.get(id);
      if (used !== undefined) {
        report(offset, `The ID "${id}" is already used in ${used} (RN51).`);
        continue;
      }
      firstUse.set(id, `${path}:${lines.linePos(offset).line}`);

      const text = isScalar(value) ? value.value : value;
      if (text === null || text === '' || (typeof text === 'string' && text.trim() === '')) {
        report(offset, `"${id}" has no text.`);
        continue;
      }
      if (typeof text !== 'string') {
        report(offset, `"${id}" must be a text. If it is a number or yes/no, put it in quotes.`);
        continue;
      }

      const word = forbiddenTimeWord(text);
      if (word !== null) {
        report(offset, `"${id}" uses "${word}", a measure of time from Earth (RN52).`);
      }
      texts.set(id, text);
    }
  }

  return { texts: Object.fromEntries(texts), problems };
}

export function formatProblem({ path, line, message }: Problem): string {
  return `${line === undefined ? path : `${path}:${line}`}  ${message}`;
}
