import { describe, expect, it } from 'vitest';
import { Opening } from './Opening';

describe('opening of the dialogue box', () => {
  it('RN139: comes in fast and goes out faster', () => {
    const box = new Opening();
    box.open();
    expect(box.distance).toBeGreaterThan(0);
    box.update(200);
    expect([box.isOpen, box.alpha, box.distance]).toEqual([true, 1, 0]);

    box.close();
    box.update(40);
    expect(box.isClosed).toBe(false);
    box.update(60);
    expect(box.isClosed).toBe(true);
  });

  it('RN139: does not start again when the next line comes at once', () => {
    const box = new Opening();
    box.open();
    box.update(200);
    box.close();
    box.update(16);
    const { alpha } = box;
    box.open();
    expect(box.alpha).toBe(alpha);
    expect(alpha).toBeGreaterThan(0.7);
  });
});
