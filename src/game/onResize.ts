import { Scale, Scenes, type Scene } from 'phaser';

/** Runs now and each time the window changes, until the scene ends. */
export function onResize(scene: Scene, place: (width: number, height: number) => void): void {
  const run = () => place(scene.scale.width, scene.scale.height);

  scene.scale.on(Scale.Events.RESIZE, run);
  scene.events.once(Scenes.Events.SHUTDOWN, () => scene.scale.off(Scale.Events.RESIZE, run));
  run();
}
