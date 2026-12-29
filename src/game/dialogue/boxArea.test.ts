import { describe, expect, it } from 'vitest';
import { SCREEN_HEIGHT } from '../screen';
import { boxArea } from './boxArea';

describe('place of the dialogue box', () => {
  it('RF51: stays at the bottom when nobody is there', () => {
    expect(boxArea().y).toBeGreaterThan(SCREEN_HEIGHT / 2);
    expect(boxArea(150)).toEqual(boxArea());
  });

  it('RF51: never covers Rember', () => {
    for (const viewHeight of [288, SCREEN_HEIGHT, 450]) {
      for (let feet = 40; feet <= viewHeight; feet++) {
        const { y, height } = boxArea(feet, { width: 640, height: viewHeight });
        // Rember is 40 pixels high (RN104). Behind a box at the bottom, the feet would disappear.
        expect(feet <= y || feet - 40 >= y + height).toBe(true);
      }
    }
  });

  it('RF90: stays in the middle of a wide window, with the same size', () => {
    const { x, width } = boxArea(0, { width: 860, height: 360 });

    expect(width).toBe(boxArea().width);
    expect(x * 2 + width).toBe(860);
  });
});
