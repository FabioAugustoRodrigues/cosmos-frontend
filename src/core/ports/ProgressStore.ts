import type { Progress } from '../progress';

/**
 * Port: where the progress is kept. The core does not know which place it is (RN60).
 * The operations are asynchronous because some places, such as the API, take time to answer.
 */
export interface ProgressStore {
  /** The saved progress, or null when there is none that can be used. */
  load(): Promise<Progress | null>;
  /** Fails when the progress could not be saved. The previous one is never lost (RNF07). */
  save(progress: Progress): Promise<void>;
}
