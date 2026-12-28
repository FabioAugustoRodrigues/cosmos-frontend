import { describe, expect, it } from 'vitest';
import { REACH, targetInReach } from './reach';

const RIGHT = { x: 1, y: 0 };
const target = (id: string, x: number, y = 90) => ({ id, area: { x, y, width: 20, height: 20 } });
const from = { x: 100, y: 100 };

describe('reach of an interaction', () => {
  it('RN113: finds what is close and in front', () => {
    expect(targetInReach(from, RIGHT, [target('a', 110)])?.id).toBe('a');
    expect(targetInReach(from, RIGHT, [target('a', 100 + REACH)])?.id).toBe('a');
  });

  it('RN113: ignores what is far', () => {
    expect(targetInReach(from, RIGHT, [target('a', 101 + REACH)])).toBeUndefined();
  });

  it.each([
    ['behind', { x: -1, y: 0 }],
    ['beside', { x: 0, y: 1 }],
  ])('RN113: ignores what is %s', (_name, facing) => {
    expect(targetInReach(from, facing, [target('a', 110)])).toBeUndefined();
  });

  it('RN113: accepts looking diagonally', () => {
    expect(targetInReach(from, { x: 1, y: -1 }, [target('a', 110)])?.id).toBe('a');
  });

  it('RN113: chooses the closest one', () => {
    const targets = [target('far', 115), target('close', 108), target('other', 112)];

    expect(targetInReach(from, RIGHT, targets)?.id).toBe('close');
  });
});
