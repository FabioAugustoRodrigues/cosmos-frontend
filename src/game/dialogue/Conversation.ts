/** A piece of a line that fits the dialogue box. */
export interface Page {
  speaker: string;
  /** Another expression in the portrait. */
  face?: string;
  text: string;
  /** ID of the song, when the line is sung. */
  song?: string;
}

/** Milliseconds between two letters, and the extra time after punctuation. */
export const LETTER_TIME = 32;
export const SUNG_LETTER_TIME = 140;
export const SHORT_PAUSE = 130;
export const LONG_PAUSE = 260;

/** Shows a conversation letter by letter, at the pace of the player (RF51, RN58, RN59). */
export class Conversation {
  readonly #pages: readonly Page[];
  #current = 0;
  #letters = 0;
  #wait = LETTER_TIME;

  constructor(pages: readonly Page[]) {
    this.#pages = pages;
  }

  /** The page on the screen, or undefined when the conversation has ended. */
  get page(): Page | undefined {
    return this.#pages[this.#current];
  }

  /** The part of the page that already appeared. */
  get shown(): string {
    return this.page?.text.slice(0, this.#letters) ?? '';
  }

  /** Whether the whole page appeared and the player can move on. */
  get complete(): boolean {
    return this.page !== undefined && this.#letters >= this.page.text.length;
  }

  /** Lets time pass. Returns the letters that appeared. */
  update(milliseconds: number): string {
    const text = this.page?.text ?? '';
    const from = this.#letters;
    this.#wait -= milliseconds;

    while (this.#wait <= 0 && this.#letters < text.length) {
      this.#letters++;
      this.#wait += this.#letterTime + pauseAfter(text, this.#letters - 1);
    }
    return text.slice(from, this.#letters);
  }

  get #letterTime(): number {
    return this.page?.song === undefined ? LETTER_TIME : SUNG_LETTER_TIME;
  }

  /** The player pressed the key: completes the page, or goes to the next one (RN59). */
  advance(): void {
    if (this.page === undefined) return;

    if (this.complete) {
      this.#current++;
      this.#letters = 0;
      this.#wait = LETTER_TIME;
    } else {
      this.#letters = this.page.text.length;
    }
  }
}

/** Whether a letter makes the sound of the character (RF95). */
export function hasSound(letter: string): boolean {
  return /[\p{L}\p{N}]/u.test(letter);
}

function pauseAfter(text: string, i: number): number {
  // In "...o" or "3,5", the punctuation does not end anything.
  if (!/\s/.test(text[i + 1] ?? '')) return 0;
  if (/[.!?…]/.test(text[i] ?? '')) return LONG_PAUSE;
  return /[,;:]/.test(text[i] ?? '') ? SHORT_PAUSE : 0;
}
