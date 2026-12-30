import { describe, expect, it } from 'vitest';
import {
  alongLine,
  breathAt,
  brush,
  crossing,
  flap,
  gust,
  heartbeat,
  hop,
  isBlinking,
  isInShape,
  lookAt,
  slitsLeft,
  squall,
  sway,
  swing,
  tremble,
  twinkle,
  whirlAt,
  wobble,
  belly,
  peek,
} from './motion';
import { Footprints } from './Footprints';
import { castersOf, shadowOf } from './shadows';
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

  it('RF96: a cloth is still where it is tied, and moves more at the tip', () => {
    const reach = (part: number) => Math.max(...times.map((t) => Math.abs(flap(t, part, 1))));

    expect(reach(0)).toBe(0);
    expect(reach(1)).toBeGreaterThan(reach(0.4));
    expect(reach(1)).toBeLessThan(4);
  });

  it('RF96, RN132: only sometimes someone passes behind a window, without jumps', () => {
    const places = Array.from({ length: 20000 }, (_, i) => crossing(i * 16, 3));
    const seen = places.filter((place) => place !== undefined);

    expect(seen.every((place) => place >= 0 && place <= 1)).toBe(true);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.length / places.length).toBeLessThan(0.4);
    const middle = (place?: number) => place !== undefined && place > 0.1 && place < 0.9;
    const jumps = places.filter((place, i) => {
      const before = places[i - 1];
      return i > 0 && middle(place) && Math.abs((place ?? 0) - (before ?? 9)) > 0.01;
    });
    expect(jumps).toEqual([]);
  });

  it('RF96, RN132: a whirl of dust goes to the right without jumps, and then the dust rests', () => {
    const places = Array.from({ length: 4000 }, (_, i) => whirlAt(i * 16, 2));
    const seen = places.filter((place) => place !== undefined);

    expect(seen.every((place) => place >= 0 && place <= 1)).toBe(true);
    expect(seen.length / places.length).toBeLessThan(0.5);
    const back = places.filter((p, i) => p !== undefined && p < (places[i - 1] ?? 0) && p > 0.01);
    expect(back).toEqual([]);
  });

  it('RF96: a cloth shakes only when someone passes close to it', () => {
    expect([brush(0), brush(34), brush(300)]).toEqual([1, 0, 0]);
  });

  it('RF96: the stars shine more one by one, and rest most of the time', () => {
    const shining = (seed: number) => times.filter((time) => twinkle(time, seed) > 0);

    for (const seed of [0, 1, 2]) {
      expect(shining(seed).length).toBeGreaterThan(0);
      expect(shining(seed).length).toBeLessThan(times.length / 2);
    }
    expect(shining(0)[0]).not.toBe(shining(1)[0]);
  });

  it('RF96: a gust crosses the room from the left to the right, and then there is a rest', () => {
    const strongest = (x: number) => times.find((time) => squall(time, x) > 0.99) ?? 0;

    expect(strongest(100)).toBeGreaterThan(0);
    expect(strongest(900)).toBeGreaterThan(strongest(100));
    expect(times.filter((time) => squall(time, 500) === 0).length).toBeGreaterThan(2000);
  });

  it('RF96: a hanging cloth does not move where it is tied, and always leans to the right', () => {
    expect(times.every((time) => swing(time, 0, 1) === 0)).toBe(true);
    expect(times.every((time) => swing(time, 1, 1) > 0)).toBe(true);
  });

  it('RF96: a cloth between two posts is still at the posts and never turns against the wind', () => {
    expect(times.every((time) => Math.abs(belly(time, 0, 1)) < 0.001)).toBe(true);
    expect(times.every((time) => Math.abs(belly(time, 1, 1)) < 0.001)).toBe(true);
    expect(times.every((time) => belly(time, 0.5, 1) > 0)).toBe(true);
  });

  it('RF96: a creature of the dust hides fast when Rember is close, and comes back slowly', () => {
    expect(peek(1, 40, 0.2)).toBe(0);
    expect(peek(0, 60, 1)).toBe(0);
    expect(peek(1, 60, 1)).toBe(1);
    expect(peek(0, 90, 0.5)).toBeGreaterThan(0);
    expect(peek(0, 90, 0.5)).toBeLessThan(0.5);
    expect(peek(0, 90, 3)).toBe(1);
  });

  it('RF96: who walks on dust leaves marks, and the wind covers them', () => {
    const prints = new Footprints();
    const who = {};
    for (let x = 0; x <= 100; x++) prints.update(16, 1, [{ who, feet: { x, y: 50 } }]);

    expect(prints.all).toHaveLength(10);
    expect(new Set(prints.all.map(({ y }) => y))).toEqual(new Set([48, 52]));
    prints.update(5000, 2, []);
    expect(prints.all).toEqual([]);
  });

  it('RF96: a footprint knows its age, for the dust that the foot throws', () => {
    const prints = new Footprints();
    const who = {};
    prints.update(16, 1, [{ who, feet: { x: 0, y: 0 } }]);
    prints.update(16, 1, [{ who, feet: { x: 10, y: 0 } }]);
    expect(prints.all.map(({ age }) => age)).toEqual([0]);
    prints.update(100, 1, []);
    expect(prints.all.map(({ age }) => age)).toEqual([100]);
  });

  it('RN139: what was touched moves a little and gets still', () => {
    const parts = Array.from({ length: 101 }, (_, i) => i / 100);
    const pot = parts.map((part) => Math.abs(wobble(part)));
    const rope = parts.map((part) => Math.abs(tremble(part, 0.5)));

    for (const moves of [pot, rope]) {
      expect(Math.max(...moves)).toBeGreaterThan(1);
      expect(Math.max(...moves)).toBeLessThan(3);
      expect(moves.at(-1)).toBe(0);
    }
    expect(parts.every((part) => Math.abs(tremble(part, 0)) < 0.001)).toBe(true);
  });

  it('RN139: who starts to speak jumps once, only a little', () => {
    const heights = Array.from({ length: 400 }, (_, i) => hop(i));

    expect(Math.max(...heights)).toBe(3);
    expect([hop(-1), hop(0), hop(400), hop(Number.POSITIVE_INFINITY)]).toEqual([0, 0, 0, 0]);
  });

  it('RF96: the eyes follow Rember', () => {
    const kipi = { x: 348, y: 386 };
    expect(lookAt(kipi, { x: 563, y: 196 })).toBe('right');
    expect(lookAt(kipi, { x: 200, y: 300 })).toBe('left');
    expect(lookAt(kipi, { x: 350, y: 420 })).toBe('front');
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
      wind.blow(1 / 60, () => 1);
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

describe('what makes a shadow', () => {
  const base = (x: number, width: number) => [
    { x, y: 90 },
    { x: x + width, y: 90 },
    { x: x + width, y: 98 },
    { x, y: 98 },
  ];
  const PIECE = { x: 0, y: 50, width: 100, height: 50 };

  it('RF96: is the whole piece when it stands on the floor', () => {
    const whole = [{ x: 50, y: 100, width: 100 }];

    expect(castersOf(PIECE, [base(5, 90)])).toEqual(whole);
    expect(castersOf(PIECE, [])).toEqual(whole);
    expect(castersOf(PIECE, [base(300, 8)])).toEqual(whole);
  });

  it('RF96: is only the posts when the rest is in the air', () => {
    expect(castersOf(PIECE, [base(0, 8), base(90, 8)])).toEqual([
      { x: 4, y: 98, width: 8 },
      { x: 94, y: 98, width: 8 },
    ]);
  });
});
