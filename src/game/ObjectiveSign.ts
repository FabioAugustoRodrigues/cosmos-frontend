import type { GameObjects, Scene } from 'phaser';
import { FONT, SMALL_FONT } from './assets';
import { colorNumber, GRAPHITE, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from './colors';
import { drawLargeStar, drawStar, paintStar } from './star';

/** Distance from the corner of the screen. */
const MARGIN = 12;
/** The middle of the star, and where the text starts, from there. */
const MARK = { x: 4, y: 7 };
const TEXT_START = 13;

/** A new objective is large, at the top and in the middle, for this long (RN153). */
const LARGE_TIME = 2500;
const LARGE_TOP = 40;
const LARGE_POINT = 7;
const LARGE_TEXT_START = 24;
/** The star opens a little more when it appears. */
const OPENING = { time: 320, more: 4 };
const ARRIVAL = { time: 150, from: 7 };
/** The dark band behind the letters is larger than them, and has no visible edge. */
const BAND = { width: 90, height: 44, alpha: 0.55 };

/** Then the star flies to the corner, and leaves dots that go out. */
const FLIGHT_TIME = 190;
const TRAIL_TIME = 420;
const TRAIL_DOTS = 16;

const FADE_TIME = 200;
/** After this time, the player knows it, and it gets weaker (RN150). */
const NEW_TIME = 6000;
const WEAKENING_TIME = 900;
const KNOWN_ALPHA = 0.8;

/** From the moment the objective is completed until its sign has gone. */
const COMPLETED_TIME = 1500;
const LARGEST_STAR = 11;
const SMALLEST_STAR = 4;
const STAR_TIME = 600;
const SPARKS = 10;
const SPARK_DISTANCE = 22;

const BAND_TEXTURE = 'objective_band';

/** The sign with what to do now, and the moment it is completed (RF140, RF141). */
export class ObjectiveSign {
  readonly #scene: Scene;
  readonly #onNew: () => void;
  readonly #mark: GameObjects.Graphics;
  readonly #text: OutlinedText;
  readonly #sparks: GameObjects.Graphics;
  /** In the corner. */
  readonly #small: GameObjects.Container;
  readonly #band: GameObjects.Image;
  readonly #largeText: OutlinedText;
  /** At the top and in the middle. */
  readonly #large: GameObjects.Container;
  /** The star of the large sign, which flies to the corner. */
  readonly #flying: GameObjects.Graphics;
  #flyingPoint = 0;
  readonly #trail: GameObjects.Graphics;
  #star: GameObjects.Graphics | undefined;
  #shown: string | undefined;
  /** From 0 to 1, how much of it is on the screen. */
  #presence = 0;
  /** For how long the player could read it. */
  #read = 0;
  /** From 0 to 1, how clear a known objective is again (RN154). */
  #clearness = 0;
  /** How long ago the objective was completed, until its sign has gone. */
  #completed: number | undefined;

  /** Tells when a new objective appears. */
  constructor(scene: Scene, onNew: () => void) {
    this.#scene = scene;
    this.#onNew = onNew;
    this.#mark = drawStar(scene, IVORY, SMOKE_BLACK).setPosition(MARK.x, MARK.y);
    this.#text = new OutlinedText(scene, SMALL_FONT);
    this.#text.all.setPosition(TEXT_START, 0);
    this.#sparks = scene.add.graphics();
    this.#small = scene.add
      .container(MARGIN, MARGIN, [this.#mark, this.#text.all, this.#sparks])
      .setAlpha(0);

    if (!scene.textures.exists(BAND_TEXTURE)) drawBand(scene);
    this.#band = scene.add.image(0, 0, BAND_TEXTURE);
    this.#largeText = new OutlinedText(scene, FONT);
    this.#large = scene.add.container(0, 0, [this.#band, this.#largeText.all]).setAlpha(0);
    this.#trail = scene.add.graphics();
    this.#flying = scene.add.graphics().setAlpha(0);
  }

  /** While the completed objective is still on the screen, before the next one. */
  get isCelebrating(): boolean {
    return this.#completed !== undefined;
  }

  /** Runs in every frame. Without a text, the sign hides. A lost player sees it clearly again. */
  show(text: string | undefined, milliseconds: number, isClear = false): void {
    if (this.#completed !== undefined) {
      this.#celebrate(this.#completed + milliseconds);
      return;
    }

    if (text !== undefined && text !== this.#shown) {
      this.#shown = text;
      this.#read = 0;
      this.#text.write(text);
      this.#largeText.write(text);
      this.#onNew();
    }
    const change = (milliseconds / FADE_TIME) * (text === undefined ? -1 : 1);
    this.#presence = clamp(this.#presence + change);
    if (text !== undefined) this.#read += milliseconds;
    this.#clearness = clamp(this.#clearness + (isClear ? 1 : -1) * (milliseconds / FADE_TIME));

    const known = clamp((this.#read - NEW_TIME) / WEAKENING_TIME) * (1 - this.#clearness);
    const hasLanded = this.#read >= LARGE_TIME + FLIGHT_TIME;
    this.#small.setAlpha(hasLanded ? this.#presence * (1 - (1 - KNOWN_ALPHA) * known) : 0);
    this.#showLarge();
  }

  /** The star lights up, and the sign goes away before the next one appears. */
  complete(): void {
    if (this.#shown === undefined) return;
    this.#mark.setVisible(false);
    for (const drawing of [this.#large, this.#flying]) drawing.setAlpha(0);
    this.#trail.clear();
    this.#celebrate(0);
  }

  /** The large sign comes in, stays, and its star takes the objective to the corner (RN153). */
  #showLarge(): void {
    const flight = this.#read - LARGE_TIME;
    this.#trail.clear();
    if (flight >= TRAIL_TIME) {
      for (const drawing of [this.#large, this.#flying]) drawing.setAlpha(0);
      return;
    }

    const arrival = clamp(this.#read / ARRIVAL.time);
    const top = LARGE_TOP - Math.round(ARRIVAL.from * (1 - arrival) ** 2);
    const { width, height } = this.#largeText;
    const left = Math.round((this.#scene.scale.width - LARGE_TEXT_START - width) / 2);
    const middle = top + Math.round(height / 2);
    this.#large
      .setPosition(left, top)
      .setAlpha(this.#presence * arrival * (1 - clamp(flight / FLIGHT_TIME)));
    this.#largeText.all.setPosition(LARGE_TEXT_START, 0);
    this.#band
      .setPosition((LARGE_TEXT_START + width) / 2, height / 2)
      .setDisplaySize(LARGE_TEXT_START + width + BAND.width * 2, BAND.height);

    const from = { x: left + LARGE_POINT, y: middle };
    const to = { x: MARGIN + MARK.x, y: MARGIN + MARK.y };
    const part = clamp(flight / FLIGHT_TIME);
    const opening = Math.sin(Math.PI * clamp(this.#read / OPENING.time)) * OPENING.more;
    const point = Math.round(LARGE_POINT + opening + (SMALLEST_STAR - LARGE_POINT) * part);
    if (point !== this.#flyingPoint) {
      this.#flyingPoint = point;
      paintStar(this.#flying, point, IVORY, SMOKE_BLACK);
    }
    const eased = part * part * (3 - 2 * part);
    this.#flying
      .setPosition(
        Math.round(from.x + (to.x - from.x) * eased),
        Math.round(from.y + (to.y - from.y) * eased),
      )
      .setAlpha(part === 1 ? 0 : this.#presence * arrival);
    if (flight <= 0) return;

    for (let i = 0; i < TRAIL_DOTS; i++) {
      const place = (i + 0.5) / TRAIL_DOTS;
      if (place > eased) break;
      // Those closer to the corner are younger.
      const alpha = 1 - clamp((flight - place * FLIGHT_TIME) / (TRAIL_TIME - FLIGHT_TIME));
      const side = i % 3 === 0 ? 2 : 1;
      this.#trail
        .fillStyle(colorNumber(IVORY), alpha * this.#presence)
        .fillRect(
          Math.round(from.x + (to.x - from.x) * place),
          Math.round(from.y + (to.y - from.y) * place) + ((i * 5) % 7) - 3,
          side,
          side,
        );
    }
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
      this.#small.setAlpha(0);
      return;
    }
    this.#completed = time;

    const part = Math.min(1, time / STAR_TIME);
    const radius = SMALLEST_STAR + (LARGEST_STAR - SMALLEST_STAR) * Math.sin(Math.PI * part);
    this.#star = drawLargeStar(this.#scene, IVORY, Math.round(radius)).setPosition(MARK.x, MARK.y);
    this.#small.add(this.#star);

    const far = SPARK_DISTANCE * (1 - (1 - part) ** 3);
    this.#sparks.fillStyle(colorNumber(IVORY), 1 - part);
    for (let i = 0; i < SPARKS; i++) {
      const angle = (i / SPARKS) * Math.PI * 2;
      const x = Math.round(MARK.x + Math.cos(angle) * far);
      const side = i % 3 === 0 ? 2 : 1;
      this.#sparks.fillRect(x, Math.round(MARK.y + Math.sin(angle) * far * 0.7), side, side);
    }
    this.#small.setAlpha(Math.min(1, (COMPLETED_TIME - time) / FADE_TIME));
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

/** Letters with a dark outline, to be read over any drawing. */
class OutlinedText {
  readonly all: GameObjects.Container;
  readonly #copies: GameObjects.BitmapText[] = [];

  constructor(scene: Scene, font: string) {
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [1, 1],
      [0, 0],
    ] as const) {
      const isLetter = x === 0 && y === 0;
      const color = colorNumber(isLetter ? IVORY : SMOKE_BLACK);
      this.#copies.push(scene.add.bitmapText(x, y, font).setTint(color));
    }
    this.all = scene.add.container(0, 0, this.#copies);
  }

  get width(): number {
    return this.#copies[0]?.width ?? 0;
  }

  get height(): number {
    return this.#copies[0]?.height ?? 0;
  }

  write(text: string): void {
    for (const copy of this.#copies) copy.setText(text);
  }
}

/** Dark in the middle and nothing at the edges. */
function drawBand(scene: Scene): void {
  const [width, height] = [256, BAND.height];
  const texture = scene.textures.createCanvas(BAND_TEXTURE, width, height);
  if (texture === null) return;

  const { context } = texture;
  context.fillStyle = SMOKE_BLACK;
  const soft = (part: number) => Math.cos((part - 0.5) * Math.PI) ** 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = Math.min(1, soft((x + 0.5) / width) * 2.2);
      context.globalAlpha = BAND.alpha * across * soft((y + 0.5) / height);
      context.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
}

function clamp(part: number): number {
  return Math.min(1, Math.max(0, part));
}
