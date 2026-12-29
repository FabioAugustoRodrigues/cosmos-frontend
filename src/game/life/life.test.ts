import { describe, expect, it } from 'vitest';
import {
  alongLine,
  breathAt,
  gust,
  heartbeat,
  isBlinking,
  isInShape,
  lookAt,
  slitsLeft,
  sway,
} from './motion';
import { shadowOf } from './shadows';
import { Wind } from './wind';

const times = Array.from({ length: 4000 }, (_, i) => i * 16);
const square = (x: number, y: number, size: number) => [
  { x, y },
  { x: x + size, y },
  { x: x + size, y: y + size },
  { x, y: y + size },
];

describe('life of a room', () => {
  it('RF96: the light beats twice and rests', () => {
    const beat = times.slice(0, 138).map(heartbeat);
    const peaks = beat.filter((v, i) => v > (beat[i - 1] ?? v) && v > (beat[i + 1] ?? v));

    expect(peaks).toHaveLength(2);
    expect(heartbeat(1500)).toBeLessThan(0.01);
  });

  it('RN130: when the light goes out, the slits die one by one until none is left', () => {
    const left = times.map((time) => slitsLeft(time, 18));

    expect(left[0]).toBe(18);
    expect(new Set(left).size).toBe(19);
    expect(left.every((n, i) => n <= (left[i - 1] ?? 18))).toBe(true);
    expect(slitsLeft(3000, 18)).toBe(0);
    expect(slitsLeft(Number.POSITIVE_INFINITY, 18)).toBe(0);
  });

  it('RF96: the flame and the wind stay inside their limits', () => {
    expect(times.every((time) => Math.abs(sway(time)) <= 1)).toBe(true);
    expect(times.every((time) => gust(time) >= 0.4 && gust(time) <= 1)).toBe(true);
  });

  it('RF96: someone still breathes, and blinks for a short time', () => {
    expect(new Set(times.map(breathAt))).toEqual(new Set([0, 1, 2]));
    const closed = times.filter(isBlinking).length / times.length;
    expect(closed).toBeGreaterThan(0.01);
    expect(closed).toBeLessThan(0.1);
  });

  it('RF96: the eyes follow Rember', () => {
    const seiva = { x: 348, y: 386 };
    expect(lookAt(seiva, { x: 563, y: 196 })).toBe('right');
    expect(lookAt(seiva, { x: 200, y: 300 })).toBe('left');
    expect(lookAt(seiva, { x: 350, y: 420 })).toBe('front');
  });

  it('RF96: a light goes along the line, around its corners', () => {
    const line = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    expect(alongLine(line, 0.25)).toEqual({ x: 5, y: 0 });
    expect(alongLine(line, 0.75)).toEqual({ x: 10, y: 5 });
    expect(alongLine(line, 1)).toEqual({ x: 10, y: 10 });
  });
});

describe('wind', () => {
  it('RF96: the dust runs to the right and never enters the house', () => {
    // A square with a house in the middle: the line goes to the house, around it and back.
    const start = { x: 0, y: 50 };
    const [a, b, c, d] = square(0, 0, 200);
    const house = [
      { x: 60, y: 100 },
      { x: 140, y: 60 },
      { x: 140, y: 140 },
      { x: 60, y: 100 },
    ];
    const shape = [start, a, b, c, d, start].flatMap((p) => p ?? []).concat(house);
    const wind = new Wind(shape);

    for (let i = 0; i < 600; i++) {
      wind.blow(1 / 60, 1);
      for (const { trail } of wind.grains) {
        expect(trail.every((place) => isInShape(place, shape))).toBe(true);
        expect((trail[0]?.x ?? 0) >= (trail.at(-1)?.x ?? 0)).toBe(true);
      }
    }
    expect(wind.grains.some(({ trail }) => trail.length > 0)).toBe(true);
  });
});

describe('shadows', () => {
  const light = { x: 0, y: 0 };
  const jar = { x: 50, y: 0, width: 20 };

  it('RF96: a shadow goes away from the flame and moves with it', () => {
    const [still, moved] = [shadowOf(jar, light, 0, []), shadowOf(jar, light, 1, [])];

    expect(Math.max(...(still?.corners.map(({ x }) => x) ?? []))).toBeGreaterThan(70);
    expect(moved?.corners).not.toEqual(still?.corners);
  });

  it('RF96: a shadow ends at the wall, and far from the flame there is none', () => {
    const end = (walls: ReturnType<typeof square>[]) =>
      Math.max(...(shadowOf(jar, light, 0, walls)?.corners.map(({ x }) => x) ?? []));

    expect(end([square(70, -50, 100)])).toBeLessThan(70);
    expect(shadowOf({ ...jar, x: 400 }, light, 0, [])).toBeUndefined();
  });
});
