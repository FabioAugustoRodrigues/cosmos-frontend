import type { Progress, ProgressStore } from '../../core/ports/ProgressStore';

/** Test version: keeps a copy in memory, lost when the game closes. */
export class MemoryProgressStore implements ProgressStore {
  #saved: Progress | null = null;

  async load(): Promise<Progress | null> {
    return structuredClone(this.#saved);
  }

  async save(progress: Progress): Promise<void> {
    this.#saved = structuredClone(progress);
  }
}
