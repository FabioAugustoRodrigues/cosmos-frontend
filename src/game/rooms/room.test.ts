import { describe, expect, it } from 'vitest';
import { cameraArea, doorAt, MIN_COLUMNS, MIN_ROWS, type RoomPoint } from './room';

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

  it('RF90: a room smaller than the window stays in the middle', () => {
    const area = cameraArea({ columns: 50, rows: 30 }, { width: 860, height: 500 });

    expect(area).toEqual({ x: -30, y: -10, width: 860, height: 500 });
  });
});

describe('doors', () => {
  const area = { x: 100, y: 200, width: 32, height: 16 };
  const door: RoomPoint = { type: 'door', room: 'street', entrance: 'house', ...area };
  const table: RoomPoint = { type: 'object', contentId: 'object_test_desk', ...area };

  it('RF01: finds the door where Rember steps', () => {
    expect(doorAt({ x: 110, y: 205 }, [table, door])).toBe(door);
  });

  it('RF01: finds nothing outside a door', () => {
    expect(doorAt({ x: 110, y: 199 }, [door])).toBeUndefined();
    expect(doorAt({ x: 110, y: 205 }, [table])).toBeUndefined();
  });
});
