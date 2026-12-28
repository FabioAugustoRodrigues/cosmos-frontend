import { describe, expect, it } from 'vitest';
import { splitPages } from './pages';

/** Every letter is 1 pixel wide. */
const measure = (text: string) => text.length;

describe('pages of the dialogue box', () => {
  it('RN58: breaks the lines between words', () => {
    expect(splitPages('uma vela na cozinha', measure, { width: 11, lines: 3 })).toEqual([
      'uma vela na\ncozinha',
    ]);
  });

  it('RN58: continues a long text in another page, with nothing lost', () => {
    const text = 'um dois três quatro cinco seis sete oito nove dez';
    const pages = splitPages(text, measure, { width: 12, lines: 2 });

    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join(' ').replaceAll('\n', ' ')).toBe(text);
    for (const row of pages.join('\n').split('\n')) expect(row.length).toBeLessThanOrEqual(12);
    for (const page of pages) expect(page.split('\n').length).toBeLessThanOrEqual(2);
  });

  it('RN58: keeps whole a word wider than the box', () => {
    expect(splitPages('a extraordinariamente b', measure, { width: 5, lines: 1 })).toEqual([
      'a',
      'extraordinariamente',
      'b',
    ]);
  });
});
