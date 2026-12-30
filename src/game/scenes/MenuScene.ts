import { Cameras, type GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import type { ProgressStore } from '../../core/ports/ProgressStore';
import type { Progress } from '../../core/progress';
import type { Story } from '../../core/scenes/Story';
import { assetKey, FONT } from '../assets';
import { colorNumber, IVORY, LIGHT_SILVER } from '../colors';
import { Controls } from '../Controls';
import { addFilters } from '../filters';
import { canContinue, Menu } from '../menu';
import type { Room } from '../rooms/room';
import { onResize } from '../onResize';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../screen';
import { drawLargeStar, drawStar } from '../star';
import type { Arrival } from './RoomScene';

const FADE_TIME = 400;

const STAR_Y = 118;
const STAR_RADIUS = 36;
const WARNING_Y = 190;
const OPTIONS_Y = 222;
const OPTION_HEIGHT = 24;
/** From the marker to the text. */
const MARKER_SPACE = 14;
const FILTERS_DEPTH = 10;
const VOLUME = 0.22;

export interface MenuSetup {
  content: ContentReader;
  store: ProgressStore;
  story: Story;
  rooms: Readonly<Record<string, Room>>;
  /** Where a new game starts. */
  start: Arrival;
}

/** Continues the saved game or starts a new one (RF61). It never shows the title of the game. */
export class MenuScene extends Scene {
  readonly #setup: MenuSetup;
  #controls!: Controls;
  #progress: Progress | null = null;
  /** Only after the progress is read. */
  #menu: Menu | undefined;
  #marker!: GameObjects.Graphics;
  #warning!: GameObjects.BitmapText;
  #options: GameObjects.BitmapText[] = [];

  constructor(setup: MenuSetup) {
    super('menu');
    this.#setup = setup;
  }

  create(): void {
    this.#controls = new Controls(this);
    drawLargeStar(this, IVORY, STAR_RADIUS).setPosition(SCREEN_WIDTH / 2, STAR_Y);
    this.#marker = drawStar(this, IVORY).setVisible(false);
    this.#warning = this.#addText().setTint(colorNumber(IVORY));
    this.#options = [this.#addText(), this.#addText()];
    addFilters(this, FILTERS_DEPTH);
    this.cameras.main.fadeIn(FADE_TIME);
    // Everything is placed for the base resolution, in the middle of the window.
    onResize(this, (width, height) =>
      this.cameras.main.setScroll(
        Math.round((SCREEN_WIDTH - width) / 2),
        Math.round((SCREEN_HEIGHT - height) / 2),
      ),
    );

    void this.#open();
  }

  override update(): void {
    // Always asked, so that a key pressed before the menu appears does nothing.
    const chooses = this.#controls.interacts();
    const step = this.#controls.steps();
    if (this.#menu === undefined || (step === 0 && !chooses)) return;

    const before = this.#menu.selected;
    this.#menu.move(step);
    // The browser only allows sound after the first key.
    const answers = chooses || this.#menu.selected !== before;
    if (answers && !this.sound.locked) {
      this.sound.play(assetKey('sounds', chooses ? 'touch' : 'menu_tab'), { volume: VOLUME });
    }
    const choice = chooses ? this.#menu.choose() : undefined;
    this.#show(this.#menu);
    if (choice !== undefined) this.#start(choice === 'continue' ? this.#progress : null);
  }

  async #open(): Promise<void> {
    const { store, rooms } = this.#setup;
    const progress = await store.load();
    this.#progress = progress !== null && canContinue(progress, rooms) ? progress : null;

    this.#menu = new Menu(this.#progress !== null);
    this.#show(this.#menu);
  }

  #start(progress: Progress | null): void {
    this.#menu = undefined;
    this.#setup.story.load(progress);
    const { room, entrance } = progress ?? this.#setup.start;

    this.cameras.main
      .fadeOut(FADE_TIME)
      .once(Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        this.scene.start('room', { room, entrance }),
      );
  }

  #show({ confirming, options, selected }: Menu): void {
    this.#warning.setVisible(confirming);
    if (confirming) this.#write(this.#warning, 'ui_menu_new_game_warning', WARNING_Y);

    this.#options.forEach((text, i) => {
      const option = options[i];
      text.setVisible(option !== undefined);
      if (option === undefined) return;

      this.#write(text, `ui_menu_${option}`, OPTIONS_Y + i * OPTION_HEIGHT);
      text.setTint(colorNumber(option === selected ? IVORY : LIGHT_SILVER));
      if (option === selected) {
        const y = Math.round(text.y + text.height / 2);
        this.#marker.setPosition(text.x - MARKER_SPACE, y).setVisible(true);
      }
    });
  }

  #addText(): GameObjects.BitmapText {
    return this.add.bitmapText(0, 0, FONT).setVisible(false);
  }

  /** In the middle, on whole pixels, so that the letters stay sharp. */
  #write(object: GameObjects.BitmapText, id: string, y: number): void {
    object.setText(this.#setup.content.text(id));
    object.setPosition(Math.round((SCREEN_WIDTH - object.width) / 2), y);
  }
}
