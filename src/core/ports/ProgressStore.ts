/** What is saved. The fields are defined when saving is built (item 2.8). */
export type Progress = Readonly<Record<string, unknown>>;

/**
 * Port: where the progress is kept. The core does not know which place it is (RN60).
 * The operations are asynchronous because some places, such as the API, take time to answer.
 */
export interface ProgressStore {
  /** The saved progress, or null when there is none. */
  load(): Promise<Progress | null>;
  save(progress: Progress): Promise<void>;
}
