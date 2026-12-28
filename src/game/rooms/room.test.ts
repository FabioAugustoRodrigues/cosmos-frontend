import { describe, expect, it } from 'vitest';
import { cameraArea, MIN_COLUMNS, MIN_ROWS } from './room';

describe('room size', () => {
  it('RN09: the smallest room is 40 x 23 tiles', () => {
    expect([MIN_COLUMNS, MIN_ROWS]).toEqual([40, 23]);
  });

  it('RN09: the smallest room fills the screen and hides half a tile at the top', () => {
    expect(cameraArea({ columns: 40, rows: 23 })).toEqual({ x: 0, y: 8, width: 640, height: 360 });
  });

  it('RN09: a higher room can be seen from top to bottom', () => {
    expect(cameraArea({ columns: 50, rows: 30 })).toEqual({ x: 0, y: 0, width: 800, height: 480 });
  });
});
