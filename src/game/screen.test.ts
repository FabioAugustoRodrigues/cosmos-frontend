import { describe, expect, it } from 'vitest';
import { canvasZoom, wholeScale } from './screen';

describe('screen scale', () => {
  it('RF90: fills a Full HD screen at 3 times', () => {
    expect(wholeScale({ width: 1920, height: 1080, pixelRatio: 1 })).toBe(3);
  });

  it('RF90: uses only whole numbers, rounding down', () => {
    expect(wholeScale({ width: 1920, height: 950, pixelRatio: 1 })).toBe(2);
    expect(wholeScale({ width: 1919, height: 1080, pixelRatio: 1 })).toBe(2);
  });

  it('RF90: follows the smaller side of the window', () => {
    expect(wholeScale({ width: 3000, height: 720, pixelRatio: 1 })).toBe(2);
    expect(wholeScale({ width: 1280, height: 3000, pixelRatio: 1 })).toBe(2);
  });

  it('RF90: never goes below the base resolution', () => {
    expect(wholeScale({ width: 320, height: 200, pixelRatio: 1 })).toBe(1);
  });

  it('RF90: keeps whole physical pixels when the system enlarges the screen', () => {
    // A Full HD laptop set to 125% reports a window of 1536 x 864.
    const laptop = { width: 1536, height: 864, pixelRatio: 1.25 };

    expect(wholeScale(laptop)).toBe(3);
    expect(canvasZoom(laptop)).toBeCloseTo(2.4);
  });
});
