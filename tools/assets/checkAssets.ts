import {
  FRAME_WIDTH,
  isFloatSheet,
  isIdleSheet,
  isStrip,
  isWalkSheet,
} from '../../src/game/people/sheet.ts';
import type { Problem } from '../content/checkContent.ts';

export interface ImageSize {
  width: number;
  height: number;
}

export interface AssetsToCheck {
  /** Every file, relative to the project, such as assets/voices/character_kipi.wav. */
  paths: readonly string[];
  /** The width and the height of each image in assets/people, by path. */
  people: Readonly<Record<string, ImageSize>>;
  /** The source of each font, by path. */
  fonts: Readonly<Record<string, string>>;
  /** The texts of each language, by ID. */
  texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

const FORMATS = [
  /^assets\/fonts\/[a-z0-9_]+\.(png|xml|OFL\.txt)$/,
  /^assets\/maps\/[a-z0-9_]+\.png$/,
  /^assets\/music\/[a-z0-9_]+\.mp3$/,
  /^assets\/sounds\/[a-z0-9_]+\.wav$/,
  /^assets\/songs\/song_[a-z0-9_]+\.wav$/,
  /^assets\/(people|portraits|voices)\/([^/]+)\.(png|wav)$/,
];

/** Finds what would silently fail in the game: a portrait nobody uses, a letter nobody sees. */
export function checkAssets({ paths, people, fonts, texts }: AssetsToCheck): Problem[] {
  const problems: Problem[] = [];

  for (const path of paths) {
    const [folder, ending] = [path.split('/')[1], path.split('.').at(-1)];
    const expected = { people: 'png', portraits: 'png', songs: 'wav', voices: 'wav' }[folder ?? ''];

    if (!FORMATS.some((format) => format.test(path)) || (expected && expected !== ending)) {
      problems.push({
        path,
        message:
          'Must be a font, a ".png" in assets/maps, assets/people or assets/portraits, a ".wav" in assets/voices, assets/songs or assets/sounds, or a ".mp3" in assets/music.',
      });
    } else if (expected !== undefined) {
      const id =
        path
          .split('/')
          .at(-1)
          ?.replace(/\.\w+$/, '') ?? '';

      for (const [language, ids] of Object.entries(texts)) {
        // An image can have a pose or a face after the ID, such as character_example_candle.
        const isKnown = Object.keys(ids).some(
          (known) => id === known || (expected === 'png' && id.startsWith(`${known}_`)),
        );
        const type = folder === 'songs' ? 'song' : 'character';
        if (!id.startsWith(`${type}_`) || !isKnown) {
          problems.push({
            path,
            message: `The ${type} "${id}" does not exist in content/${language} (RF51).`,
          });
        }
      }
    }
  }

  for (const [path, { width, height }] of Object.entries(people)) {
    if (path.endsWith('_idle.png')) {
      const still = people[path.replace('_idle.png', '.png')];
      if (still === undefined || !isIdleSheet({ width, height }, still)) {
        const message = 'Must have 4 columns and 3 rows of the size of the still drawing (RF96).';
        problems.push({ path, message });
      }
      continue;
    }
    const isKnown = [isWalkSheet, isFloatSheet, isStrip].some((is) => is(width, height));
    if (width !== FRAME_WIDTH && !isKnown) {
      const message = `Has ${width} × ${height} pixels. Must be 160 × 192, a single drawing ${FRAME_WIDTH} wide, or drawings of 32 × 48 in 1 or 4 rows (RF102).`;
      problems.push({ path, message });
    }
  }

  for (const [path, source] of Object.entries(fonts)) {
    const known = new Set(
      Array.from(source.matchAll(/<char id="(\d+)"/g), ([, code]) =>
        String.fromCodePoint(Number(code)),
      ),
    );
    for (const [language, ids] of Object.entries(texts)) {
      for (const [id, text] of Object.entries(ids)) {
        const missing = new Set([...text].filter((c) => !/\s/.test(c) && !known.has(c)));
        if (missing.size > 0) {
          problems.push({
            path,
            message: `Has no "${[...missing].join('')}", used by "${id}" in content/${language} (RF51).`,
          });
        }
      }
    }
  }

  return problems;
}
