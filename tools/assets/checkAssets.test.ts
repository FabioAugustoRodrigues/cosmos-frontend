import { describe, expect, it } from 'vitest';
import { checkAssets } from './checkAssets.ts';

const texts = { 'pt-BR': { character_seiva: 'Seiva', item_example: 'ave' } };

function problemsOf(paths: string[], fonts: Record<string, string> = {}): string[] {
  return checkAssets({ paths, fonts, texts }).map(({ path, message }) => `${path} ${message}`);
}

describe('asset checker', () => {
  it('RF51: accepts the portrait and the sound of a character, and a font', () => {
    expect(
      problemsOf([
        'assets/portraits/character_seiva.png',
        'assets/voices/character_seiva.wav',
        'assets/sounds/power_off.wav',
        'assets/fonts/dialogue.png',
        'assets/fonts/dialogue.xml',
        'assets/fonts/dialogue.OFL.txt',
      ]),
    ).toEqual([]);
  });

  it.each(['assets/portraits/character_sevia.png', 'assets/voices/item_example.wav'])(
    'RF51: refuses %s, which belongs to no character',
    (path) => {
      expect(problemsOf([path])).toEqual([expect.stringContaining('does not exist')]);
    },
  );

  it.each([
    'assets/portraits/character_seiva.jpg',
    'assets/portraits/character_seiva.wav',
    'assets/other.png',
  ])('RF51: refuses %s, which the game would not find', (path) => {
    expect(problemsOf([path])).toEqual([expect.stringContaining('Must be a font')]);
  });

  it('RF51: refuses a font without a letter that a text uses', () => {
    const font = [...'Seiva'].map((c) => `<char id="${c.codePointAt(0)}" />`).join('');

    expect(problemsOf([], { 'assets/fonts/a.xml': font })).toEqual([]);
    expect(problemsOf([], { 'assets/fonts/a.xml': font.slice(0, -18) })).toEqual([
      expect.stringContaining('"a", used by "character_seiva"'),
      expect.stringContaining('"a", used by "item_example"'),
    ]);
  });
});
