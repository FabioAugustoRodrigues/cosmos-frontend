import { AUTO, Game, Scale } from 'phaser';
import type { ContentReader } from '../core/ports/ContentReader';
import { SMOKE_BLACK } from './colors';
import type { RoomFiles } from './rooms/room';
import { RoomScene } from './scenes/RoomScene';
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
  /** The ID of the room where the game starts. */
  firstRoom: string;
}

export function createGame(parent: string, { content, roomFiles, firstRoom }: GameSetup): Game {
  const game = new Game({
    type: AUTO,
    parent,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: SMOKE_BLACK,
    pixelArt: true,
    scale: { mode: Scale.NONE, zoom: currentZoom() },
    scene: [new RoomScene(content, roomFiles, firstRoom)],
  });

  window.addEventListener('resize', () => game.scale.setZoom(currentZoom()));

  return game;
}
