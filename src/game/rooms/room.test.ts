import { describe, expect, it } from 'vitest';
import { doorAt, MIN_COLUMNS, MIN_ROWS, type RoomPoint } from './room';

describe('room size', () => {
  it('RN09: the smallest room is 40 x 23 tiles', () => {
    expect([MIN_COLUMNS, MIN_ROWS]).toEqual([40, 23]);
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
