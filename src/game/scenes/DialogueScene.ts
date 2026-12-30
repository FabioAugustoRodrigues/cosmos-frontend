import { type GameObjects, Scene, type Sound } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import type { Line } from '../../core/scenes/script';
import { assetKey, FONT } from '../assets';
import { colorNumber, GRAPHITE, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { Conversation, hasSound, type Page } from '../dialogue/Conversation';
import { boxArea } from '../dialogue/boxArea';
import { Opening } from '../dialogue/Opening';
import { splitPages } from '../dialogue/pages';
import { onResize } from '../onResize';
import type { Area } from '../rooms/room';
import { drawStar } from '../star';

export interface DialogueSetup {
  lines: readonly Line[];
  /** Where Rember's feet are on the screen, so that the box does not cover them. */
  personY?: number;
  /** Called when someone else starts to speak. */
  onSpeaker?: (speaker: string) => void;
  /** Called once, when the player closes the last line. */
  onEnd: () => void;
}

const PORTRAIT_SIZE = 64;
const PADDING = 10;
/** Leaves room for the star at the end of the box. */
const STAR_SPACE = 16;
const MOST_LINES = 3;
const BLINK_TIME = 450;
/** The letters of a song go up and down, in pixels. */
const SONG_WAVE = 1.5;
const NEXT_VOLUME = 0.16;

/** The dialogue box, over the room or any other scene (RF51, RF91, RF93, RF95). */
export class DialogueScene extends Scene {
  readonly #content: ContentReader;

  #setup!: DialogueSetup;
  #box!: Area;
  #conversation!: Conversation;
  #controls!: Controls;
  #page: Page | undefined;
  #text!: GameObjects.DynamicBitmapText;
  #name!: GameObjects.BitmapText;
  #nameFrame!: GameObjects.Graphics;
  #portrait!: GameObjects.Image;
  #portraitFrame!: GameObjects.Rectangle;
  #star!: GameObjects.Graphics;
  #song: Sound.BaseSound | undefined;
  readonly #opening = new Opening();
  /** Another conversation starts in this frame, so the scene must not stop. */
  #continues = false;

  constructor(content: ContentReader) {
    super('dialogue');
    this.#content = content;
  }

  init(setup: DialogueSetup): void {
    this.#setup = setup;
    this.#box = boxArea(setup.personY, this.scale);
    this.#page = undefined;
    this.#continues = false;
    this.#opening.open();
  }

  /** The next conversation is about to start, maybe before this box went out. */
  keepOpen(): void {
    this.#continues = true;
  }

  create(): void {
    this.#showFrame();
    this.#text = this.add
      .dynamicBitmapText(0, 0, FONT)
      .setTint(colorNumber(SMOKE_BLACK))
      .setDisplayCallback((letter) => {
        if (this.#page?.song !== undefined) {
          const wave = Math.sin(this.time.now / 260 + letter.index * 0.6) * SONG_WAVE;
          letter.y += Math.round(wave);
        }
        return letter;
      });
    this.#nameFrame = this.add.graphics();
    this.#name = this.add.bitmapText(0, 0, FONT).setTint(colorNumber(IVORY));

    const portrait = { x: this.#box.x + PADDING, y: this.#box.y + PADDING };
    this.#portraitFrame = this.add
      .rectangle(portrait.x - 1, portrait.y - 1, PORTRAIT_SIZE + 2, PORTRAIT_SIZE + 2)
      .setOrigin(0)
      .setFillStyle(colorNumber(SILVER_GRAY));
    this.#portrait = this.add.image(portrait.x, portrait.y, '__DEFAULT').setOrigin(0);

    this.#star = drawStar(this, SMOKE_BLACK).setPosition(
      this.#box.x + this.#box.width - 12,
      this.#box.y + this.#box.height - 12,
    );
    // The box moves with the window, and what is in it stays as it is.
    onResize(this, () => this.#placeBox());
    this.#controls = new Controls(this);
    this.#conversation = new Conversation(
      this.#setup.lines.flatMap(({ speaker, text, sung, face }) =>
        splitPages(this.#content.text(text), (part) => this.#measure(part), {
          width: this.#textArea(speaker).width,
          lines: Math.min(MOST_LINES, Math.floor((this.#box.height - PADDING) / this.#lineHeight)),
        }).map((page) => ({
          speaker,
          text: page,
          ...(sung ? { song: text } : {}),
          ...(face === undefined ? {} : { face }),
        })),
      ),
    );
  }

  override update(time: number, milliseconds: number): void {
    this.#opening.update(milliseconds);
    this.#placeBox();
    const interacts = this.#controls.interacts();
    if (this.#opening.isClosing) {
      if (this.#opening.isClosed && !this.#continues) this.scene.stop();
      return;
    }
    if (interacts) this.#advance();

    const { page } = this.#conversation;
    if (page === undefined) {
      // The story goes on at once, while the box goes out.
      this.#song?.stop();
      this.#star.setVisible(false);
      this.#opening.close();
      this.#setup.onEnd();
      return;
    }
    if (page !== this.#page) this.#showPage(page);

    const letters = this.#opening.isOpen ? this.#conversation.update(milliseconds) : '';
    if (page.song === undefined && [...letters].some(hasSound)) this.#playVoice(page.speaker);

    this.#text.setText(this.#conversation.shown);
    this.#star.setVisible(this.#conversation.complete && time % (BLINK_TIME * 2) < BLINK_TIME);
  }

  #advance(): void {
    const { page } = this.#conversation;
    this.#conversation.advance();
    // To complete the text is already an answer. Only a new page makes a sound.
    if (this.#conversation.page !== page && !this.sound.locked) {
      this.sound.play(assetKey('sounds', 'dialogue_next'), { volume: NEXT_VOLUME });
    }
  }

  /** In its place in this window, or on the way to it from the closest edge of the screen. */
  #placeBox(): void {
    const { x, y } = boxArea(this.#setup.personY, this.scale);
    const isBelow = y > this.scale.height / 2;
    const away = this.#opening.distance * (isBelow ? 1 : -1);
    this.cameras.main
      .setScroll(this.#box.x - x, this.#box.y - y - away)
      .setAlpha(this.#opening.alpha);
  }

  #showPage(page: Page): void {
    if (page.speaker !== this.#page?.speaker) this.#setup.onSpeaker?.(page.speaker);
    // A song too long for the box goes on in the next page.
    if (page.song !== this.#page?.song) this.#playSong(page.song);
    this.#page = page;

    const name = page.face === undefined ? page.speaker : `${page.speaker}_${page.face}`;
    const portrait = assetKey('portraits', name);
    const hasPortrait = this.textures.exists(portrait);
    this.#portraitFrame.setVisible(hasPortrait);
    this.#portrait.setVisible(hasPortrait);
    if (hasPortrait) this.#portrait.setTexture(portrait);

    const { x, y } = this.#textArea(page.speaker);
    this.#text.setPosition(x, y);

    // The name stays on the top edge of the box.
    const speaker = this.#content.text(page.speaker);
    const [width, height] = [this.#measure(speaker) + 12, this.#lineHeight + 2];
    const top = this.#box.y - height + 1;
    this.#name.setText(speaker).setPosition(this.#box.x + PADDING + 6, top + 2);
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

  /** Without its sound, a song is silent. */
  #playSong(song: string | undefined): void {
    this.#song?.stop();
    this.#song = undefined;
    if (song === undefined || this.sound.locked) return;

    const key = assetKey('songs', song);
    if (!this.cache.audio.exists(key)) return;
    this.#song = this.sound.add(key);
    this.#song.once('stop', () => this.sound.removeByKey(key));
    this.#song.play();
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
