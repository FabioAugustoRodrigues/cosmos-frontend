import { type GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import type { Line } from '../../core/scenes/script';
import { assetKey, FONT } from '../assets';
import { colorNumber, GRAPHITE, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { Conversation, hasSound, type Page } from '../dialogue/Conversation';
import { boxArea } from '../dialogue/boxArea';
import { splitPages } from '../dialogue/pages';
import type { Area } from '../rooms/room';

export interface DialogueSetup {
  lines: readonly Line[];
  /** Where Rember's feet are on the screen, so that the box does not cover them. */
  personY?: number;
  /** Called once, when the player closes the last line. */
  onEnd: () => void;
}

const PORTRAIT_SIZE = 64;
const PADDING = 10;
/** Leaves room for the star at the end of the box. */
const STAR_SPACE = 16;
const MOST_LINES = 3;
const BLINK_TIME = 450;

/** The dialogue box, over the room or any other scene (RF51, RF91, RF93, RF95). */
export class DialogueScene extends Scene {
  readonly #content: ContentReader;

  #setup!: DialogueSetup;
  #box!: Area;
  #conversation!: Conversation;
  #controls!: Controls;
  #page: Page | undefined;
  #text!: GameObjects.BitmapText;
  #name!: GameObjects.BitmapText;
  #nameFrame!: GameObjects.Graphics;
  #portrait!: GameObjects.Image;
  #portraitFrame!: GameObjects.Rectangle;
  #star!: GameObjects.Graphics;

  constructor(content: ContentReader) {
    super('dialogue');
    this.#content = content;
  }

  init(setup: DialogueSetup): void {
    this.#setup = setup;
    this.#box = boxArea(setup.personY);
    this.#page = undefined;
  }

  create(): void {
    this.#showFrame();
    this.#text = this.add.bitmapText(0, 0, FONT).setTint(colorNumber(SMOKE_BLACK));
    this.#nameFrame = this.add.graphics();
    this.#name = this.add.bitmapText(0, 0, FONT).setTint(colorNumber(IVORY));

    const portrait = { x: this.#box.x + PADDING, y: this.#box.y + PADDING };
    this.#portraitFrame = this.add
      .rectangle(portrait.x - 1, portrait.y - 1, PORTRAIT_SIZE + 2, PORTRAIT_SIZE + 2)
      .setOrigin(0)
      .setFillStyle(colorNumber(SILVER_GRAY));
    this.#portrait = this.add.image(portrait.x, portrait.y, '__DEFAULT').setOrigin(0);

    this.#star = this.#drawStar(
      this.#box.x + this.#box.width - 12,
      this.#box.y + this.#box.height - 12,
    );
    this.#controls = new Controls(this);
    this.#conversation = new Conversation(
      this.#setup.lines.flatMap(({ speaker, text }) =>
        splitPages(this.#content.text(text), (part) => this.#measure(part), {
          width: this.#textArea(speaker).width,
          lines: Math.min(MOST_LINES, Math.floor((this.#box.height - PADDING) / this.#lineHeight)),
        }).map((page) => ({ speaker, text: page })),
      ),
    );
  }

  override update(time: number, milliseconds: number): void {
    if (this.#controls.interacts()) this.#conversation.advance();

    const { page } = this.#conversation;
    if (page === undefined) {
      this.scene.stop();
      this.#setup.onEnd();
      return;
    }
    if (page !== this.#page) this.#showPage(page);

    const letters = this.#conversation.update(milliseconds);
    if ([...letters].some(hasSound)) this.#playVoice(page.speaker);

    this.#text.setText(this.#conversation.shown);
    this.#star.setVisible(this.#conversation.complete && time % (BLINK_TIME * 2) < BLINK_TIME);
  }

  #showPage(page: Page): void {
    this.#page = page;

    const portrait = assetKey('portraits', page.speaker);
    const hasPortrait = this.textures.exists(portrait);
    this.#portraitFrame.setVisible(hasPortrait);
    this.#portrait.setVisible(hasPortrait);
    if (hasPortrait) this.#portrait.setTexture(portrait);

    const { x, y } = this.#textArea(page.speaker);
    this.#text.setPosition(x, y);

    // The name stays on the top edge of the box.
    const name = this.#content.text(page.speaker);
    const [width, height] = [this.#measure(name) + 12, this.#lineHeight + 2];
    const top = this.#box.y - height + 1;
    this.#name.setText(name).setPosition(this.#box.x + PADDING + 6, top + 2);
    this.#nameFrame
      .clear()
      .fillStyle(colorNumber(LIGHT_SILVER))
      .fillRect(this.#box.x + PADDING, top, width, height)
      .fillStyle(colorNumber(GRAPHITE))
      .fillRect(this.#box.x + PADDING + 1, top + 1, width - 2, height - 1);
  }

  /** Without a portrait, the text uses the whole box. */
  #textArea(speaker: string) {
    const hasPortrait = this.textures.exists(assetKey('portraits', speaker));
    const left = PADDING + (hasPortrait ? PORTRAIT_SIZE + PADDING : 2);

    return {
      x: this.#box.x + left,
      y: this.#box.y + PADDING - 1,
      width: this.#box.width - left - PADDING - STAR_SPACE,
    };
  }

  /** A thin metal frame around translucent ivory (RF93). */
  #showFrame(): void {
    const { x, y, width, height } = this.#box;

    this.add
      .graphics()
      .fillStyle(colorNumber(IVORY), 0.92)
      .fillRect(x + 1, y + 1, width - 2, height - 2)
      .fillStyle(colorNumber(SILVER_GRAY))
      .fillRect(x + 1, y, width - 2, 1)
      .fillRect(x + 1, y + height - 1, width - 2, 1)
      .fillRect(x, y + 1, 1, height - 2)
      .fillRect(x + width - 1, y + 1, 1, height - 2)
      .fillStyle(colorNumber(LIGHT_SILVER))
      .fillRect(x + 1, y + 1, width - 2, 1)
      .fillRect(x + 1, y + height - 2, width - 2, 1)
      .fillRect(x + 1, y + 1, 1, height - 2)
      .fillRect(x + width - 2, y + 1, 1, height - 2);
  }

  /** The four-pointed star, 9 pixels wide. */
  #drawStar(x: number, y: number): GameObjects.Graphics {
    return this.add
      .graphics()
      .fillStyle(colorNumber(SMOKE_BLACK))
      .fillRect(x, y - 4, 1, 9)
      .fillRect(x - 4, y, 9, 1)
      .fillRect(x - 1, y - 1, 3, 3);
  }

  #playVoice(speaker: string): void {
    const voice = assetKey('voices', speaker);
    // The browser only allows sound after the first key.
    if (!this.sound.locked && this.cache.audio.exists(voice)) this.sound.play(voice);
  }

  get #lineHeight(): number {
    return Number(this.cache.bitmapFont.get(FONT)?.data.lineHeight);
  }

  #measure(text: string): number {
    const chars = this.cache.bitmapFont.get(FONT)?.data.chars;
    return Array.from(text, (letter) =>
      Number(chars?.[letter.codePointAt(0) ?? 0]?.xAdvance ?? 0),
    ).reduce((total, width) => total + width, 0);
  }
}
