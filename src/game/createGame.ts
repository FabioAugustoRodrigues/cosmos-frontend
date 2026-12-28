import { AUTO, Game, Scale } from 'phaser';
import type { ContentReader } from '../core/ports/ContentReader';
import { SMOKE_BLACK } from './colors';
import type { RoomFiles } from './rooms/room';
import { DialogueScene } from './scenes/DialogueScene';
import { LoadingScene } from './scenes/LoadingScene';
import { type Arrival, RoomScene } from './scenes/RoomScene';
import { canvasZoom, SCREEN_HEIGHT, SCREEN_WIDTH } from './screen';

function currentZoom(): number {
  return canvasZoom({
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: window.devicePixelRatio,
  });
}

export interface GameSetup {
  content: ContentReader;
  roomFiles: RoomFiles;
  /** Where the game starts. */
  start: Arrival;
}

export function createGame(parent: string, { content, roomFiles, start }: GameSetup): Game {
  const game = new Game({
    type: AUTO,
    parent,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: SMOKE_BLACK,
    pixelArt: true,
    scale: { mode: Scale.NONE, zoom: currentZoom() },
    scene: [
      new LoadingScene(),
      new RoomScene(content, roomFiles, start),
      new DialogueScene(content),
    ],
  });

  window.addEventListener('resize', () => game.scale.setZoom(currentZoom()));

  return game;
}
