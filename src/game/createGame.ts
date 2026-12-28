import { AUTO, Game, Scale } from 'phaser';
import { SMOKE_BLACK } from './colors';
import { EmptyScene } from './scenes/EmptyScene';
import { canvasZoom, SCREEN_HEIGHT, SCREEN_WIDTH } from './screen';

function currentZoom(): number {
  return canvasZoom({
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: window.devicePixelRatio,
  });
}

export function createGame(parent: string): Game {
  const game = new Game({
    type: AUTO,
    parent,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: SMOKE_BLACK,
    pixelArt: true,
    scale: { mode: Scale.NONE, zoom: currentZoom() },
    scene: [EmptyScene],
  });

  window.addEventListener('resize', () => game.scale.setZoom(currentZoom()));

  return game;
}
