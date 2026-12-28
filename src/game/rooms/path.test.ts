import { describe, expect, it } from 'vitest';
import { findPath, followPath } from './path';
import type { Position, Solid } from './room';
import { touchesSolid } from './walking';

const ROOM = { x: 0, y: 0, width: 200, height: 200 };
const box = (x: number, y: number, width: number, height: number): Solid => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** Walks the whole path in small steps and tells if anything solid was touched. */
function touches(start: Position, points: Position[], solids: Solid[]): boolean {
  let state = { position: start, points };
  while (state.points.length > 0) {
    state = followPath(state.position, state.points, 1.5);
    if (touchesSolid(state.position, solids)) return true;
  }
  return false;
}

describe('path of someone in a scene', () => {
  it('RF50: goes straight when nothing is in the way', () => {
    expect(findPath({ x: 20, y: 20 }, { x: 150, y: 97 }, [], ROOM)).toEqual({
      points: [{ x: 150, y: 97 }],
      reached: true,
    });
  });

  it('RF50: goes around furniture without touching it', () => {
    const solids = [box(80, 0, 20, 150), box(130, 60, 20, 140)];
    const [start, goal] = [
      { x: 20, y: 20 },
      { x: 180, y: 180 },
    ];
    const { points, reached } = findPath(start, goal, solids, ROOM);

    expect(reached).toBe(true);
    expect(points.at(-1)).toEqual(goal);
    expect(points.length).toBeGreaterThan(2);
    expect(touches(start, points, solids)).toBe(false);
  });

  it('RF50: stops close by when the way is closed, so that the scene goes on', () => {
    const { points, reached } = findPath(
      { x: 20, y: 100 },
      { x: 180, y: 100 },
      [box(90, 0, 20, 200)],
      ROOM,
    );

    expect(reached).toBe(false);
    expect(points.at(-1)?.x).toBeGreaterThan(70);
    expect(points.at(-1)?.x).toBeLessThan(90);
  });

  it('RF50: follows the corners at a constant speed', () => {
    const corners = [
      { x: 10, y: 0 },
      { x: 10, y: 20 },
    ];

    expect(followPath({ x: 0, y: 0 }, corners, 15)).toEqual({
      position: { x: 10, y: 5 },
      points: [{ x: 10, y: 20 }],
      direction: { x: 0, y: 1 },
    });
    expect(followPath({ x: 0, y: 0 }, corners, 99).points).toEqual([]);
  });
});
