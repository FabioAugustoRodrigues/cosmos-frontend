import { describe, expect, it } from 'vitest';
import { type Side, SIDES } from '../../core/scenes/script';
import {
  directionOf,
  flameAt,
  frameAt,
  idleFrameAt,
  isFloatSheet,
  isStrip,
  isWalkSheet,
  playingColumn,
  sideOf,
} from './sheet';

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
    // Two people who carry something together.
    expect([isWalkSheet(480, 192), isFloatSheet(480, 192)]).toEqual([true, false]);
  });

  it.each(SIDES)('RF102: turning to the side "%s" draws that side', (side) => {
    expect(sideOf(directionOf(side), 'down')).toBe(side);
  });

  it('RF59: tells who floats from who walks, and a row of drawings from a single one', () => {
    expect([isFloatSheet(1024, 192), isFloatSheet(160, 192), isFloatSheet(32, 192)]).toEqual([
      true,
      false,
      false,
    ]);
    expect([isStrip(192, 48), isStrip(32, 48), isStrip(100, 48)]).toEqual([true, false, false]);
  });

  it('RF59: plays the drawings with the time, and starts again after the last', () => {
    expect([0, 109, 110, 330, 440].map((time) => playingColumn(time, 128))).toEqual([
      0, 0, 1, 3, 0,
    ]);
  });

  it('RF59: the flame goes with the hands, up and down with each step', () => {
    const feet = { x: 100, y: 100 };
    expect(flameAt(feet, 'left', 0)).toEqual({ x: 91, y: 68, width: 4, height: 7 });
    expect(flameAt(feet, 'left', 10).y).toBe(67);
    expect(flameAt(feet, 'right', 0).x).toBeGreaterThan(feet.x);
  });

  it('RF96: finds the drawing of the eyes and of the breath', () => {
    expect(idleFrameAt('left', 0)).toEqual({ column: 0, row: 0 });
    expect(idleFrameAt('closed', 2)).toEqual({ column: 3, row: 2 });
  });
});
