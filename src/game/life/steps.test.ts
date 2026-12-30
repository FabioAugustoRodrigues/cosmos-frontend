import { describe, expect, it } from 'vitest';
import { type Step, Steps } from './steps';

/** Walks to the right at the speed of Rember, and returns the frame of each step. */
function walk(steps: Steps, from: number, frames: number): { frame: number; step: Step }[] {
  return Array.from({ length: frames }, (_, i) => ({
    frame: i,
    step: steps.update(16, { x: from + (i + 1) * 1.5, y: 0 }),
  })).flatMap(({ frame, step }) => (step ? [{ frame, step }] : []));
}

describe('steps', () => {
  it('RN139: the first step is heard at once, and the others are calm', () => {
    const heard = walk(new Steps(), 0, 240);

    expect(heard[0]?.frame).toBeLessThan(6);
    expect(heard.length).toBeGreaterThan(8);
    expect(heard.length).toBeLessThan(12);
  });

  it('RN139: a step never repeats the sound of the one before', () => {
    const sounds = walk(new Steps(), 0, 2000).map(({ step }) => step.sound);

    expect(new Set(sounds)).toEqual(new Set([1, 2, 3, 4]));
    expect(sounds.filter((sound, i) => sound === sounds[i - 1])).toEqual([]);
  });

  it('RN139: who stands or is placed somewhere else makes no sound', () => {
    const steps = new Steps();
    walk(steps, 0, 10);

    expect(steps.update(16, { x: 400, y: 0 })).toBeUndefined();
    for (let i = 0; i < 50; i++) expect(steps.update(16, { x: 400, y: 0 })).toBeUndefined();
    expect(walk(steps, 400, 6)).toHaveLength(1);
  });
});
