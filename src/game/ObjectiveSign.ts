import type { GameObjects, Scene } from 'phaser';
import { FONT } from './assets';
import { colorNumber, GRAPHITE, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from './colors';
import { drawLargeStar } from './star';

/** Distance from the corner of the screen. */
const MARGIN = 10;
const PADDING = 8;
/** The middle of the mark, from the left side of the sign. */
export const MARK_X = 14;
export const TEXT_X = 26;
export const SIGN_HEIGHT = 26;

/** A new objective comes from the left. */
const SLIDE = 28;
const SLIDE_TIME = 350;
const FADE_TIME = 200;

/** From the moment the objective is completed until its sign has gone. */
const COMPLETED_TIME = 1500;
const LARGEST_STAR = 13;
const SMALLEST_STAR = 6;
const STAR_TIME = 600;
const SPARKS = 10;
const SPARK_DISTANCE = 26;

/** The sign with what to do now, and the moment it is completed (RF140, RF141). */
export class ObjectiveSign {
  readonly #scene: Scene;
  readonly #frame: GameObjects.Graphics;
  readonly #text: GameObjects.BitmapText;
  readonly #sparks: GameObjects.Graphics;
  readonly #all: GameObjects.Container;
  #star: GameObjects.Graphics | undefined;
  #shown: string | undefined;
  /** From 0 to 1. */
  #slide = 0;
  /** How long ago the objective was completed, until its sign has gone. */
  #completed: number | undefined;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#frame = scene.add.graphics();
    this.#text = scene.add.bitmapText(TEXT_X, 3, FONT);
    this.#sparks = scene.add.graphics();
    this.#all = scene.add
      .container(MARGIN, MARGIN, [this.#frame, this.#text, this.#sparks])
      .setAlpha(0);
  }

  /** Runs in every frame. Without a text, the sign hides. */
  show(text: string | undefined, milliseconds: number): void {
    if (this.#completed !== undefined) {
      this.#celebrate(this.#completed + milliseconds);
      return;
    }

    if (text !== undefined && text !== this.#shown) {
      this.#shown = text;
      this.#slide = 0;
      drawSign(this.#frame, this.#text.setText(text), false);
    }
    const change = (milliseconds / FADE_TIME) * (text === undefined ? -1 : 1);
    this.#all.setAlpha(Math.min(1, Math.max(0, this.#all.alpha + change)));

    if (text !== undefined) this.#slide = Math.min(1, this.#slide + milliseconds / SLIDE_TIME);
    this.#all.setX(MARGIN - Math.round(SLIDE * (1 - this.#slide) ** 3));
  }

  /** The star lights up, and the sign goes away before the next one appears. */
  complete(): void {
    if (this.#shown === undefined) return;
    drawSign(this.#frame, this.#text, true);
    this.#all.setAlpha(1).setX(MARGIN);
    this.#celebrate(0);
  }

  #celebrate(time: number): void {
    this.#star?.destroy();
    this.#sparks.clear();
    if (time >= COMPLETED_TIME) {
      this.#star = undefined;
      this.#shown = undefined;
      this.#completed = undefined;
      this.#all.setAlpha(0);
      return;
    }
    this.#completed = time;

    const part = Math.min(1, time / STAR_TIME);
    const middle = SIGN_HEIGHT / 2;
    const radius = SMALLEST_STAR + (LARGEST_STAR - SMALLEST_STAR) * Math.sin(Math.PI * part);
    this.#star = drawLargeStar(this.#scene, IVORY, Math.round(radius)).setPosition(MARK_X, middle);
    this.#all.add(this.#star);

    const far = SPARK_DISTANCE * (1 - (1 - part) ** 3);
    this.#sparks.fillStyle(colorNumber(IVORY), 1 - part);
    for (let i = 0; i < SPARKS; i++) {
      const angle = (i / SPARKS) * Math.PI * 2;
      const x = Math.round(MARK_X + Math.cos(angle) * far);
      const side = i % 3 === 0 ? 2 : 1;
      this.#sparks.fillRect(x, Math.round(middle + Math.sin(angle) * far * 0.7), side, side);
    }
    this.#all.setAlpha(Math.min(1, (COMPLETED_TIME - time) / FADE_TIME));
  }
}

/**
 * The frame around the text, from the top left corner of the frame. The mark is hollow, and filled
 * by the star when the objective is completed.
 */
export function drawSign(
  frame: GameObjects.Graphics,
  text: GameObjects.BitmapText,
  completed: boolean,
  width = TEXT_X + text.width + PADDING,
): void {
  text.setTint(colorNumber(completed ? LIGHT_SILVER : IVORY));
  frame
    .clear()
    .fillStyle(colorNumber(completed ? SILVER_GRAY : LIGHT_SILVER))
    .fillRect(0, 0, width, SIGN_HEIGHT)
    .fillStyle(colorNumber(completed ? SMOKE_BLACK : GRAPHITE))
    .fillRect(1, 1, width - 2, SIGN_HEIGHT - 2);
  if (completed) return;

  frame.fillStyle(colorNumber(IVORY));
  const middle = SIGN_HEIGHT / 2;
  for (let i = 0; i < 5; i++) {
    for (const [x, y] of [
      [i, i - 5],
      [5 - i, i],
      [-i, 5 - i],
      [i - 5, -i],
    ] as const) {
      frame.fillRect(MARK_X + x, middle + y, 1, 1);
    }
  }
}
