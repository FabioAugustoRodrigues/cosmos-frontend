/** Changes when an old save can no longer be read as it is. */
export const PROGRESS_VERSION = 1;

/** What is saved: only IDs, never texts (RN64). */
export interface Progress {
  version: typeof PROGRESS_VERSION;
  /** Date and time in the ISO format, to know which of two saves is newer. */
  savedAt: string;
  room: string;
  entrance: string;
  /** Scenes seen, facts remembered, objectives completed and parts of the maps drawn, in order. During a scene, only what came before it. */
  happened: readonly string[];
  /** The scene that was happening, if there was one. */
  scene?: SceneProgress;
}

export interface SceneProgress {
  id: string;
  /** What the scene was waiting for. It continues from there. */
  until: string;
  /** What happened since the scene started, in order. */
  happened: readonly string[];
}

/** Checks something read from outside. Returns null when it is not a progress. */
export function readProgress(value: unknown): Progress | null {
  if (!isObject(value) || value.version !== PROGRESS_VERSION) return null;

  const { savedAt, room, entrance, happened, scene } = value;
  if (!isText(savedAt) || !isText(room) || !isText(entrance) || !isList(happened)) return null;
  const progress = { version: PROGRESS_VERSION, savedAt, room, entrance, happened } as const;
  if (scene === undefined) return progress;

  if (!isObject(scene) || !isText(scene.id) || !isText(scene.until) || !isList(scene.happened)) {
    return null;
  }
  const { id, until, happened: since } = scene;
  return { ...progress, scene: { id, until, happened: since } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isText(value: unknown): value is string {
  return typeof value === 'string';
}

function isList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}
