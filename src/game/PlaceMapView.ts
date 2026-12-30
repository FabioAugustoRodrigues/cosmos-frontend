import type { GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../core/ports/ContentReader';
import { assetKey, SMALL_FONT } from './assets';
import {
  CANDLELIGHT,
  colorNumber,
  CREAM,
  DARK_BROWN,
  IVORY,
  OCHRE,
  RUST,
  SMOKE_BLACK,
} from './colors';
import { drawnParts, onPaper, type PlaceShown } from './rooms/placeMap';
import type { Position } from './rooms/room';
import { drawStar, paintStar } from './star';

/** What is new draws itself from left to right. Nobody waits for it (RN161). */
const DRAWING_TIME = 450;
/** The pencil is not perfectly straight: some dots come a little later. */
const LATE = 0.12;

const DISCOVERY_POINT = 3;
const GOAL_POINT = 5;
const GOAL_TIME = 1200;
/** The goal is above its place, or above the head of Rember when it is with him. */
const GOAL_ABOVE = 9;
const GOAL_ABOVE_REMBER = 21;
const WITH_REMBER = 12;

const RING = { width: 13, height: 5, time: 1600 };
const TEXTURE = 'place_map_drawing';

export interface MapContent {
  place: PlaceShown;
  /** The areas walked and the scenes seen. */
  known: ReadonlySet<string>;
  /** What was already on the paper the last time the player looked. */
  before: ReadonlySet<string>;
  /** Where each discovery is, in the pixels of the room. */
  found: readonly Position[];
  goal: Position | undefined;
}

/** The loose sheet where Rember draws the place while he walks (RF144). */
export class PlaceMapView {
  readonly all: GameObjects.Container;
  /** Whether something new is being drawn. */
  readonly hasNews: boolean;
  readonly #refresh: () => void;
  readonly #context: CanvasRenderingContext2D | undefined;
  /** The new dots that are not on the paper yet, the next one at the end. */
  readonly #waiting: { x: number; y: number; color: string; at: number }[] = [];
  readonly #labels: GameObjects.BitmapText[];
  readonly #ring: GameObjects.Graphics;
  readonly #goal: GameObjects.Graphics | undefined;
  #goalPoint = 0;
  #time = 0;

  constructor(scene: Scene, texts: ContentReader, content: MapContent) {
    const { place, known, before, found, goal } = content;
    const paper = scene.add.image(0, 0, assetKey('maps', 'paper')).setOrigin(0);
    const size = { width: paper.width, height: paper.height };
    this.all = scene.add.container(0, 0, [paper]);

    if (scene.textures.exists(TEXTURE)) scene.textures.remove(TEXTURE);
    const texture = scene.textures.createCanvas(TEXTURE, size.width, size.height);
    this.#context = texture?.context;
    this.#refresh = () => texture?.refresh();
    if (texture !== null) this.all.add(scene.add.image(0, 0, TEXTURE).setOrigin(0));
    this.#draw(scene, content, size);
    this.hasNews = this.#waiting.length > 0;

    const isDrawn = drawnParts(place.map, size, known);
    const wasDrawn = drawnParts(place.map, size, before);
    const isOn = (at: Position, drawn: typeof isDrawn) => {
      const { x, y } = onPaper(at, place.map, size);
      // The edge of a part is made of dots, so one of these four is always there.
      return drawn(x, y) || drawn(x + 1, y) || drawn(x, y + 1) || drawn(x + 1, y + 1);
    };

    this.#labels = [];
    for (const { text, x, y } of place.map.labels) {
      if (!isOn({ x, y }, isDrawn)) continue;
      const top = onPaper({ x, y }, place.map, size);
      const label = scene.add
        .bitmapText(0, top.y, SMALL_FONT, texts.text(text))
        .setTint(colorNumber(DARK_BROWN));
      const last = size.width - label.width - 6;
      label.setX(Math.min(last, Math.round(top.x - label.width / 2)));
      if (!isOn({ x, y }, wasDrawn)) this.#labels.push(label.setVisible(false));
      this.all.add(label);
    }
    for (const discovery of found) {
      if (!isOn(discovery, isDrawn)) continue;
      const { x, y } = onPaper(discovery, place.map, size);
      this.all.add(paintStar(scene.add.graphics(), DISCOVERY_POINT, RUST).setPosition(x, y));
    }

    const at = onPaper(place.at, place.map, size);
    this.#ring = scene.add.graphics().setPosition(at.x, at.y);
    paintRing(this.#ring);
    this.all.add([this.#ring, paintRember(scene.add.graphics()).setPosition(at.x, at.y)]);

    if (goal !== undefined) {
      const { x, y } = onPaper(goal, place.map, size);
      const isWithRember = Math.abs(x - at.x) < WITH_REMBER && Math.abs(y - at.y) < WITH_REMBER;
      this.#goal = drawStar(scene, IVORY, SMOKE_BLACK).setPosition(
        isWithRember ? at.x : x,
        isWithRember ? at.y - GOAL_ABOVE_REMBER : y - GOAL_ABOVE,
      );
      this.all.add(this.#goal);
    }
    this.update(0);
  }

  update(milliseconds: number): void {
    this.#time += milliseconds;
    this.#drawWaiting(this.#time / DRAWING_TIME);
    if (this.#waiting.length === 0) for (const label of this.#labels) label.setVisible(true);

    this.#ring.setAlpha(0.7 + 0.3 * Math.cos((this.#time / RING.time) * Math.PI * 2));
    const breath = 0.5 - 0.5 * Math.cos((this.#time / GOAL_TIME) * Math.PI * 2);
    const point = GOAL_POINT + Math.round(breath);
    if (this.#goal === undefined || point === this.#goalPoint) return;
    this.#goalPoint = point;
    paintStar(this.#goal, point, IVORY, SMOKE_BLACK);
  }

  /** What was there appears at once, and the rest waits for its moment. */
  #draw(
    scene: Scene,
    { place, known, before }: MapContent,
    { width, height }: { width: number; height: number },
  ): void {
    const context = this.#context;
    if (context === undefined) return;

    const image = scene.textures.get(assetKey('maps', place.room)).getSourceImage();
    context.drawImage(image as HTMLImageElement, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    context.clearRect(0, 0, width, height);

    const isDrawn = drawnParts(place.map, { width, height }, known);
    const wasDrawn = drawnParts(place.map, { width, height }, before);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [red, green, blue, alpha] = data.subarray((y * width + x) * 4);
        if (!alpha || !isDrawn(x, y)) continue;
        const color = `rgb(${red}, ${green}, ${blue})`;
        const at = wasDrawn(x, y) ? 0 : x;
        this.#waiting.push({ x, y, color, at });
      }
    }

    const fresh = this.#waiting.filter(({ x, y }) => !wasDrawn(x, y)).map(({ x }) => x);
    const first = Math.min(...fresh);
    const range = Math.max(1, Math.max(...fresh) - first);
    for (const dot of this.#waiting) {
      if (wasDrawn(dot.x, dot.y)) continue;
      const late = ((dot.x * 7 + dot.y * 13) % 16) / 16;
      dot.at = 0.001 + ((dot.x - first) / range) * (1 - LATE) + late * LATE;
    }
    this.#waiting.sort((a, b) => b.at - a.at);
    this.#drawWaiting(0);
  }

  #drawWaiting(until: number): void {
    const context = this.#context;
    if (context === undefined || this.#waiting.length === 0) return;

    for (let dot = this.#waiting.at(-1); dot && dot.at <= until; dot = this.#waiting.at(-1)) {
      context.fillStyle = dot.color;
      context.fillRect(dot.x, dot.y, 1, 1);
      this.#waiting.pop();
    }
    this.#refresh();
  }
}

/** The ring on the ground around his feet. */
function paintRing(graphics: GameObjects.Graphics): void {
  graphics.fillStyle(colorNumber(RUST));
  const [across, down] = [(RING.width - 1) / 2, (RING.height - 1) / 2];
  const drawn = new Set<string>();
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const [x, y] = [Math.round(Math.cos(angle) * across), Math.round(Math.sin(angle) * down)];
    if (drawn.has(`${x},${y}`)) continue;
    drawn.add(`${x},${y}`);
    graphics.fillRect(x, y, 1, 1);
  }
}

/** A very small Rember: light hair, a face and the long coat, with a dark outline. */
const REMBER = [
  '..HHH..',
  '.HHHHH.',
  '.HHFFF.',
  '.HFEFE.',
  '..FFF..',
  '.CCRCC.',
  'CCCCCCC',
  'CBCCCBC',
  '.CCCCC.',
  '.CCBCC.',
  '.CCBCC.',
  '..B.B..',
];
const REMBER_COLORS: Readonly<Record<string, string>> = {
  H: OCHRE,
  F: CREAM,
  E: SMOKE_BLACK,
  C: CANDLELIGHT,
  R: RUST,
  B: DARK_BROWN,
};

function paintRember(graphics: GameObjects.Graphics): GameObjects.Graphics {
  const dots = REMBER.flatMap((row, y) =>
    [...row].flatMap((letter, x) => {
      const color = REMBER_COLORS[letter];
      return color === undefined ? [] : [{ x: x - 3, y: y - REMBER.length + 1, color }];
    }),
  );
  graphics.fillStyle(colorNumber(SMOKE_BLACK));
  for (const { x, y } of dots) graphics.fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3);
  for (const { x, y, color } of dots) graphics.fillStyle(colorNumber(color)).fillRect(x, y, 1, 1);
  return graphics;
}
