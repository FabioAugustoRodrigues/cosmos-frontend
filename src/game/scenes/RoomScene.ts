import { Cameras, Scene, Tilemaps } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import { FONT } from '../assets';
import { colorNumber, DUST_BLUE, IVORY, LED_RED, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { Figure } from '../Figure';
import {
  cameraArea,
  doorAt,
  type Position,
  type Room,
  type RoomFiles,
  type RoomPoint,
  type Solid,
} from '../rooms/room';
import { personSolid, stride, walk } from '../rooms/walking';
import { TEST_CONVERSATION } from '../testConversation';
import type { DialogueSetup } from './DialogueScene';

/** The place where Rember appears. */
export interface Arrival {
  room: string;
  entrance: string;
}

/** Furniture and people use their position on the floor as depth, always between these two. */
const BEHIND = -1000;
const IN_FRONT = 100_000;

const FADE_TIME = 250;
/** After a pause, such as another browser tab, Rember does not jump ahead. */
const LONGEST_FRAME = 0.05;

/** Shows a room made in Tiled, where Rember walks (RF01, RF02, RF07). */
export class RoomScene extends Scene {
  readonly #content: ContentReader;
  readonly #files: RoomFiles;
  #arrival: Arrival;

  #room!: Room;
  #solids: Solid[] = [];
  #controls!: Controls;
  #rember!: Figure;
  #position: Position = { x: 0, y: 0 };
  #leaving = false;
  #talking = false;

  constructor(content: ContentReader, files: RoomFiles, start: Arrival) {
    super('room');
    this.#content = content;
    this.#files = files;
    this.#arrival = start;
  }

  /** Runs every time Rember enters a room. */
  init(arrival: Partial<Arrival>): void {
    const { room, entrance } = arrival;
    if (room !== undefined && entrance !== undefined) this.#arrival = { room, entrance };

    const found = this.#files.rooms[this.#arrival.room];
    if (found === undefined) {
      throw new Error(`There is no room with the ID "${this.#arrival.room}".`);
    }
    this.#room = found;
    this.#leaving = false;
    this.#talking = false;
  }

  preload(): void {
    for (const [name, address] of Object.entries(this.#files.images)) {
      if (!this.textures.exists(name)) this.load.image(name, address);
    }
  }

  create(): void {
    this.#showLayers();
    for (const { image, x, y, width, height } of this.#room.pieces) {
      this.add
        .image(x + width / 2, y + height, image)
        .setOrigin(0.5, 1)
        .setDepth(y + height);
    }

    this.#solids = [...this.#room.solids];
    for (const point of this.#room.points) this.#showPoint(point);

    this.#controls = new Controls(this);
    this.#position = this.#findEntrance();
    this.#rember = new Figure(this, this.#position);

    const { x, y, width, height } = cameraArea(this.#room);
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.#rember, true, 1, 1, 0, 20)
      .fadeIn(FADE_TIME, ...rgb(SMOKE_BLACK));
  }

  override update(_time: number, milliseconds: number): void {
    if (this.#leaving || this.#talking) return;
    if (this.#controls.interacts()) {
      this.#talk();
      return;
    }

    const direction = this.#controls.direction();
    const move = stride(direction, Math.min(milliseconds / 1000, LONGEST_FRAME));
    this.#position = walk(this.#position, move, this.#solids);
    this.#rember.standAt(this.#position);
    this.#rember.lookTo(direction);

    const door = doorAt(this.#position, this.#room.points);
    if (door !== undefined) this.#leaveTo({ room: door.room, entrance: door.entrance });
  }

  /** Temporary: the same conversation anywhere, until item 2.5. Rember waits for it to end. */
  #talk(): void {
    this.#talking = true;
    const setup: DialogueSetup = {
      lines: TEST_CONVERSATION,
      personY: this.#position.y - this.cameras.main.worldView.y,
      onEnd: () => {
        // The key that ends a conversation must not start another.
        this.#controls.interacts();
        this.#talking = false;
      },
    };
    this.scene.launch('dialogue', setup);
  }

  #leaveTo(arrival: Arrival): void {
    this.#leaving = true;
    this.cameras.main
      .fadeOut(FADE_TIME, ...rgb(SMOKE_BLACK))
      .once(Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart(arrival));
  }

  #findEntrance(): Position {
    const { room, entrance } = this.#arrival;
    const point = this.#room.points.find((p) => p.type === 'entrance' && p.name === entrance);
    if (point === undefined) {
      throw new Error(`The room "${room}" has no entrance "${entrance}".`);
    }
    return { x: point.x, y: point.y };
  }

  #showLayers(): void {
    const key = this.#arrival.room;
    this.cache.tilemap.add(key, { format: Tilemaps.Formats.TILED_JSON, data: this.#room.map });
    const map = this.make.tilemap({ key });

    for (const { name } of map.tilesets) map.addTilesetImage(name, name);
    map.layers.forEach(({ name, visible }, i) => {
      const depth = this.#room.frontLayers.includes(name) ? IN_FRONT : BEHIND;
      // A layer hidden in Tiled is also hidden in the game.
      map
        .createLayer(name, map.tilesets)
        ?.setVisible(visible)
        .setDepth(depth + i);
    });
  }

  /** Temporary: marks the special points until they have images (item 2.6). */
  #showPoint(point: RoomPoint): void {
    const centerX = point.x + point.width / 2;

    if (point.type === 'character') {
      new Figure(this, point);
      this.#solids.push(personSolid(point));
      this.#showName(point.contentId, centerX, point.y - 42, 1);
    } else if (point.type === 'object') {
      this.#showArea(point, DUST_BLUE);
      this.#showName(point.contentId, centerX, point.y + point.height + 2, 0);
    } else if (point.type === 'door') {
      this.#showArea(point, LED_RED);
    }
  }

  #showArea({ x, y, width, height }: RoomPoint, color: string): void {
    this.add
      .rectangle(x + width / 2, y + height / 2, width, height)
      .setStrokeStyle(1, colorNumber(color))
      .setDepth(0);
  }

  #showName(contentId: string, x: number, y: number, originY: number): void {
    this.add
      .bitmapText(Math.round(x), Math.round(y), FONT, this.#content.text(contentId))
      .setTint(colorNumber(IVORY))
      .setOrigin(0.5, originY)
      .setDepth(IN_FRONT * 2);
  }
}

function rgb(color: string): [number, number, number] {
  const value = colorNumber(color);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
