import { AUTO, Game, Scale } from 'phaser';
import type { ContentReader } from '../core/ports/ContentReader';
import type { ProgressStore } from '../core/ports/ProgressStore';
import type { SceneScript } from '../core/scenes/script';
import { Story } from '../core/scenes/Story';
import { SMOKE_BLACK } from './colors';
import type { RoomFiles } from './rooms/room';
import { DialogueScene } from './scenes/DialogueScene';
import { LoadingScene } from './scenes/LoadingScene';
import { MenuScene } from './scenes/MenuScene';
import { OverlayScene } from './scenes/OverlayScene';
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
  store: ProgressStore;
  roomFiles: RoomFiles;
  /** Where a new game starts. */
  start: Arrival;
  scenes: readonly SceneScript[];
}

export function createGame(
  parent: string,
  { content, store, roomFiles, start, scenes }: GameSetup,
): Game {
  const overlay = new OverlayScene(content);
  const onError = () => overlay.showNotice('ui_save_failed');
  const story = new Story(scenes, { store, onError });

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
      new MenuScene({ content, store, story, rooms: roomFiles.rooms, start }),
      new RoomScene(roomFiles, story),
      new DialogueScene(content),
      overlay,
    ],
  });

  window.addEventListener('resize', () => game.scale.setZoom(currentZoom()));

  return game;
}
