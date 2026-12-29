import { describe, expect, it } from 'vitest';
import { viewOf } from './screen';

describe('screen size', () => {
  it.each([
    ['Full HD in full screen', 1920, 1080, 1, 3, 640, 360],
    ['Full HD in a normal window', 1920, 950, 1, 3, 640, 317],
    ['a small laptop', 1366, 768, 1, 2, 683, 384],
    ['a small laptop in a normal window', 1366, 650, 1, 2, 683, 325],
    ['a less wide screen', 1440, 900, 1, 2, 720, 450],
    ['a very wide screen', 3440, 1440, 1, 4, 860, 360],
    ['a Full HD laptop set to 125%', 1536, 864, 1.25, 3, 640, 360],
  ])('RF90: fills %s with whole pixels', (_name, width, height, pixelRatio, scale, w, h) => {
    const view = viewOf({ width, height, pixelRatio });

    expect(view).toEqual({ width: w, height: h, scale, zoom: scale / pixelRatio });
  });

  it('RF90: leaves no border in any window', () => {
    for (let width = 640; width <= 4000; width += 37) {
      for (let height = 288; height <= 2200; height += 41) {
        const view = viewOf({ width, height, pixelRatio: 1 });

        expect(Number.isInteger(view.scale)).toBe(true);
        expect(view.width).toBeGreaterThanOrEqual(640);
        expect(view.width * view.scale).toBeGreaterThanOrEqual(width);
        expect(view.height * view.scale).toBeGreaterThanOrEqual(height);
        expect(view.width * view.scale - width).toBeLessThan(view.scale);
      }
    }
  });

  it('RF90: does not shrink the game in a very small window', () => {
    expect(viewOf({ width: 320, height: 200, pixelRatio: 1 })).toEqual({
      width: 640,
      height: 288,
      scale: 1,
      zoom: 1,
    });
  });
});
