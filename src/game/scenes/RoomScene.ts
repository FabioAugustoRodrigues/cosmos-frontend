import { Cameras, type GameObjects, Scene, Tilemaps } from 'phaser';
import type { Stage } from '../../core/ports/Stage';
import type { HintAction, LastingStep, Line, Side } from '../../core/scenes/script';
import type { Story } from '../../core/scenes/Story';
import { assetKey } from '../assets';
import { colorNumber, IVORY, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { addFilters } from '../filters';
import { Hints } from '../hints';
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
import { SCREEN_HEIGHT } from '../screen';
import { drawStar } from '../star';
import { boxArea } from '../dialogue/boxArea';
import type { DialogueSetup } from './DialogueScene';
import type { OverlayScene } from './OverlayScene';

/** The place where Rember appears. */
export interface Arrival {
  room: string;
  entrance: string;
}

/** Furniture and people use their position on the floor as depth, always between these two. */
const BEHIND = -1000;
const IN_FRONT = 100_000;

const FADE_TIME = 250;
const END_FADE_TIME = 2000;
const CAMERA_TIME = 1200;
/** The camera shows a little more of what is above the feet. */
const CAMERA_ABOVE = 20;

/** How far the player walks to learn it, in pixels. */
const LEARNED_TO_WALK = 40;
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
}

/**
 * Shows a room made in Tiled, where Rember walks (RF01, RF02, RF07), and what happens there in the
 * scenes (RF50).
 */
export class RoomScene extends Scene implements Stage {
  readonly #files: RoomFiles;
  readonly #story: Story;
  #arrival!: Arrival;

  #room!: Room;
  readonly #people = new Map<string, Person>();
  readonly #objects: MarkedTarget[] = [];
  readonly #pieces: GameObjects.Image[] = [];
  readonly #layers = new Map<string, Tilemaps.TilemapLayerBase>();
  #controls!: Controls;
  #rember!: Person;
  /** Shows what Rember can interact with (RN113). */
  #star!: GameObjects.Graphics;
  /** Who the camera follows. */
  #followed!: Person;
  readonly #hints = new Hints();
  /** Where the dialogue box is, while there is one. */
  #box: Area | undefined;
  #walked = 0;
  #leaving = false;
  /** The spot a scene is waiting for the player to reach. */
  #awaited: { spot: Area; reached: () => void } | undefined;
  /** Tells a scene that the new room is ready. */
  #entered: (() => void) | undefined;

  constructor(files: RoomFiles, story: Story) {
    super('room');
    this.#files = files;
    this.#story = story;
  }

  /** Runs every time Rember enters a room. */
  init(arrival: Arrival): void {
    this.#arrival = arrival;

    const found = this.#files.rooms[arrival.room];
    if (found === undefined) {
      throw new Error(`There is no room with the ID "${arrival.room}".`);
    }
    this.#room = found;
    this.#leaving = false;
    this.#awaited = undefined;
    this.#people.clear();
    this.#objects.length = 0;
    this.#pieces.length = 0;
    this.#layers.clear();
  }

  preload(): void {
    for (const [name, address] of Object.entries(this.#files.images)) {
      if (!this.textures.exists(name)) this.load.image(name, address);
    }
  }

  create(): void {
    this.#showLayers();
    for (const { image, name, visible, x, y, width, height } of this.#room.pieces) {
      const piece = this.add
        .image(x + width / 2, y + height, image)
        .setOrigin(0.5, 1)
        .setDepth(y + height)
        .setVisible(visible)
        .setName(name);
      this.#pieces.push(piece);
    }

    for (const point of this.#room.points) this.#showPoint(point);

    this.#controls = new Controls(this);
    this.#star = drawStar(this, IVORY, SMOKE_BLACK).setDepth(IN_FRONT * 2);
    this.#rember = this.#addPerson(REMBER, this.#findEntrance());

    const { x, y, width, height } = cameraArea(this.#room);
    this.cameras.main.setBounds(x, y, width, height).fadeIn(FADE_TIME, ...rgb(SMOKE_BLACK));
    this.#follow(this.#rember);

    addFilters(this, IN_FRONT * 3);

    this.#entered?.();
    this.#entered = undefined;
    const { room, entrance } = this.#arrival;
    void this.#story.enter(room, this, entrance);
  }

  override update(_time: number, milliseconds: number): void {
    const seconds = Math.min(milliseconds / 1000, LONGEST_FRAME);
    for (const person of this.#people.values()) person.follow(WALK_SPEED * seconds);

    // Always asked, so that the key that ends a conversation does not start another.
    const interacts = this.#controls.interacts();
    const target = this.#findTarget();
    this.#star.setVisible(target !== undefined);
    this.#showHint(target !== undefined);
    if (this.#leaving || !this.#story.playerInControl) return;

    if (target !== undefined) {
      const { x, top } = this.#rember.figure;
      const overHead = top - STAR_ABOVE_PERSON;
      // Never over Rember's face.
      const isOver = Math.abs(target.star.x - x) < STAR_SPACE && target.star.y > overHead;
      this.#star.setPosition(target.star.x, isOver ? overHead : target.star.y);
      if (interacts) {
        this.#star.setVisible(false);
        this.#hints.done('interact');
        void this.#story.interact(target.id, this.#arrival.room, this);
        return;
      }
    }

    const direction = this.#controls.direction();
    const { position } = this.#rember;
    const solids = this.#solidsFor(this.#rember);
    const next = walk(position, stride(direction, seconds), solids);
    this.#rember.moveTo(next, direction);
    this.#walked += Math.hypot(next.x - position.x, next.y - position.y);
    if (this.#walked > LEARNED_TO_WALK) this.#hints.done('walk');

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
    return new Promise((resolve) => {
      const personY = this.#followed.position.y - this.cameras.main.worldView.y;
      const onEnd = () => {
        this.#box = undefined;
        this.#hints.done('continue');
        resolve();
      };
      const setup: DialogueSetup = { lines, personY, onEnd };
      this.#box = boxArea(personY);
      this.scene.launch('dialogue', setup);
    });
  }

  walk(character: string, spot: string): Promise<void> {
    const person = this.#findPerson(character);
    return person.walkAlong(this.#pathTo(person, spot));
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

  show(names: readonly string[], visible: boolean): void {
    for (const name of names) {
      this.#layers.get(name)?.setVisible(visible);
      for (const piece of this.#pieces) if (piece.name === name) piece.setVisible(visible);
    }
  }

  hint(text: string, action: HintAction): void {
    this.#hints.add(text, action);
  }

  moveCamera(character: string): Promise<void> {
    const person = this.#findPerson(character);
    const { x, y } = person.figure;

    return new Promise((resolve) => {
      this.cameras.main
        .stopFollow()
        .once(Cameras.Scene2D.Events.PAN_COMPLETE, () => {
          this.#follow(person);
          resolve();
        })
        .pan(x, y - CAMERA_ABOVE, CAMERA_TIME, 'Sine.easeInOut');
    });
  }

  leave(character: string): Promise<void> {
    const { figure } = this.#findPerson(character);

    return new Promise((resolve) => {
      this.tweens.add({
        targets: figure,
        alpha: 0,
        duration: FADE_TIME,
        onComplete: () => {
          this.#people.delete(character);
          resolve();
        },
      });
    });
  }

  /** The promise never ends, so that nothing else happens. */
  end(text: string): Promise<void> {
    this.#leaving = true;
    this.cameras.main
      .fadeOut(END_FADE_TIME, ...rgb(SMOKE_BLACK))
      .once(Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.#overlay.showEnd(text));
    return new Promise(() => undefined);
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

  restore(steps: readonly LastingStep[]): void {
    for (const step of steps) {
      switch (step.do) {
        case 'show':
        case 'hide':
          this.show(step.names, step.do === 'show');
          break;
        case 'hint':
          this.hint(step.text, step.action);
          break;
        case 'look':
          this.look(step.character, step.side);
          break;
        case 'pose':
          this.pose(step.character, step.pose);
          break;
        case 'camera':
          this.#follow(this.#findPerson(step.character));
          break;
        case 'walk': {
          const person = this.#findPerson(step.character);
          const end = this.#pathTo(person, step.spot).at(-1) ?? person.position;
          person.moveTo(end, { x: 0, y: 0 });
          break;
        }
        case 'leave':
          this.#findPerson(step.character).figure.setAlpha(0);
          this.#people.delete(step.character);
      }
    }
  }

  get #overlay(): OverlayScene {
    return this.scene.get<OverlayScene>('overlay');
  }

  #follow(person: Person): void {
    this.#followed = person;
    this.cameras.main.startFollow(person.figure, true, 1, 1, 0, CAMERA_ABOVE);
  }

  /** At the bottom, or above the dialogue box when it is there. */
  #showHint(canInteract: boolean): void {
    const hint = this.#hints.current({
      continue: this.#box !== undefined,
      walk: !this.#leaving && this.#story.playerInControl,
      interact: canInteract,
    });
    const isBelow = this.#box !== undefined && this.#box.y > SCREEN_HEIGHT / 2;
    this.#overlay.showHint(hint, isBelow ? this.#box?.y : undefined);
  }

  /** The person or object that Rember can interact with now, if there is one (RF52, RN113). */
  #findTarget(): MarkedTarget | undefined {
    const available = ({ id }: Target) => this.#story.canInteract(id, this.#arrival.room);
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

  #pathTo(person: Person, spot: string): readonly Position[] {
    const goal = centerOf(this.#findSpot(spot));
    const solids = this.#solidsFor(person);
    return findPath(person.position, goal, solids, roomArea(this.#room)).points;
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

  /** Places people and objects. */
  #showPoint(point: RoomPoint): void {
    if (point.type === 'character') {
      this.#addPerson(point.contentId, point);
    } else if (point.type === 'object') {
      const star = { x: centerOf(point).x, y: point.y - STAR_ABOVE_OBJECT };
      this.#objects.push({ id: point.contentId, area: point, star });
    }
  }
}

function rgb(color: string): [number, number, number] {
  const value = colorNumber(color);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
