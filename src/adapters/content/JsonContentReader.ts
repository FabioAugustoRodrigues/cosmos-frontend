import type { ContentReader } from '../../core/ports/ContentReader';

/** Reads the texts converted from the YAML files. Tests give it their own texts. */
export class JsonContentReader implements ContentReader {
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
