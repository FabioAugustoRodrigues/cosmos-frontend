import { Scene } from 'phaser';
import { assetKey, assetsIn } from '../assets';

/** Loads what the whole game uses, and then opens the menu. */
export class LoadingScene extends Scene {
  constructor() {
    super('loading');
  }

  preload(): void {
    const images = new Map(assetsIn('fonts', '.png'));
    for (const [name, address] of assetsIn('fonts', '.xml')) {
      this.load.bitmapFont(assetKey('fonts', name), images.get(name), address);
    }
    for (const folder of ['maps', 'people', 'portraits'] as const) {
      for (const [name, address] of assetsIn(folder, '.png')) {
        this.load.image(assetKey(folder, name), address);
      }
    }
    for (const [name, address] of assetsIn('music', '.mp3')) {
      this.load.audio(assetKey('music', name), address);
    }
    for (const folder of ['songs', 'sounds', 'voices'] as const) {
      for (const [name, address] of assetsIn(folder, '.wav')) {
        this.load.audio(assetKey(folder, name), address);
      }
    }
  }

  create(): void {
    this.scene.launch('overlay').start('menu');
  }
}
