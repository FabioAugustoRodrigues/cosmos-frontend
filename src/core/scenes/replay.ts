import type { SceneProgress } from '../progress';
import type { Condition, LastingStep, SceneScript, Step } from './script';

/** Where a scene continues, and what the room must look like. */
export interface Replay {
  /** The position of the step that was waiting. */
  from: number;
  effects: LastingStep[];
}

/**
 * Goes through a scene again up to where it was saved, without showing it, to find what changed in
 * the room (RF61). Returns undefined when the scene or the step no longer exists.
 */
export function replay(
  scenes: readonly SceneScript[],
  before: readonly string[],
  { id, until, happened: since }: SceneProgress,
): Replay | undefined {
  const scene = scenes.find((s) => s.id === id);
  const from = scene?.steps.findIndex((step) => waitOf(step) === until) ?? -1;
  if (scene === undefined || from === -1) return undefined;

  const happened = new Set(before);
  const pending = [...since];
  let effects: LastingStep[] = [];

  const apply = (step: Step) => {
    // Another room starts as it is in Tiled.
    if (step.do === 'go') effects = [];
    if (step.do === 'say') effects = effects.filter((e) => !isHint(e) || e.action !== 'continue');
    if (isLasting(step)) effects.push(step);
  };
  const next = () => {
    const entry = pending.shift();
    if (entry === undefined) return;

    // The interactions happened while the scene was waiting.
    const interaction = scenes.find((s) => s.id === entry && isInteraction(s));
    for (const step of interaction?.steps ?? []) if (applies(step, happened)) apply(step);
    happened.add(entry);
  };

  for (const step of scene.steps.slice(0, from)) {
    if (!applies(step, happened)) continue;

    if (step.do === 'remember') {
      happened.add(step.fact);
      if (pending.includes(step.fact)) pending.splice(pending.indexOf(step.fact), 1);
    }
    if (step.do === 'untilHappened') {
      while (pending.length > 0 && !happened.has(step.id)) next();
      // The fact comes before the end of the interaction that remembers it.
      const isEnd = scenes.some((s) => s.id === pending[0] && remembers(s, step.id));
      if (isEnd) next();
    }
    // What the tutorials taught is already learned.
    if (waitOf(step) !== undefined) effects = effects.filter((e) => !isHint(e));
    apply(step);
  }
  while (pending.length > 0) next();
  if (happened.has(until)) effects = effects.filter((e) => !isHint(e));

  return { from, effects };
}

/** Whether something with this condition happens now (RF53). */
export function applies(
  { if: needed = [], unless: avoided = [] }: Condition,
  happened: ReadonlySet<string>,
): boolean {
  return needed.every((id) => happened.has(id)) && !avoided.some((id) => happened.has(id));
}

/** What the player must do in this step. Unique in each scene. */
export function waitOf(step: Step): string | undefined {
  if (step.do === 'until') return step.spot;
  return step.do === 'untilHappened' ? step.id : undefined;
}

/** The text that says what to do in this step. */
export function objectiveOf(step: Step): string | undefined {
  return step.do === 'until' || step.do === 'untilHappened' ? step.objective : undefined;
}

/** Whether it starts with something the player does, and not when Rember enters the room. */
export function isInteraction({ with: target, at }: SceneScript): boolean {
  return target !== undefined || at !== undefined;
}

export function remembers({ steps }: SceneScript, fact: string): boolean {
  return steps.some((step) => step.do === 'remember' && step.fact === fact);
}

function isHint(step: LastingStep): step is LastingStep & { do: 'hint' } {
  return step.do === 'hint';
}

const LASTING: readonly Step['do'][] = [
  'walk',
  'place',
  'follow',
  'light',
  'shine',
  'send',
  'wander',
  'wind',
  'look',
  'pose',
  'show',
  'hide',
  'leave',
  'remove',
  'camera',
  'hint',
];

function isLasting(step: Step): step is LastingStep {
  return LASTING.includes(step.do);
}
