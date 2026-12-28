import { Cameras, type GameObjects, Scene, Tilemaps } from 'phaser';
import type { Stage } from '../../core/ports/Stage';
import type { Line, Side } from '../../core/scenes/script';
import type { Story } from '../../core/scenes/Story';
import { assetKey } from '../assets';
import { colorNumber, IVORY, LED_RED, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { Person } from '../Person';
import { findPath } from '../rooms/path';
import { type Target, targetInReach } from '../rooms/reach';
import {
  type Area,
  cameraArea,
  centerOf,
  doorAt,
  isInside,
  type Position,
  type Room,
  roomArea,
  type RoomFiles,
  type RoomPoint,
} from '../rooms/room';
import { stride, walk, WALK_SPEED } from '../rooms/walking';
import { drawStar } from '../star';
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

/** Above the drawing of a person, or above an object. */
const STAR_ABOVE_PERSON = 6;
const STAR_ABOVE_OBJECT = 8;
const STAR_SPACE = 14;

const REMBER = 'character_rember';

/** A target and the place of its star. */
interface MarkedTarget extends Target {
  star: Position;
  /** Temporary: what can be picked up has no drawing until item 2.6. */
  mark?: GameObjects.Rectangle;
}

/**
 * Shows a room made in Tiled, where Rember walks (RF01, RF02, RF07), and what happens there in the
 * scenes (RF50).
 */
export class RoomScene extends Scene implements Stage {
  readonly #files: RoomFiles;
  readonly #story: Story;
  #arrival: Arrival;

  #room!: Room;
  readonly #people = new Map<string, Person>();
  readonly #objects: MarkedTarget[] = [];
  readonly #layers = new Map<string, Tilemaps.TilemapLayerBase>();
  #controls!: Controls;
  #rember!: Person;
  /** Shows what Rember can interact with (RN113). */
  #star!: GameObjects.Graphics;
  #leaving = false;
  /** The spot a scene is waiting for the player to reach. */
  #awaited: { spot: Area; reached: () => void } | undefined;
  /** Tells a scene that the new room is ready. */
  #entered: (() => void) | undefined;

  constructor(files: RoomFiles, story: Story, start: Arrival) {
    super('room');
    this.#files = files;
    this.#story = story;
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
    this.#awaited = undefined;
    this.#people.clear();
    this.#objects.length = 0;
    this.#layers.clear();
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

    for (const point of this.#room.points) this.#showPoint(point);

    this.#controls = new Controls(this);
    this.#star = drawStar(this, IVORY, SMOKE_BLACK).setDepth(IN_FRONT * 2);
    this.#rember = this.#addPerson(REMBER, this.#findEntrance());

    const { x, y, width, height } = cameraArea(this.#room);
    this.cameras.main
      .setBounds(x, y, width, height)
      .startFollow(this.#rember.figure, true, 1, 1, 0, 20)
      .fadeIn(FADE_TIME, ...rgb(SMOKE_BLACK));

    this.#entered?.();
    this.#entered = undefined;
    void this.#story.enter(this.#arrival.room, this);
  }

  override update(_time: number, milliseconds: number): void {
    const seconds = Math.min(milliseconds / 1000, LONGEST_FRAME);
    for (const person of this.#people.values()) person.follow(WALK_SPEED * seconds);

    // Always asked, so that the key that ends a conversation does not start another.
    const interacts = this.#controls.interacts();
    const target = this.#findTarget();
    this.#star.setVisible(target !== undefined);
    if (this.#leaving || !this.#story.playerInControl) return;

    if (target !== undefined) {
      const { x, top } = this.#rember.figure;
      const overHead = top - STAR_ABOVE_PERSON;
      // Never over Rember's face.
      const isOver = Math.abs(target.star.x - x) < STAR_SPACE && target.star.y > overHead;
      this.#star.setPosition(target.star.x, isOver ? overHead : target.star.y);
      if (interacts) {
        this.#star.setVisible(false);
        void this.#story.interact(target.id, this.#arrival.room, this);
        return;
      }
    }

    const direction = this.#controls.direction();
    const { position } = this.#rember;
    const solids = this.#solidsFor(this.#rember);
    this.#rember.moveTo(walk(position, stride(direction, seconds), solids), direction);

    if (this.#awaited !== undefined) {
      if (!isInside(this.#rember.position, this.#awaited.spot)) return;
      this.#awaited.reached();
      this.#awaited = undefined;
    } else if (!this.#story.playing) {
      const door = doorAt(this.#rember.position, this.#room.points);
      if (door !== undefined) this.#leaveTo({ room: door.room, entrance: door.entrance });
    }
  }

  say(lines: readonly Line[]): Promise<void> {
    return new Promise((onEnd) => {
      const personY = this.#rember.position.y - this.cameras.main.worldView.y;
      const setup: DialogueSetup = { lines, personY, onEnd };
      this.scene.launch('dialogue', setup);
    });
  }

  walk(character: string, spot: string): Promise<void> {
    const person = this.#findPerson(character);
    const goal = centerOf(this.#findSpot(spot));
    const solids = this.#solidsFor(person);
    const { points } = findPath(person.position, goal, solids, roomArea(this.#room));
    return person.walkAlong(points);
  }

  look(character: string, side: Side): void {
    this.#findPerson(character).look(side);
  }

  pose(character: string, pose?: string): void {
    this.#findPerson(character).pose(pose);
  }

  playSound(sound: string): void {
    // The browser only allows sound after the first key.
    if (!this.sound.locked) this.sound.play(assetKey('sounds', sound));
  }

  showLayers(layers: readonly string[], visible: boolean): void {
    for (const layer of layers) this.#layers.get(layer)?.setVisible(visible);
  }

  wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(milliseconds, resolve));
  }

  playerReaches(spot: string): Promise<void> {
    return new Promise((reached) => {
      this.#awaited = { spot: this.#findSpot(spot), reached };
    });
  }

  go(room: string, entrance: string): Promise<void> {
    return new Promise((resolve) => {
      this.#entered = resolve;
      this.#leaveTo({ room, entrance });
    });
  }

  /** The person or object that Rember can interact with now, if there is one (RF52, RN113). */
  #findTarget(): MarkedTarget | undefined {
    const available = ({ id }: Target) => this.#story.canInteract(id, this.#arrival.room);
    for (const { id, mark } of this.#objects) mark?.setVisible(available({ id } as Target));
    if (this.#leaving || !this.#story.playerInControl) return undefined;

    const people = [...this.#people]
      .filter(([, person]) => person !== this.#rember)
      .map(([id, { area, figure }]) => ({
        id,
        area,
        star: { x: figure.x, y: figure.top - STAR_ABOVE_PERSON },
      }));
    const { position, facing } = this.#rember;
    return targetInReach(position, facing, [...people, ...this.#objects].filter(available));
  }

  #addPerson(id: string, position: Position): Person {
    const person = new Person(this, id, position);
    this.#people.set(id, person);
    return person;
  }

  /** Everything this person cannot walk through, other people included (RF07). */
  #solidsFor(person: Person) {
    const others = [...this.#people.values()].filter((other) => other !== person);
    return [...this.#room.solids, ...others.map(({ solid }) => solid)];
  }

  #findPerson(id: string): Person {
    const person = this.#people.get(id);
    if (person === undefined) throw new Error(`"${id}" is not in this room.`);
    return person;
  }

  #findSpot(name: string): Area {
    const spot = this.#room.points.find((p) => p.type === 'spot' && p.name === name);
    if (spot === undefined) throw new Error(`The room has no spot "${name}".`);
    return spot;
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
      const layer = map.createLayer(name, map.tilesets);
      layer?.setVisible(visible).setDepth(depth + i);
      if (layer) this.#layers.set(name, layer);
    });
  }

  /** Places people and objects. The marks are temporary, until the art of item 2.6. */
  #showPoint(point: RoomPoint): void {
    if (point.type === 'character') {
      this.#addPerson(point.contentId, point);
    } else if (point.type === 'object') {
      const star = { x: centerOf(point).x, y: point.y - STAR_ABOVE_OBJECT };
      const object: MarkedTarget = { id: point.contentId, area: point, star };
      if (point.contentId.startsWith('item_test_')) object.mark = this.#showArea(point, IVORY);
      this.#objects.push(object);
    } else if (point.type === 'door') {
      this.#showArea(point, LED_RED);
    }
  }

  #showArea({ x, y, width, height }: RoomPoint, color: string): GameObjects.Rectangle {
    return this.add
      .rectangle(x + width / 2, y + height / 2, width, height)
      .setStrokeStyle(1, colorNumber(color))
      .setDepth(0);
  }
}

function rgb(color: string): [number, number, number] {
  const value = colorNumber(color);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
