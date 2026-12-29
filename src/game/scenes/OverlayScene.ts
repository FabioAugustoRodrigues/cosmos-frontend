import { type GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import { FONT } from '../assets';
import { colorNumber, IVORY, SMOKE_BLACK } from '../colors';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen';

/** From the bottom of the text to the bottom of the screen, or to the dialogue box. */
const HINT_MARGIN = 8;
const NOTICE_TIME = 6000;

/** Text over everything else: the tutorials (RF54), a notice and the end. */
export class OverlayScene extends Scene {
  readonly #content: ContentReader;
  #hint!: GameObjects.BitmapText;
  #notice!: GameObjects.BitmapText;
  #end!: GameObjects.BitmapText;
  readonly #noticed = new Set<string>();

  constructor(content: ContentReader) {
    super('overlay');
    this.#content = content;
  }

  create(): void {
    const text = () =>
      this.add
        .bitmapText(SCREEN_WIDTH / 2, 0, FONT)
        .setTint(colorNumber(IVORY))
        .setDropShadow(1, 1, colorNumber(SMOKE_BLACK), 1)
        .setVisible(false);
    this.#hint = text();
    this.#notice = text();
    this.#end = text();
  }

  /** Shows the tutorial above this height, or none. */
  showHint(id: string | undefined, bottom = SCREEN_HEIGHT): void {
    this.#hint.setVisible(id !== undefined);
    if (id !== undefined) this.#show(this.#hint, id, bottom - HINT_MARGIN - this.#hint.height);
  }

  /** Shows something about the game itself at the top, for some time and only once. */
  showNotice(id: string): void {
    if (this.#noticed.has(id)) return;
    this.#noticed.add(id);

    this.#show(this.#notice.setVisible(true), id, HINT_MARGIN);
    this.time.delayedCall(NOTICE_TIME, () => this.#notice.setVisible(false));
  }

  showEnd(id: string): void {
    this.#show(this.#end.setVisible(true), id, (SCREEN_HEIGHT - this.#end.height) / 2);
  }

  /** In the middle, on whole pixels, so that the letters stay sharp. */
  #show(object: GameObjects.BitmapText, id: string, y: number): void {
    object.setText(this.#content.text(id));
    object.setPosition(Math.round((SCREEN_WIDTH - object.width) / 2), Math.round(y));
  }
}
