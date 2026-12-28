import { Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import { IVORY } from '../colors';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen';

/** Shows the title. Placeholder until the first room exists (item 2.1). */
export class TitleScene extends Scene {
  readonly #content: ContentReader;

  constructor(content: ContentReader) {
    super('title');
    this.#content = content;
  }

  create(): void {
    this.add
      .text(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, this.#content.text('ui_title'), {
        // Temporary font: the final one enters with the dialogue box (item 2.3).
        fontFamily: 'monospace',
        fontSize: '32px',
        color: IVORY,
      })
      .setOrigin(0.5);
  }
}
