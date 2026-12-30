import { AUTO, Game, Scale } from 'phaser';
import type { ContentReader } from '../core/ports/ContentReader';
import type { ProgressStore } from '../core/ports/ProgressStore';
import type { SceneScript } from '../core/scenes/script';
import { Story } from '../core/scenes/Story';
import { SMOKE_BLACK } from './colors';
import type { RoomFiles } from './rooms/room';
import { DialogueScene } from './scenes/DialogueScene';
import { GameMenuScene } from './scenes/GameMenuScene';
import { LoadingScene } from './scenes/LoadingScene';
import { MenuScene } from './scenes/MenuScene';
import { OverlayScene } from './scenes/OverlayScene';
import { type Arrival, RoomScene } from './scenes/RoomScene';
import { type View, viewOf } from './screen';

function currentView(): View {
  return viewOf({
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

  const { width, height, zoom } = currentView();
  const game = new Game({
    type: AUTO,
    parent,
    width,
    height,
    backgroundColor: SMOKE_BLACK,
    pixelArt: true,
    scale: { mode: Scale.NONE, zoom },
    scene: [
      new LoadingScene(),
      new MenuScene({ content, store, story, rooms: roomFiles.rooms, start }),
      new RoomScene(roomFiles, story),
      new DialogueScene(content),
      overlay,
      new GameMenuScene(content, story, roomFiles.rooms),
    ],
  });

  window.addEventListener('resize', () => {
    const view = currentView();
    // The zoom comes last: resizing does not change the canvas when the zoom is 1.
    game.scale.resize(view.width, view.height).setZoom(view.zoom);
  });

  return game;
}
