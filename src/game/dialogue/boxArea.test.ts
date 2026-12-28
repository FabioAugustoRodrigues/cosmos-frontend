import { describe, expect, it } from 'vitest';
import { SCREEN_HEIGHT } from '../screen';
import { boxArea } from './boxArea';

describe('place of the dialogue box', () => {
  it('RF51: stays at the bottom when nobody is there', () => {
    expect(boxArea().y).toBeGreaterThan(SCREEN_HEIGHT / 2);
    expect(boxArea(150)).toEqual(boxArea());
  });

  it('RF51: never covers Rember', () => {
    for (let feet = 40; feet <= SCREEN_HEIGHT; feet++) {
      const { y, height } = boxArea(feet);
      // Rember is 40 pixels high (RN104). Behind a box at the bottom, the feet would disappear.
      expect(feet <= y || feet - 40 >= y + height).toBe(true);
    }
  });
});
