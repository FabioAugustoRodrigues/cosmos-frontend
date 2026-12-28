export interface PageSize {
  /** In pixels of the game. */
  width: number;
  /** Lines of text in each page. */
  lines: number;
}

/** The width of a piece of text, in pixels of the game. */
export type Measure = (text: string) => number;

/** Separates a text into pages that fit the dialogue box, without cutting words (RN58). */
export function splitPages(text: string, measure: Measure, { width, lines }: PageSize): string[] {
  const rows: string[] = [];
  let row = '';

  for (const word of text.split(/\s+/).filter((word) => word !== '')) {
    const longer = row === '' ? word : `${row} ${word}`;

    if (row !== '' && measure(longer) > width) {
      rows.push(row);
      row = word;
    } else {
      row = longer;
    }
  }
  rows.push(row);

  const pages: string[] = [];
  for (let i = 0; i < rows.length; i += lines) pages.push(rows.slice(i, i + lines).join('\n'));
  return pages;
}
