import { describe, expect, it } from 'vitest';
import { distanceTo, flashAt } from './glints';

const IDS = ['character_cook', 'character_sweeper', 'object_rope', 'object_flutes'];
const TIMES = Array.from({ length: 1000 }, (_, i) => i * 50);

describe('flashAt', () => {
  it('RN126: a glint is calm most of the time', () => {
    for (const id of IDS) {
      const strengths = TIMES.map((time) => flashAt(time, id));
      expect(Math.max(...strengths)).toBeGreaterThan(0.9);
      expect(strengths.filter((s) => s > 0).length / TIMES.length).toBeLessThan(0.2);
    }
  });

  it('RN126: the glints never flash all together', () => {
    const together = TIMES.filter((time) => IDS.every((id) => flashAt(time, id) > 0));
    expect(together).toEqual([]);
  });
});

describe('distanceTo', () => {
  it('RN113: measures to the closest side of the area', () => {
    const area = { x: 10, y: 10, width: 20, height: 20 };
    expect(distanceTo(area, { x: 15, y: 15 })).toBe(0);
    expect(distanceTo(area, { x: 33, y: 34 })).toBe(5);
  });
});
