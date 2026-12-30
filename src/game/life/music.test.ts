import { describe, expect, it } from 'vitest';
import { musicAt, towards } from './music';

const SQUARE = { x: 400, y: 0, width: 200, height: 300 };

describe('music of a place', () => {
  it('RN137: is whole inside its area and gets weaker with the distance, on every side', () => {
    expect(musicAt({ x: 500, y: 100 }, SQUARE, false)).toBe(1);
    expect(musicAt({ x: 250, y: 100 }, SQUARE, false)).toBeCloseTo(0.5);
    expect(musicAt({ x: 750, y: 100 }, SQUARE, false)).toBeCloseTo(0.5);
    expect(musicAt({ x: 500, y: 450 }, SQUARE, false)).toBeCloseTo(0.5);
    expect(musicAt({ x: 0, y: 100 }, SQUARE, false)).toBe(0);
  });

  it('RN137: is weaker while someone speaks', () => {
    const [alone, talking] = [false, true].map((is) => musicAt({ x: 500, y: 1 }, SQUARE, is));

    expect(talking).toBeGreaterThan(0);
    expect(talking).toBeLessThan((alone ?? 0) / 2);
  });

  it('RN137: changes little by little, and stops where it should', () => {
    expect(towards(0, 1, 0.1)).toBeCloseTo(0.04);
    expect(towards(1, 0, 0.1)).toBeCloseTo(0.96);
    expect(towards(0.99, 1, 1)).toBe(1);
    expect(towards(0.4, 0.4, 1)).toBe(0.4);
  });
});
