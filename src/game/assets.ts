/**
 * The addresses of the files in assets/. A file is found by its name, so replacing it, or giving a
 * drawing or a sound to another character, does not change the code (RN98).
 */
const files = import.meta.glob<string>('/assets/*/*.{png,xml,wav,mp3}', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});

export type AssetFolder =
  'fonts' | 'maps' | 'music' | 'people' | 'portraits' | 'songs' | 'sounds' | 'voices';

/** Every file of a folder: the name, without the ending, and the address. */
export function assetsIn(folder: AssetFolder, ending: string): [string, string][] {
  const start = `/assets/${folder}/`;

  return Object.entries(files)
    .filter(([path]) => path.startsWith(start) && path.endsWith(ending))
    .map(([path, address]) => [path.slice(start.length, -ending.length), address]);
}

/** The font of every text, in assets/fonts/. */
export const FONT = 'fonts/dialogue';
/** Half the size, for what must not call attention. */
export const SMALL_FONT = 'fonts/objective';

/** The name of an asset inside the game. Different folders can have files with the same name. */
export function assetKey(folder: AssetFolder, name: string): string {
  return `${folder}/${name}`;
}
