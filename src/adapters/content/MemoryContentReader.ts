import type { ContentReader } from '../../core/ports/ContentReader';

/** Test version: reads from the texts it receives. */
export class MemoryContentReader implements ContentReader {
  readonly #texts: ReadonlyMap<string, string>;

  constructor(texts: Record<string, string>) {
    this.#texts = new Map(Object.entries(texts));
  }

  text(id: string): string {
    const text = this.#texts.get(id);

    if (text === undefined) {
      throw new Error(`There is no text with the ID "${id}".`);
    }

    return text;
  }
}
