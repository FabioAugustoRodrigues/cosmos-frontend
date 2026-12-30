import { describe, expect, it } from 'vitest';
import { checkAssets, type ImageSize } from './checkAssets.ts';

const texts = { 'pt-BR': { character_kipi: 'Kipa', item_example: 'ave', song_a: 'ave' } };

function problemsOf(
  paths: string[],
  fonts: Record<string, string> = {},
  people: Record<string, ImageSize> = {},
): string[] {
  return checkAssets({ paths, people, fonts, texts }).map(
    ({ path, message }) => `${path} ${message}`,
  );
}

describe('asset checker', () => {
  it('RF51: accepts the portrait and the sound of a character, and a font', () => {
    expect(
      problemsOf([
        'assets/people/character_kipi.png',
        'assets/people/character_kipi_candle.png',
        'assets/portraits/character_kipi.png',
        'assets/portraits/character_kipi_shy.png',
        'assets/voices/character_kipi.wav',
        'assets/songs/song_a.wav',
        'assets/sounds/power_off.wav',
        'assets/music/village_string.mp3',
        'assets/fonts/dialogue.png',
        'assets/fonts/dialogue.xml',
        'assets/fonts/dialogue.OFL.txt',
      ]),
    ).toEqual([]);
  });

  it.each([
    'assets/people/character_kiip_candle.png',
    'assets/voices/character_kipi_shy.wav',
    'assets/portraits/character_kiip.png',
    'assets/voices/item_example.wav',
    'assets/songs/song_b.wav',
  ])('RF51: refuses %s, which belongs to no character', (path) => {
    expect(problemsOf([path])).toEqual([expect.stringContaining('does not exist')]);
  });

  it.each([
    'assets/portraits/character_kipi.jpg',
    'assets/portraits/character_kipi.wav',
    'assets/other.png',
    'assets/music/village_string.wav',
  ])('RF51: refuses %s, which the game would not find', (path) => {
    expect(problemsOf([path])).toEqual([expect.stringContaining('Must be a font')]);
  });

  it('RF102: refuses a person drawn in a size that the game would cut wrong', () => {
    const sized = (width: number, height: number) =>
      problemsOf([], {}, { 'assets/people/character_kipi.png': { width, height } });

    expect(sized(160, 192)).toEqual([]);
    expect(sized(32, 67)).toEqual([]);
    expect(sized(1024, 192)).toEqual([]);
    expect(sized(192, 48)).toEqual([]);
    expect(sized(100, 48)).toEqual([expect.stringContaining('Has 100 × 48 pixels')]);
    expect(sized(160, 200)).toEqual([expect.stringContaining('Has 160 × 200 pixels')]);
  });

  it('RF96: refuses the drawings of someone still that do not fit the still one', () => {
    const sized = (width: number, height: number) =>
      problemsOf(
        [],
        {},
        {
          'assets/people/character_kipi.png': { width: 32, height: 69 },
          'assets/people/character_kipi_idle.png': { width, height },
        },
      );

    expect(sized(128, 207)).toEqual([]);
    expect(sized(128, 200)).toEqual([expect.stringContaining('Must have 4 columns')]);
  });

  it('RF51: refuses a font without a letter that a text uses', () => {
    const font = [...'Kipvea'].map((c) => `<char id="${c.codePointAt(0)}" />`).join('');

    expect(problemsOf([], { 'assets/fonts/a.xml': font })).toEqual([]);
    expect(problemsOf([], { 'assets/fonts/a.xml': font.slice(0, -18) })).toEqual([
      expect.stringContaining('"a", used by "character_kipi"'),
      expect.stringContaining('"a", used by "item_example"'),
      expect.stringContaining('"a", used by "song_a"'),
    ]);
  });
});
