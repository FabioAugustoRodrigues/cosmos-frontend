import type { ProgressStore } from '../../core/ports/ProgressStore';
import { type Progress, readProgress } from '../../core/progress';

/** The part of localStorage that is used. */
export type BrowserStorage = Pick<Storage, 'getItem' | 'setItem'>;

const PLACES = ['cosmos_save_1', 'cosmos_save_2'] as const;

interface Saved {
  place: string;
  /** Grows with each save. The clock of the computer can go back. */
  number: number;
  progress: Progress;
}

/**
 * Keeps the progress in the browser (RN61). Each save goes over the older of two places, so the
 * previous one is there if something fails (RNF07).
 */
export class BrowserProgressStore implements ProgressStore {
  readonly #storage: () => BrowserStorage;

  /** Some browsers refuse even to give the storage, so it is asked for only when needed. */
  constructor(storage: () => BrowserStorage) {
    this.#storage = storage;
  }

  async load(): Promise<Progress | null> {
    try {
      return this.#newestFirst()[0]?.progress ?? null;
    } catch {
      return null;
    }
  }

  async save(progress: Progress): Promise<void> {
    const saved = this.#newestFirst();
    const newest = saved[0];
    const place = PLACES.find((p) => p !== newest?.place) ?? PLACES[0];
    const text = JSON.stringify({ number: (newest?.number ?? 0) + 1, progress });

    this.#storage().setItem(place, text);
    if (this.#storage().getItem(place) !== text) throw new Error('The progress was not saved.');
  }

  /** The saves that can be read. */
  #newestFirst(): Saved[] {
    return PLACES.flatMap((place) => read(place, this.#storage().getItem(place))).sort(
      (a, b) => b.number - a.number,
    );
  }
}

function read(place: string, text: string | null): Saved[] {
  try {
    const { number, progress: value } = JSON.parse(text ?? '') as Record<string, unknown>;
    const progress = readProgress(value);
    return typeof number === 'number' && progress !== null ? [{ place, number, progress }] : [];
  } catch {
    return [];
  }
}
