import { describe, expect, it } from 'vitest';
import type { Position } from './room';
import { Trail, TRAIL_GAP } from './trail';

/** Someone who follows a leader through these places, one pixel in each frame. */
function follow(start: Position, places: readonly Position[], speed = 2) {
  const trail = new Trail();
  const walked: Position[] = [start];
  for (const leader of places) {
    walked.push(trail.follow(walked.at(-1) ?? start, leader, speed).position);
  }
  return walked;
}

const line = (length: number, at: (i: number) => Position) =>
  Array.from({ length }, (_, i) => at(i));

describe('trail', () => {
  it('RF59: stays a little behind who it follows', () => {
    const walked = follow(
      { x: 0, y: 0 },
      line(200, (i) => ({ x: i, y: 0 })),
    );
    expect(walked.at(-1)?.x).toBeCloseTo(199 - TRAIL_GAP);
  });

  it('RF59: goes around the same corner, and not straight through it', () => {
    const corner = [...line(100, (i) => ({ x: i, y: 0 })), ...line(100, (i) => ({ x: 100, y: i }))];
    for (const { x, y } of follow({ x: 0, y: 0 }, corner)) {
      expect(Math.min(Math.abs(y), Math.abs(x - 100))).toBeLessThan(1.5);
    }
  });

  it('RF59: does not move when it is already close', () => {
    const still = line(20, () => ({ x: 20, y: 0 }));
    expect(follow({ x: 0, y: 0 }, still).at(-1)).toEqual({ x: 0, y: 0 });
  });

  it('RF59: after making room, does not walk back through the old places', () => {
    const trail = new Trail();
    trail.follow({ x: 0, y: 0 }, { x: 0, y: 100 }, 0);
    trail.restart();

    const { direction } = trail.follow({ x: 0, y: 0 }, { x: 60, y: 0 }, 2);
    expect(direction).toEqual({ x: 1, y: 0 });
  });

  it('RF59: never goes faster than its speed', () => {
    const [from, to] = follow({ x: 0, y: 0 }, [{ x: 300, y: 0 }], 2);
    expect((to?.x ?? 0) - (from?.x ?? 0)).toBe(2);
  });
});
