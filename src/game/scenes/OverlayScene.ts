import { type GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import { FONT } from '../assets';
import { colorNumber, IVORY, SMOKE_BLACK } from '../colors';
import { ObjectiveSign } from '../ObjectiveSign';
import { onResize } from '../onResize';

/** From the bottom of the text to the bottom of the screen, or to the dialogue box. */
const HINT_MARGIN = 8;
const NOTICE_TIME = 6000;

/** Text over the room: the objective (RF140), the tutorials (RF54), a notice and the end. */
export class OverlayScene extends Scene {
  readonly #content: ContentReader;
  #hint!: GameObjects.BitmapText;
  #notice!: GameObjects.BitmapText;
  #end!: GameObjects.BitmapText;
  #sign!: ObjectiveSign;
  readonly #noticed = new Set<string>();

  constructor(content: ContentReader) {
    super('overlay');
    this.#content = content;
  }

  create(): void {
    const text = () =>
      this.add
        .bitmapText(0, 0, FONT)
        .setTint(colorNumber(IVORY))
        .setDropShadow(1, 1, colorNumber(SMOKE_BLACK), 1)
        .setVisible(false);
    this.#hint = text();
    this.#notice = text();
    this.#end = text();
    this.#sign = new ObjectiveSign(this);
    onResize(this, () => {
      this.#place(this.#notice, HINT_MARGIN);
      this.#place(this.#end, (this.scale.height - this.#end.height) / 2);
    });
  }

  /** Shows the tutorial above this height, or none. */
  showHint(id: string | undefined, bottom = this.scale.height): void {
    this.#hint.setVisible(id !== undefined);
    if (id !== undefined) this.#show(this.#hint, id, bottom - HINT_MARGIN - this.#hint.height);
  }

  /** Runs in every frame. Without an objective, the sign hides (RN142). */
  showObjective(id: string | undefined, milliseconds: number): void {
    this.#sign.show(id === undefined ? undefined : this.#content.text(id), milliseconds);
  }

  completeObjective(): void {
    this.#sign.complete();
  }

  /** Shows something about the game itself at the top, for some time and only once. */
  showNotice(id: string): void {
    if (this.#noticed.has(id)) return;
    this.#noticed.add(id);

    this.#show(this.#notice.setVisible(true), id, HINT_MARGIN);
    this.time.delayedCall(NOTICE_TIME, () => this.#notice.setVisible(false));
  }

  showEnd(id: string): void {
    this.#show(this.#end.setVisible(true), id, (this.scale.height - this.#end.height) / 2);
  }

  #show(object: GameObjects.BitmapText, id: string, y: number): void {
    this.#place(object.setText(this.#content.text(id)), y);
  }

  /** In the middle, on whole pixels, so that the letters stay sharp. */
  #place(object: GameObjects.BitmapText, y: number): void {
    object.setPosition(Math.round((this.scale.width - object.width) / 2), Math.round(y));
  }
}
