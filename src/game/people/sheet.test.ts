import { describe, expect, it } from 'vitest';
import { type Side, SIDES } from '../../core/scenes/script';
import { directionOf, frameAt, idleFrameAt, isWalkSheet, sideOf } from './sheet';

describe('drawings of people', () => {
  it.each<[number, number, Side, Side]>([
    [0, 1, 'left', 'down'],
    [0, -1, 'left', 'up'],
    [-1, 0, 'down', 'left'],
    [1, 0, 'down', 'right'],
    [0.3, 1, 'left', 'down'],
    [-1, 0.3, 'down', 'left'],
  ])('RF102: walking to (%s, %s) uses the closest side', (x, y, current, side) => {
    expect(sideOf({ x, y }, current)).toBe(side);
  });

  it('RF102: on a diagonal, keeps the side when it is one of the two', () => {
    expect(sideOf({ x: 1, y: 1 }, 'down')).toBe('down');
    expect(sideOf({ x: 1, y: 1 }, 'right')).toBe('right');
    expect(sideOf({ x: 1, y: 1 }, 'up')).toBe('right');
    expect(sideOf({ x: 0, y: 0 }, 'up')).toBe('up');
  });

  it('RF102: shows the standing drawing, and then the four of the walk again and again', () => {
    const columns = [0, 1, 10, 19, 28, 37].map((walked) => frameAt('down', walked).x / 32);
    expect(columns).toEqual([0, 1, 2, 3, 4, 1]);
    expect(frameAt('right', 0)).toEqual({ x: 0, y: 144 });
  });

  it('RF102: tells who walks from who has a single drawing', () => {
    expect(isWalkSheet(160, 192)).toBe(true);
    expect(isWalkSheet(32, 69)).toBe(false);
  });

  it.each(SIDES)('RF102: turning to the side "%s" draws that side', (side) => {
    expect(sideOf(directionOf(side), 'down')).toBe(side);
  });

  it('RF96: finds the drawing of the eyes and of the breath', () => {
    expect(idleFrameAt('left', 0)).toEqual({ column: 0, row: 0 });
    expect(idleFrameAt('closed', 2)).toEqual({ column: 3, row: 2 });
  });
});
