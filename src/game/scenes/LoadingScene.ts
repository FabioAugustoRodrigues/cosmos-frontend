import { Scene } from 'phaser';
import { assetKey, assetsIn } from '../assets';

/** Loads what the whole game uses, and then opens the first room. */
export class LoadingScene extends Scene {
  constructor() {
    super('loading');
  }

  preload(): void {
    const images = new Map(assetsIn('fonts', '.png'));
    for (const [name, address] of assetsIn('fonts', '.xml')) {
      this.load.bitmapFont(assetKey('fonts', name), images.get(name), address);
    }
    for (const [name, address] of assetsIn('portraits', '.png')) {
      this.load.image(assetKey('portraits', name), address);
    }
    for (const [name, address] of assetsIn('voices', '.wav')) {
      this.load.audio(assetKey('voices', name), address);
    }
  }

  create(): void {
    this.scene.start('room');
  }
}
