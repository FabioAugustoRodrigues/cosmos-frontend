import type { GameObjects, Scene } from 'phaser';
import { colorNumber } from './colors';

/** From the middle of the star to the end of each point, in pixels. */
export const STAR_POINT = 4;

/** The four-pointed star, the marker of the game (RF93). It is 9 pixels wide. */
export function drawStar(scene: Scene, color: string, outline?: string): GameObjects.Graphics {
  return paintStar(scene.add.graphics(), STAR_POINT, color, outline);
}

/** Draws the star again with another size, always with whole pixels (RF90). */
export function paintStar(
  star: GameObjects.Graphics,
  point: number,
  color: string,
  outline?: string,
): GameObjects.Graphics {
  // The smallest stars are only a cross, without a body.
  const body = point > 2 ? 1 : 0;
  const long = point * 2 + 1;
  star.clear();

  if (outline !== undefined) {
    star
      .fillStyle(colorNumber(outline))
      .fillRect(-1, -point - 1, 3, long + 2)
      .fillRect(-point - 1, -1, long + 2, 3)
      .fillRect(-body - 1, -body - 1, body * 2 + 3, body * 2 + 3);
  }
  return star
    .fillStyle(colorNumber(color))
    .fillRect(0, -point, 1, long)
    .fillRect(-point, 0, long, 1)
    .fillRect(-body, -body, body * 2 + 1, body * 2 + 1);
}

/** A small star with a soft light around it, for what can be seen from afar (RN126). */
export function paintGlint(star: GameObjects.Graphics, point: number, color: string): void {
  paintStar(star, point, color);
  paintHalo(star, point, color);
}

/** The soft light around a star of this size. */
export function paintHalo(star: GameObjects.Graphics, point: number, color: string): void {
  star.fillStyle(colorNumber(color), 0.16);
  for (let radius = point + 2; radius <= point + 4; radius += 2) {
    for (let y = -radius; y <= radius; y++) {
      const half = Math.round(Math.sqrt(radius * radius - y * y));
      star.fillRect(-half, y, half * 2 + 1, 1);
    }
  }
}

/** The same star, larger, with points that get thin. Drawn pixel by pixel, never enlarged (RF90). */
export function drawLargeStar(scene: Scene, color: string, radius: number): GameObjects.Graphics {
  const star = scene.add.graphics().fillStyle(colorNumber(color));

  for (let y = -radius; y <= radius; y++) {
    const half = Math.round((Math.sqrt(radius) - Math.sqrt(Math.abs(y))) ** 2);
    star.fillRect(-half, y, half * 2 + 1, 1);
  }
  return star;
}
