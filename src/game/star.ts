import type { GameObjects, Scene } from 'phaser';
import { colorNumber } from './colors';

/** The four-pointed star, the marker of the game (RF93). It is 9 pixels wide. */
export function drawStar(scene: Scene, color: string, outline?: string): GameObjects.Graphics {
  const star = scene.add.graphics();

  if (outline !== undefined) {
    star
      .fillStyle(colorNumber(outline))
      .fillRect(-1, -5, 3, 11)
      .fillRect(-5, -1, 11, 3)
      .fillRect(-2, -2, 5, 5);
  }
  return star
    .fillStyle(colorNumber(color))
    .fillRect(0, -4, 1, 9)
    .fillRect(-4, 0, 9, 1)
    .fillRect(-1, -1, 3, 3);
}
