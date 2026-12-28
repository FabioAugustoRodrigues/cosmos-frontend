import type { Problem } from '../content/checkContent.ts';

export interface AssetsToCheck {
  /** Every file, relative to the project, such as assets/voices/character_seiva.wav. */
  paths: readonly string[];
  /** The source of each font, by path. */
  fonts: Readonly<Record<string, string>>;
  /** The texts of each language, by ID. */
  texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

const FORMATS = [
  /^assets\/fonts\/[a-z0-9_]+\.(png|xml|OFL\.txt)$/,
  /^assets\/sounds\/[a-z0-9_]+\.wav$/,
  /^assets\/(portraits|voices)\/([^/]+)\.(png|wav)$/,
];

/** Finds what would silently fail in the game: a portrait nobody uses, a letter nobody sees. */
export function checkAssets({ paths, fonts, texts }: AssetsToCheck): Problem[] {
  const problems: Problem[] = [];

  for (const path of paths) {
    const [folder, ending] = [path.split('/')[1], path.split('.').at(-1)];
    const expected = { portraits: 'png', voices: 'wav' }[folder ?? ''];

    if (!FORMATS.some((format) => format.test(path)) || (expected && expected !== ending)) {
      problems.push({
        path,
        message:
          'Must be a font, a ".png" in assets/portraits or a ".wav" in assets/voices or assets/sounds.',
      });
    } else if (expected !== undefined) {
      const id =
        path
          .split('/')
          .at(-1)
          ?.replace(/\.\w+$/, '') ?? '';

      for (const [language, ids] of Object.entries(texts)) {
        if (!id.startsWith('character_') || !Object.hasOwn(ids, id)) {
          problems.push({
            path,
            message: `The character "${id}" does not exist in content/${language} (RF51).`,
          });
        }
      }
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
