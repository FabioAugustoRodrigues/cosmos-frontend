import { describe, expect, it } from 'vitest';
import type { Progress } from '../core/progress';
import { canContinue, Menu } from './menu';
import type { Room } from './rooms/room';

describe('main menu', () => {
  it('RF61: without a save, only starts a new game', () => {
    const menu = new Menu(false);

    expect(menu.options).toEqual(['new_game']);
    expect(menu.choose()).toBe('new_game');
  });

  it('RF61: with a save, continuing is the first option', () => {
    const menu = new Menu(true);

    expect(menu.options).toEqual(['continue', 'new_game']);
    expect(menu.choose()).toBe('continue');
  });

  it('RN66: asks before a new game goes over the save, and starts on the safe option', () => {
    const menu = new Menu(true);
    menu.move(1);

    expect(menu.choose()).toBeUndefined();
    expect(menu.confirming).toBe(true);
    expect(menu.selected).toBe('back');

    expect(menu.choose()).toBeUndefined();
    expect(menu.confirming).toBe(false);
    expect(menu.selected).toBe('continue');

    menu.move(1);
    menu.choose();
    menu.move(1);
    expect(menu.choose()).toBe('new_game');
  });

  it('RF61: the choice stops at the ends', () => {
    const menu = new Menu(true);
    menu.move(-1);
    expect(menu.selected).toBe('continue');

    menu.move(1);
    menu.move(1);
    expect(menu.selected).toBe('new_game');
  });

  it('RNF07: does not continue in a room or an entrance that no longer exists', () => {
    const place = { x: 0, y: 0, width: 16, height: 16 };
    const house = { points: [{ type: 'entrance', name: 'desk', ...place }] } as unknown as Room;
    const progress = (room: string, entrance: string): Progress => ({
      version: 1,
      savedAt: '',
      room,
      entrance,
      happened: [],
    });

    expect(canContinue(progress('house', 'desk'), { house })).toBe(true);
    expect(canContinue(progress('house', 'door'), { house })).toBe(false);
    expect(canContinue(progress('ship', 'desk'), { house })).toBe(false);
  });
});
