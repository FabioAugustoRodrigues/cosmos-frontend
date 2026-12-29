import type { GameObjects, Scene } from 'phaser';
import { SMALL_FONT } from './assets';
import { colorNumber, GRAPHITE, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from './colors';
import { drawLargeStar } from './star';

/** Distance from the corner of the screen. */
const MARGIN = 12;
/** The middle of the mark, and where the text starts, from there. */
const MARK = { x: 4, y: 7 };
const TEXT_START = 13;
const MARK_RADIUS = 3;

/** A new objective comes from the left. */
const SLIDE = 28;
const SLIDE_TIME = 350;
const FADE_TIME = 200;
/** After this time, the player knows it, and it gets weaker (RN150). */
const NEW_TIME = 5000;
const WEAKENING_TIME = 900;
const KNOWN_ALPHA = 0.65;

/** From the moment the objective is completed until its sign has gone. */
const COMPLETED_TIME = 1500;
const LARGEST_STAR = 11;
const SMALLEST_STAR = 4;
const STAR_TIME = 600;
const SPARKS = 10;
const SPARK_DISTANCE = 22;

/** The sign with what to do now, and the moment it is completed (RF140, RF141). */
export class ObjectiveSign {
  readonly #scene: Scene;
  readonly #mark: GameObjects.Graphics;
  readonly #text: GameObjects.BitmapText;
  readonly #sparks: GameObjects.Graphics;
  readonly #all: GameObjects.Container;
  #star: GameObjects.Graphics | undefined;
  #shown: string | undefined;
  /** From 0 to 1. */
  #slide = 0;
  /** From 0 to 1, how much of it is on the screen. */
  #presence = 0;
  /** For how long the player could read it. */
  #read = 0;
  /** How long ago the objective was completed, until its sign has gone. */
  #completed: number | undefined;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#mark = scene.add.graphics();
    drawMark(this.#mark, MARK.x + 1, MARK.y + 1, MARK_RADIUS, SMOKE_BLACK);
    drawMark(this.#mark, MARK.x, MARK.y, MARK_RADIUS, IVORY);
    this.#text = scene.add
      .bitmapText(TEXT_START, 0, SMALL_FONT)
      .setTint(colorNumber(IVORY))
      .setDropShadow(1, 1, colorNumber(SMOKE_BLACK), 1);
    this.#sparks = scene.add.graphics();
    this.#all = scene.add
      .container(MARGIN, MARGIN, [this.#mark, this.#text, this.#sparks])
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
      this.#read = 0;
      this.#text.setText(text);
    }
    const change = (milliseconds / FADE_TIME) * (text === undefined ? -1 : 1);
    this.#presence = Math.min(1, Math.max(0, this.#presence + change));
    if (text !== undefined) {
      this.#slide = Math.min(1, this.#slide + milliseconds / SLIDE_TIME);
      this.#read += milliseconds;
    }
    const known = Math.min(1, Math.max(0, (this.#read - NEW_TIME) / WEAKENING_TIME));
    this.#all
      .setAlpha(this.#presence * (1 - (1 - KNOWN_ALPHA) * known))
      .setX(MARGIN - Math.round(SLIDE * (1 - this.#slide) ** 3));
  }

  /** The star lights up, and the sign goes away before the next one appears. */
  complete(): void {
    if (this.#shown === undefined) return;
    this.#mark.setVisible(false);
    this.#all.setX(MARGIN);
    this.#celebrate(0);
  }

  #celebrate(time: number): void {
    this.#star?.destroy();
    this.#sparks.clear();
    if (time >= COMPLETED_TIME) {
      this.#star = undefined;
      this.#shown = undefined;
      this.#completed = undefined;
      this.#presence = 0;
      this.#mark.setVisible(true);
      this.#all.setAlpha(0);
      return;
    }
    this.#completed = time;

    const part = Math.min(1, time / STAR_TIME);
    const radius = SMALLEST_STAR + (LARGEST_STAR - SMALLEST_STAR) * Math.sin(Math.PI * part);
    this.#star = drawLargeStar(this.#scene, IVORY, Math.round(radius)).setPosition(MARK.x, MARK.y);
    this.#all.add(this.#star);

    const far = SPARK_DISTANCE * (1 - (1 - part) ** 3);
    this.#sparks.fillStyle(colorNumber(IVORY), 1 - part);
    for (let i = 0; i < SPARKS; i++) {
      const angle = (i / SPARKS) * Math.PI * 2;
      const x = Math.round(MARK.x + Math.cos(angle) * far);
      const side = i % 3 === 0 ? 2 : 1;
      this.#sparks.fillRect(x, Math.round(MARK.y + Math.sin(angle) * far * 0.7), side, side);
    }
    this.#all.setAlpha(Math.min(1, (COMPLETED_TIME - time) / FADE_TIME));
  }
}

/** The objectives of the menu have a frame, to look like a list. */
export const ROW = { height: 26, markX: 14, textX: 26 };

/** One objective of the menu. Its mark is hollow until it is completed. */
export function drawRow(
  frame: GameObjects.Graphics,
  text: GameObjects.BitmapText,
  completed: boolean,
  width: number,
): void {
  text.setTint(colorNumber(completed ? LIGHT_SILVER : IVORY));
  frame
    .clear()
    .fillStyle(colorNumber(completed ? SILVER_GRAY : LIGHT_SILVER))
    .fillRect(0, 0, width, ROW.height)
    .fillStyle(colorNumber(completed ? SMOKE_BLACK : GRAPHITE))
    .fillRect(1, 1, width - 2, ROW.height - 2);
  if (!completed) drawMark(frame, ROW.markX, ROW.height / 2, 5, IVORY);
}

/** A hollow diamond. */
function drawMark(
  graphics: GameObjects.Graphics,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  graphics.fillStyle(colorNumber(color));
  for (let i = 0; i < radius; i++) {
    graphics
      .fillRect(x + i, y + i - radius, 1, 1)
      .fillRect(x + radius - i, y + i, 1, 1)
      .fillRect(x - i, y + radius - i, 1, 1)
      .fillRect(x + i - radius, y - i, 1, 1);
  }
}
