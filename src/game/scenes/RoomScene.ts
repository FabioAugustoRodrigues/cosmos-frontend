import { Cameras, type GameObjects, Scene, Scenes, Tilemaps } from 'phaser';
import type { Stage } from '../../core/ports/Stage';
import type { HintAction, LastingStep, Line, Side } from '../../core/scenes/script';
import type { Story } from '../../core/scenes/Story';
import { assetKey } from '../assets';
import { colorNumber, IVORY, RUST, SMOKE_BLACK } from '../colors';
import { Controls } from '../Controls';
import { addFilters } from '../filters';
import { type Surroundings, RoomLife } from '../life/RoomLife';
import { type Caster, castersOf } from '../life/shadows';
import { FloorLight } from '../FloorLight';
import { FoundLight } from '../FoundLight';
import { GoalLight } from '../GoalLight';
import { Hints } from '../hints';
import { Person } from '../Person';
import { PieceMotion } from '../PieceMotion';
import { lagAfter } from '../rooms/camera';
import { findPath } from '../rooms/path';
import { Guide, type Way, wayTo } from '../rooms/guide';
import { distanceTo, flashAt, type MarkedTarget } from '../rooms/glints';
import { type Target, targetInReach } from '../rooms/reach';
import { areasAt, placeAround } from '../rooms/placeMap';
import { Reactions } from '../rooms/reactions';
import {
  type Area,
  centerOf,
  doorAt,
  isInside,
  type Position,
  type Room,
  roomArea,
  type RoomFiles,
  type RoomPoint,
} from '../rooms/room';
import { Trail, TRAIL_GAP } from '../rooms/trail';
import { floorInFront, paceAfter, stride, walk, WALK_SPEED } from '../rooms/walking';
import { drawStar, paintGlint, paintStar, STAR_POINT } from '../star';
import { boxArea } from '../dialogue/boxArea';
import type { DialogueScene, DialogueSetup } from './DialogueScene';
import type { MenuClosed, MenuSetup } from './GameMenuScene';
import type { OverlayScene } from './OverlayScene';

/** The place where Rember appears. */
export interface Arrival {
  room: string;
  entrance: string;
}

/** Furniture and people use their position on the floor as depth, always between these two. */
const BEHIND = -1000;
const IN_FRONT = 100_000;

/** How far around the room the drawing continues, in pixels. */
const AROUND = 1200;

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
const STAR_ABOVE_SPOT = 18;

/** The star of what the player has not seen yet, normally and when it flashes (RN126). */
const GLINT_POINT = 3;
const FLASH_POINT = 6;
/** It gets weaker and stronger slowly, from this to 1. */
const GLINT_ALPHA = 0.75;
const GLINT_TIME = 2600;

/** Who goes with Rember is a little faster, to reach him. */
const COMPANION_SPEED = WALK_SPEED * 1.4;
/** Closer than this, they give him room. */
const COMPANION_SPACE = 15;

/** Who walks alone while the player controls Rember goes slower than him. */
const PACE = 0.62;
/** Closer than this, whoever walks from side to side stops, so that Rember can talk to them. */
const STOPS_NEAR = 42;
/** Closer than this, who goes with Rember looks at what he has not seen yet. */
const NOTICES = 90;
/** Closer than this, who stands without work turns to Rember. */
const TURNS_NEAR = 84;
/** How long the stone wheel of a door takes to roll. */
const DOOR_TIME = 420;
const DOOR_VOLUME = 0.35;

/** What the player has to search for only shows its mark after this time, as a help (RN122). */
const SEARCH_TIME = 45_000;
/** How often it makes its sound, how loud, and from how far it is almost silent, in pixels. */
const SEARCH_SOUND_TIME = 5500;
const SEARCH_VOLUMES = { near: 1, far: 0.12, distance: 420 };

/** The files assets/sounds/goal_1.wav and on: the notes of the song, in order (RN97). */
const GOAL_SOUNDS = 6;

/** From the first free place on the floor to the middle of the goal light. */
const FROM_FURNITURE = 5;

/** The files assets/sounds/found_1.wav and on, each one higher than the one before. */
const FOUND_SOUNDS = 8;
/** The sparks go to the middle of the body, from the feet. */
const RECEIVES_AT = 20;
const TOUCH_VOLUME = 0.22;
const MENU_VOLUME = 0.22;
const PENCIL_VOLUME = 0.12;
/** The pencil never sounds the same twice in a row (RN163). */
const PENCIL_RATES = [1, 1.12, 0.92, 1.05];
const POT_VOLUME = 0.2;
/** A pot this wide has the normal sound. The smaller, the higher. */
const NORMAL_POT = 27;
const FLUTE_VOLUME = 0.16;
/** The notes of the scale of the glints, from the note of the file. One after the other. */
const FLUTE_NOTES = [1, 1.189, 1.498, 1.335];
/** With less than this of the way he wanted, he walks against something. */
const PUSHES = 0.6;
const HAPPY = 'happy';
const HAPPY_TIME = 1800;

const REMBER = 'character_rember';
/** The layer of a room without any light. */
const DARK = 'dark';

/** A star on the screen. The small ones are glints. */
interface Mark {
  place: Position;
  point: number;
  isGlint: boolean;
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
  /** Who goes with Rember (RF59). */
  readonly #companions = new Map<Person, Trail>();
  /** Who walks between two places (RF96). */
  readonly #wanderers = new Map<Person, { to: Position; back: Position }>();
  /** Who walks to somewhere without the scene waiting. They do not block the way. */
  readonly #sent = new Set<Person>();
  /** Who carries the flame that lights the room (RF59). */
  #lightBearer: Person | undefined;
  /** Who has a soft light on the floor around them. */
  readonly #shining = new Map<Person, FloorLight>();
  readonly #objects: MarkedTarget[] = [];
  readonly #pieces: GameObjects.Image[] = [];
  /** What makes the shadow of each piece. */
  readonly #casters = new Map<GameObjects.Image, Caster[]>();
  readonly #layers = new Map<string, Tilemaps.TilemapLayerBase>();
  #controls!: Controls;
  #rember!: Person;
  /** Show what Rember can interact with (RN113, RN126). As many as were needed at once. */
  readonly #stars: { drawing: GameObjects.Graphics; look: string }[] = [];
  #goalLight!: GoalLight;
  #foundLight!: FoundLight;
  #life!: RoomLife;
  /** What the camera shows. */
  #followed!: { position: Position };
  /** Where who the camera follows was in the last frame, and how far behind the camera is. */
  #seen: Position = { x: 0, y: 0 };
  #lag: Position = { x: 0, y: 0 };
  /** How fast Rember goes, from 0 to 1, and the last way that the player chose. */
  #pace = 0;
  #heading: Position = { x: 0, y: 1 };
  /** What moves when Rember comes close (RN139). */
  #reactions!: Reactions;
  #pieceMotion!: PieceMotion;
  #notes = 0;
  #scratches = 0;
  readonly #hints = new Hints();
  /** When the player needs to see the way (RF146). */
  readonly #guide = new Guide();
  /** Where the feet were when the dialogue box opened, while there is one. */
  #boxFor: number | undefined;
  #walked = 0;
  #leaving = false;
  /** While the reward of a goal shows, before what it starts (RN121). */
  #rewarding = false;
  /** The spot a scene is waiting for the player to reach. */
  #awaited: { spot: Area; reached: () => void } | undefined;
  /** Since when the player searches for something, and when it made its last sound. */
  #search: { since: number; heard: number } | undefined;
  /** How long this room was played, in milliseconds. It stops with the game menu. */
  #played = 0;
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
    this.#pace = 0;
    this.#rewarding = false;
    this.#awaited = undefined;
    this.#search = undefined;
    this.#guide.forget();
    this.#lightBearer = undefined;
    this.#companions.clear();
    this.#shining.clear();
    this.#wanderers.clear();
    this.#sent.clear();
    this.#people.clear();
    this.#objects.length = 0;
    this.#pieces.length = 0;
    this.#casters.clear();
    this.#stars.length = 0;
    this.#layers.clear();
  }

  preload(): void {
    for (const [name, address] of Object.entries(this.#files.images)) {
      if (!this.textures.exists(name)) this.load.image(name, address);
    }
  }

  create(): void {
    this.#showOutside();
    this.#showLayers();
    for (const { image, name, visible, x, y, width, height } of this.#room.pieces) {
      const piece = this.add
        .image(x + width / 2, y + height, image)
        .setOrigin(0.5, 1)
        .setDepth(y + height)
        .setVisible(visible)
        .setName(name);
      this.#pieces.push(piece);
      this.#casters.set(piece, castersOf({ x, y, width, height }, this.#room.solids));
    }

    for (const point of this.#room.points) this.#showPoint(point);

    this.#reactions = new Reactions(this.#room.pieces);
    this.#pieceMotion = new PieceMotion(this);
    this.#controls = new Controls(this);
    // A key released while the menu was open would count as still pressed.
    this.events.on(Scenes.Events.RESUME, this.#comeBack, this);
    this.events.once(Scenes.Events.SHUTDOWN, () =>
      this.events.off(Scenes.Events.RESUME, this.#comeBack, this),
    );
    this.#life = new RoomLife(this, this.#room, {
      floor: BEHIND / 2 - 1,
      front: IN_FRONT * 1.5,
    });
    this.#goalLight = new GoalLight(this, BEHIND / 2, IN_FRONT * 2);
    this.#foundLight = new FoundLight(this, BEHIND / 2, IN_FRONT * 2);
    this.#rember = this.#addPerson(REMBER, this.#findEntrance());

    this.cameras.main.fadeIn(FADE_TIME, ...rgb(SMOKE_BLACK));
    this.#follow(this.#rember);

    addFilters(this, IN_FRONT * 3);

    this.#entered?.();
    this.#entered = undefined;
    const { room, entrance } = this.#arrival;
    void this.#story.enter(room, this, entrance);
  }

  override update(time: number, milliseconds: number): void {
    const seconds = Math.min(milliseconds / 1000, LONGEST_FRAME);
    for (const person of this.#people.values()) person.figure.live(time, this.#attention(person));
    for (const person of this.#people.values()) this.#walkAlone(person, WALK_SPEED * seconds);
    for (const [person, trail] of this.#companions) this.#accompany(person, trail, seconds);
    for (const [{ figure, position }, light] of this.#shining) light.show(position, figure.alpha);
    this.#life.update(time, seconds, this.#surroundings);
    this.#moveCameraBehind(seconds);

    // Always asked, so that the key that ends a conversation does not start another.
    const interacts = this.#controls.interacts();
    const opensMenu = this.#controls.togglesMenu();
    const opensMap = this.#controls.togglesMap();
    this.#played += milliseconds;
    const targets = this.#findTargets();
    const { position: feet, facing } = this.#rember;
    const target = targetInReach(feet, facing, targets);
    const goal = targets.find(({ id }) => this.#story.isMandatory(id, this.#arrival.room));
    const isHidden = this.#searchFor(goal, this.#played);
    const spot = this.#playerInControl ? this.#awaited?.spot : undefined;
    const marked = goal === undefined || isHidden ? undefined : this.#floorOf(goal);
    this.#goalLight.show(spot === undefined ? marked : centerOf(spot), feet, time);
    // What the scene waits for always has the whole star. The rest shines until it is seen.
    const goalStar = goal === undefined || isHidden ? undefined : goal.star;
    const spotStar = spot && { x: centerOf(spot).x, y: spot.y - STAR_ABOVE_SPOT };
    this.#showStars(
      [
        ...[goalStar, spotStar].flatMap((place) => (place ? [wholeStar(place)] : [])),
        ...this.#findGlints(targets, target, goal, time),
      ],
      time,
    );
    const goalPlace = spotStar ?? goalStar;
    this.#showHint(target !== undefined, milliseconds);
    this.#overlay.showWay(this.#findWay(goalPlace, milliseconds), milliseconds);
    this.#overlay.showObjective(
      this.#playerInControl ? this.#story.objective : undefined,
      milliseconds,
      this.#guide.isLost,
    );
    if (!this.#playerInControl) {
      this.#pace = 0;
      return;
    }

    this.#drawAround(feet);
    if (opensMenu || (opensMap && this.#hasMap)) {
      this.#hints.done(opensMenu ? 'menu' : 'map');
      this.playSound('menu_open', MENU_VOLUME);
      const setup: MenuSetup = {
        opens: opensMenu ? 'ui_objectives' : 'ui_map',
        room: this.#arrival.room,
        feet,
        // The map never tells where to find what has to be searched for (RN122).
        goal: this.#story.searching === undefined ? goalPlace : undefined,
      };
      this.scene.launch('game_menu', setup);
      this.scene.pause();
      return;
    }

    if (target !== undefined && interacts) {
      this.#showStars([], time);
      this.#guide.explores();
      this.#hints.done('interact');
      const left = this.#glinting(targets, goal).filter((other) => other !== target);
      void this.#interact(target, target === goal, left.length);
      return;
    }

    const pressed = this.#controls.direction();
    const wantsToWalk = pressed.x !== 0 || pressed.y !== 0;
    if (wantsToWalk) this.#heading = pressed;
    this.#pace = paceAfter(this.#pace, wantsToWalk, seconds);
    // For a moment after the key is released, he still goes the same way.
    const direction = this.#pace > 0 ? this.#heading : pressed;
    const { position } = this.#rember;
    const solids = this.#solidsFor(this.#rember);
    const next = walk(position, stride(direction, seconds * this.#pace), solids);
    this.#rember.moveTo(next, direction);
    const distance = Math.hypot(next.x - position.x, next.y - position.y);
    this.#walked += distance;
    const isPushing = wantsToWalk && distance < WALK_SPEED * seconds * this.#pace * PUSHES;
    for (const piece of this.#reactions.update(next, isPushing)) this.#react(piece);
    if (this.#walked > LEARNED_TO_WALK) this.#hints.done('walk');

    const passed = this.#room.points.find(
      (point) =>
        point.type === 'spot' &&
        isInside(this.#rember.position, point) &&
        this.#story.canInteract(point.name, this.#arrival.room),
    );
    if (passed?.type === 'spot') {
      void this.#story.interact(passed.name, this.#arrival.room, this);
      return;
    }

    if (this.#awaited !== undefined) {
      if (!isInside(this.#rember.position, this.#awaited.spot)) return;
      const { spot: goalSpot, reached } = this.#awaited;
      this.#awaited = undefined;
      const place = centerOf(goalSpot);
      void this.#reward(place, { x: place.x, y: goalSpot.y - STAR_ABOVE_SPOT }).then(reached);
    } else if (!this.#story.playing) {
      const door = doorAt(this.#rember.position, this.#room.points);
      if (door !== undefined) this.#leaveTo({ room: door.room, entrance: door.entrance });
    }
  }

  say(lines: readonly Line[]): Promise<void> {
    return new Promise((resolve) => {
      const personY = this.#followed.position.y - this.cameras.main.worldView.y;
      const onEnd = () => {
        this.#boxFor = undefined;
        this.#hints.done('continue');
        resolve();
      };
      const onSpeaker = (speaker: string) => {
        // A voice without a body, such as the radio, moves nobody.
        this.#people.get(speaker)?.figure.speak(this.#rember.position);
      };
      const setup: DialogueSetup = { lines, personY, onSpeaker, onEnd };
      this.#boxFor = personY;
      this.scene.get<DialogueScene>('dialogue').keepOpen();
      this.scene.launch('dialogue', setup);
    });
  }

  walk(character: string, spot: string): Promise<void> {
    const person = this.#findPerson(character);
    this.#companions.delete(person);
    return person.walkAlong(this.#pathTo(person, spot));
  }

  place(character: string, spot: string): void {
    const person = this.#findPerson(character);
    this.#companions.delete(person);
    person.appearAt(centerOf(this.#findSpot(spot)));
  }

  follow(character: string): void {
    this.#companions.set(this.#findPerson(character), new Trail());
  }

  light(character: string): void {
    this.#lightBearer = this.#findPerson(character);
  }

  shine(character: string): void {
    this.#shining.set(this.#findPerson(character), new FloorLight(this, BEHIND / 2));
  }

  send(character: string, spot: string, leaves: boolean): void {
    const person = this.#free(character);
    person.pose();
    this.#sent.add(person);
    void person.walkAlong(this.#pathTo(person, spot)).then(async () => {
      if (!leaves) {
        this.#sent.delete(person);
        return;
      }
      await this.#rollDoor(spot, true);
      await this.leave(character);
      await this.#rollDoor(spot, false);
    });
  }

  wander(character: string, spot: string): void {
    const person = this.#free(character);
    this.#wanderers.set(person, { to: centerOf(this.#findSpot(spot)), back: person.position });
  }

  setWind(strength: number): void {
    this.#life.setWind(strength);
  }

  look(character: string, side: Side): void {
    this.#findPerson(character).look(side);
  }

  pose(character: string, pose?: string): void {
    this.#findPerson(character).pose(pose);
  }

  playSound(sound: string, volume = 1, rate = 1): void {
    // The browser only allows sound after the first key.
    if (!this.sound.locked) this.sound.play(assetKey('sounds', sound), { volume, rate });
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

  moveCamera(target: string): Promise<void> {
    const person = this.#people.get(target);
    const { x, y } = person?.figure ?? centerOf(this.#findSpot(target));

    return new Promise((resolve) => {
      this.cameras.main
        .stopFollow()
        .once(Cameras.Scene2D.Events.PAN_COMPLETE, () => {
          if (person === undefined) this.#followed = { position: { x, y } };
          else this.#follow(person);
          resolve();
        })
        .pan(x, y - CAMERA_ABOVE, CAMERA_TIME, 'Sine.easeInOut');
    });
  }

  leave(character: string): Promise<void> {
    const person = this.#findPerson(character);
    const { figure } = person;
    this.#companions.delete(person);
    this.#wanderers.delete(person);

    return new Promise((resolve) => {
      this.tweens.add({
        targets: figure,
        alpha: 0,
        duration: FADE_TIME,
        onComplete: () => {
          this.#people.delete(character);
          this.#sent.delete(person);
          if (person === this.#lightBearer) this.#lightBearer = undefined;
          resolve();
        },
      });
    });
  }

  remove(characters: readonly string[]): void {
    for (const character of characters) this.#remove(character);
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
        case 'camera': {
          const person = this.#people.get(step.target);
          if (person !== undefined) this.#follow(person);
          else {
            const position = centerOf(this.#findSpot(step.target));
            this.#followed = { position };
            this.cameras.main.stopFollow().centerOn(position.x, position.y - CAMERA_ABOVE);
          }
          break;
        }
        case 'place':
          this.place(step.character, step.spot);
          break;
        case 'follow':
          this.follow(step.character);
          break;
        case 'light':
          this.light(step.character);
          break;
        case 'shine':
          this.shine(step.character);
          break;
        case 'wander':
          this.wander(step.character, step.spot);
          break;
        case 'wind':
          this.setWind(step.strength);
          break;
        case 'send':
          if (step.leaves) this.#remove(step.character);
          else this.#free(step.character).appearAt(centerOf(this.#findSpot(step.spot)));
          break;
        case 'walk': {
          const person = this.#findPerson(step.character);
          this.#companions.delete(person);
          const end = this.#pathTo(person, step.spot).at(-1) ?? person.position;
          person.moveTo(end, { x: 0, y: 0 });
          break;
        }
        case 'leave':
          this.#remove(step.character);
          break;
        case 'remove':
          this.remove(step.characters);
      }
    }
    for (const person of this.#companions.keys()) {
      const beside = { x: -TRAIL_GAP, y: 0 };
      person.appearAt(walk(this.#rember.position, beside, this.#room.solids));
    }
    this.#life.settle();
  }

  /** Whoever starts to do something else forgets what they were doing. */
  #free(character: string): Person {
    const person = this.#findPerson(character);
    this.#companions.delete(person);
    this.#wanderers.delete(person);
    return person;
  }

  /** Takes someone out of the room at once. */
  #remove(character: string): void {
    this.#free(character).figure.setAlpha(0);
    this.#people.delete(character);
  }

  /** Walks along the path of the person, if there is one, or to the other end when they wander. */
  #walkAlone(person: Person, distance: number): void {
    const wandering = this.#wanderers.get(person);
    if (wandering === undefined) {
      person.follow(this.#sent.has(person) ? distance * PACE : distance);
      const isStanding = !person.isWalking && !person.isBusy && !this.#companions.has(person);
      // During a scene, only the scene turns people.
      if (this.#playerInControl && isStanding && this.#isNearRember(person, TURNS_NEAR)) {
        person.lookAt(this.#rember.position);
      }
      return;
    }

    const isClose = this.#isNearRember(person, STOPS_NEAR);
    if (!isClose && !person.isWalking) {
      const { to, back } = wandering;
      const path = findPath(person.position, to, this.#room.solids, roomArea(this.#room)).points;
      this.#wanderers.set(person, { to: back, back: to });
      void person.walkAlong(path);
    }
    person.follow(isClose ? 0 : distance * PACE);
    if (isClose) person.lookAt(this.#rember.position);
  }

  #isNearRember(person: Person, distance: number): boolean {
    const { x, y } = this.#rember.position;
    return (
      person !== this.#rember && Math.hypot(person.position.x - x, person.position.y - y) < distance
    );
  }

  /** The door of a house is the piece of furniture with the name of the spot in front of it. */
  #rollDoor(name: string, opens: boolean): Promise<void> {
    const door = this.#pieces.find((piece) => piece.name === name);
    if (door === undefined) return Promise.resolve();

    if (!opens) this.playSound('door_close', DOOR_VOLUME);
    return new Promise((resolve) => {
      this.tweens.add({
        targets: door,
        x: door.x + (opens ? door.width : -door.width),
        duration: DOOR_TIME,
        ease: 'Sine.easeInOut',
        onComplete: () => resolve(),
      });
    });
  }

  get #overlay(): OverlayScene {
    return this.scene.get<OverlayScene>('overlay');
  }

  /** What the life of the room needs to know in this frame (RF96). */
  get #surroundings(): Surroundings {
    const pieces = this.#pieces.filter(({ visible }) => visible);
    const people = [...this.#people.values()].map(({ area, position }) => ({
      ...position,
      width: area.width,
    }));
    const bearer = this.#lightBearer;
    return {
      carried: bearer && {
        ...bearer.flame,
        floor: bearer.position,
        alpha: bearer.figure.alpha,
      },
      isShowing: (name) =>
        this.#layers.get(name)?.visible === true || pieces.some((piece) => piece.name === name),
      setStrength: (name, alpha) => this.#layers.get(name)?.setAlpha(alpha),
      walkers: [...this.#people.values()]
        .filter(({ figure }) => !figure.floats)
        .map((person) => ({ who: person, feet: person.position })),
      listener: this.#rember.position,
      isTalking: this.#boxFor !== undefined,
      casters: [...pieces.flatMap((piece) => this.#casters.get(piece) ?? []), ...people],
    };
  }

  #follow(person: Person): void {
    this.#followed = person;
    this.#lag = { x: 0, y: 0 };
    this.#seen = person.position;
    this.cameras.main.startFollow(person.figure, true, 1, 1, 0, CAMERA_ABOVE);
  }

  /** The camera starts to walk after Rember and stops after him, so that he has weight (RF07). */
  #moveCameraBehind(seconds: number): void {
    const { x, y } = this.#followed.position;
    const moved = { x: x - this.#seen.x, y: y - this.#seen.y };
    this.#seen = { x, y };
    this.#lag = lagAfter(this.#lag, moved, seconds);
    // Whole pixels, so that he does not shake on the screen (RF90).
    this.cameras.main.setFollowOffset(
      Math.round(this.#lag.x),
      CAMERA_ABOVE + Math.round(this.#lag.y),
    );
  }

  /** Goes with Rember, and moves away when he comes too close (RF59). */
  #accompany(person: Person, trail: Trail, seconds: number): void {
    const [from, leader] = [person.position, this.#rember.position];
    const distance = COMPANION_SPEED * seconds;
    const away = { x: from.x - leader.x, y: from.y - leader.y };
    const apart = Math.hypot(away.x, away.y);

    if (apart < COMPANION_SPACE) {
      const side = apart === 0 ? { x: -1, y: 0 } : { x: away.x / apart, y: away.y / apart };
      const move = { x: side.x * distance, y: side.y * distance };
      person.moveTo(walk(from, move, this.#room.solids), { x: 0, y: 0 });
      trail.restart();
      return;
    }
    const { position, direction } = trail.follow(from, leader, distance);
    if (position !== from) person.moveTo(position, direction);
  }

  /** Lets the player hear what they search for. Returns whether it is still without a mark (RN122). */
  #searchFor(goal: MarkedTarget | undefined, time: number): boolean {
    const sound = this.#story.searching;
    if (sound === undefined || goal === undefined) {
      if (sound === undefined) this.#search = undefined;
      return false;
    }

    this.#search ??= { since: time, heard: time - SEARCH_SOUND_TIME / 2 };
    if (time - this.#search.heard >= SEARCH_SOUND_TIME) {
      this.#search.heard = time;
      const { x, y } = this.#rember.position;
      const place = centerOf(goal.area);
      const { near, far, distance } = SEARCH_VOLUMES;
      const part = Math.min(1, Math.hypot(place.x - x, place.y - y) / distance);
      this.playSound(sound, near + (far - near) * part);
    }
    return time - this.#search.since < SEARCH_TIME;
  }

  /** The way to the goal, when the player needs it. Never to what they have to search for (RN122). */
  #findWay(goal: Position | undefined, milliseconds: number): Way | undefined {
    const { objective, searching } = this.#story;
    if (!this.#playerInControl || this.#overlay.isCelebrating) return undefined;
    if (goal === undefined || objective === undefined || searching !== undefined) {
      this.#guide.forget();
      return undefined;
    }

    const { x, y } = this.#rember.position;
    this.#guide.update(objective, Math.hypot(goal.x - x, goal.y - y), milliseconds);
    return this.#guide.shows ? wayTo(goal, { x, y }, this.cameras.main.worldView) : undefined;
  }

  /** At the bottom, or above the dialogue box when it is there. */
  #showHint(canInteract: boolean, milliseconds: number): void {
    const canDo = {
      continue: this.#boxFor !== undefined,
      walk: this.#playerInControl,
      interact: canInteract,
      menu: this.#playerInControl,
      map: this.#playerInControl && this.#hasMap,
    };
    const hint = this.#hints.current(canDo, milliseconds);
    const box = this.#boxFor === undefined ? undefined : boxArea(this.#boxFor, this.scale);
    const isBelow = box !== undefined && box.y > this.scale.height / 2;
    this.#overlay.showHint(hint, isBelow ? box.y : undefined);
  }

  get #hasMap(): boolean {
    const { room } = this.#arrival;
    return placeAround(this.#files.rooms, room, this.#rember.position) !== undefined;
  }

  /** Rember draws each part of the place when he walks there (RN155). */
  #drawAround(feet: Position): void {
    const { placeMap } = this.#room;
    if (placeMap === undefined) return;

    const { room } = this.#arrival;
    const drawn = areasAt(feet, placeMap).filter((area) => this.#story.visit(area, room));
    // Where the game starts, nobody has walked yet, and a sound would have no cause (RN165).
    if (drawn.length === 0 || this.#walked === 0) return;
    this.playSound(
      'map_draw',
      PENCIL_VOLUME,
      PENCIL_RATES[this.#scratches++ % PENCIL_RATES.length],
    );
  }

  get #playerInControl(): boolean {
    return !this.#leaving && !this.#rewarding && this.#story.playerInControl;
  }

  /** The reward comes first, so that its notes and the voices do not mix (RN121). */
  async #interact(target: MarkedTarget, isGoal: boolean, left: number): Promise<void> {
    const { room } = this.#arrival;
    const isNew = !isGoal && this.#story.isNew(target.id, room);
    // The key is answered at once. A goal has its own light and notes.
    if (isGoal) await this.#reward(this.#floorOf(target), target.star);
    else {
      this.playSound('touch', TOUCH_VOLUME);
      void this.#foundLight.touch(target.star);
    }
    await this.#story.interact(target.id, room, this);
    if (isNew) await this.#keep(target.star, left, this.#story.isSecret(target.id, room));
  }

  /** What was seen goes to who is with Rember or, when he is alone, to him (RF145). */
  async #keep(star: Position, left: number, isSecret: boolean): Promise<void> {
    const [companion] = this.#companions.keys();
    const receiver = companion ?? this.#rember;
    const isLast = left === 0 && !isSecret;
    const note = Math.max(1, FOUND_SOUNDS - left);
    this.playSound(isSecret ? 'found_secret' : isLast ? 'found_all' : `found_${note}`);

    const middle = () => ({ x: receiver.figure.x, y: receiver.figure.y - RECEIVES_AT });
    await this.#foundLight.gather(star, middle, isSecret ? RUST : IVORY);
    if (!isLast && !isSecret) return;

    this.#cheer(receiver);
    if (isLast) await this.#foundLight.spread(receiver.position);
  }

  /** Happy for a moment, unless a scene needs another pose. */
  #cheer({ figure }: Person): void {
    if (figure.currentPose !== undefined || !figure.hasPose(HAPPY)) return;
    figure.pose(HAPPY);
    this.time.delayedCall(HAPPY_TIME, () => {
      if (figure.currentPose === HAPPY) figure.pose();
    });
  }

  /** The player completed the objective (RF58, RF141). */
  async #reward(place: Position, star: Position): Promise<void> {
    this.#rewarding = true;
    // Each goal plays the next notes of the song, until the player knows all of it.
    this.playSound(`goal_${(this.#story.completedObjectives.length % GOAL_SOUNDS) + 1}`);
    this.#overlay.completeObjective();
    await this.#goalLight.reward(place, star);
    this.#rewarding = false;
  }

  /** The world answers whoever passes. What a scene hid stays quiet. */
  #react(index: number): void {
    const [piece, image] = [this.#room.pieces[index], this.#pieces[index]];
    if (piece?.reacts === undefined || image?.visible !== true) return;

    if (piece.reacts === 'sings') {
      const rate = FLUTE_NOTES[this.#notes++ % FLUTE_NOTES.length] ?? 1;
      this.playSound('flute_note', FLUTE_VOLUME, rate);
      return;
    }
    this.#pieceMotion.play(image, piece.reacts);
    if (piece.reacts === 'wobbles') {
      this.playSound('pot', POT_VOLUME, Math.sqrt(NORMAL_POT / piece.width));
    }
  }

  /** The menu closed. */
  #comeBack(_scene: unknown, closed?: MenuClosed): void {
    this.input.keyboard?.resetKeys();
    if (closed?.sawMap === true) this.#guide.remind();
  }

  /** Where Rember stands to interact with this. */
  #floorOf({ area: { x, y, width, height } }: MarkedTarget): Position {
    const front = { x: x + width / 2, y: y + height };
    const floor = floorInFront(front, this.#solidsFor(this.#rember));
    // A little further, so that furniture does not hide the light.
    return { x: floor.x, y: floor.y + FROM_FURNITURE };
  }

  /** The optional things not seen yet. The one in reach has the whole star (RN113, RN126). */
  #findGlints(
    targets: readonly MarkedTarget[],
    inReach: MarkedTarget | undefined,
    goal: MarkedTarget | undefined,
    time: number,
  ): Mark[] {
    const isNew = inReach !== undefined && this.#unseen([inReach]).length > 0;
    // In the dark, only the light that the player needs calls them (RN126).
    const isDark = this.#layers.get(DARK)?.visible === true;
    const shining = isDark ? [] : this.#glinting(targets, goal);
    const glints = shining.filter((target) => target !== inReach);
    return [
      ...(isNew ? [wholeStar(inReach.star)] : []),
      ...glints.map(({ id, star }) => {
        const flash = Math.round((FLASH_POINT - GLINT_POINT) * flashAt(time, id));
        return { place: star, point: GLINT_POINT + flash, isGlint: true };
      }),
    ];
  }

  /** Neither what the player has to search for (RN122) nor a secret (RN151) shines from afar. */
  #glinting(targets: readonly MarkedTarget[], goal: MarkedTarget | undefined): MarkedTarget[] {
    const { room } = this.#arrival;
    return this.#unseen(targets).filter(
      (target) => target !== goal && !this.#story.isSecret(target.id, room),
    );
  }

  #unseen(targets: readonly MarkedTarget[]): MarkedTarget[] {
    return targets.filter(({ id }) => this.#story.isNew(id, this.#arrival.room));
  }

  #showStars(marks: readonly Mark[], time: number): void {
    while (this.#stars.length < marks.length) {
      const drawing = drawStar(this, IVORY, SMOKE_BLACK).setDepth(IN_FRONT * 2);
      this.#stars.push({ drawing, look: '' });
    }
    const breath = 0.5 + 0.5 * Math.cos((time / GLINT_TIME) * Math.PI * 2);
    const glintAlpha = GLINT_ALPHA + (1 - GLINT_ALPHA) * breath;

    const { figure, position } = this.#rember;
    const overHead = figure.top - STAR_ABOVE_PERSON;
    this.#stars.forEach((shown, i) => {
      const mark = marks[i];
      shown.drawing.setVisible(mark !== undefined);
      if (mark === undefined) return;

      const { place: star, point, isGlint } = mark;
      const look = `${isGlint} ${point}`;
      if (look !== shown.look) {
        if (isGlint) paintGlint(shown.drawing, point, IVORY);
        else paintStar(shown.drawing, point, IVORY, SMOKE_BLACK);
        shown.look = look;
      }

      // Never over Rember.
      const isOver =
        Math.abs(star.x - figure.x) < STAR_SPACE && star.y > overHead && star.y < position.y;
      shown.drawing
        .setPosition(star.x, isOver ? overHead : star.y)
        .setAlpha(isGlint ? glintAlpha : 1);
    });
  }

  /** The people and objects of the room with something to happen now (RF52). */
  #findTargets(): MarkedTarget[] {
    const available = ({ id }: Target) => this.#story.canInteract(id, this.#arrival.room);
    if (!this.#playerInControl) return [];

    const people = [...this.#people]
      .filter(([, person]) => person !== this.#rember && !this.#sent.has(person))
      .map(([id, { area, figure }]) => ({
        id,
        area,
        star: { x: figure.x, y: figure.top - STAR_ABOVE_PERSON },
      }));
    return [...people, ...this.#objects].filter(available);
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

  /** Everything this person cannot walk through, other people included (RF07, RF59). */
  #solidsFor(person: Person) {
    const others = [...this.#people.values()].filter(
      (other) => other !== person && !this.#companions.has(other) && !this.#sent.has(other),
    );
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

  /**
   * What the eyes of someone follow: Rember. Who goes with him also notices what he has not seen
   * yet, and so shows the player where to look.
   */
  #attention(person: Person): Position {
    if (!this.#companions.has(person) || !this.#playerInControl) return this.#rember.position;

    const { x, y } = person.position;
    const near = this.#unseen(this.#findTargets())
      .map(({ area }) => ({ place: centerOf(area), far: distanceTo(area, { x, y }) }))
      .filter(({ far }) => far < NOTICES)
      .sort((a, b) => a.far - b.far);
    return near[0]?.place ?? this.#rember.position;
  }

  /** The camera never stops at the edge of the room, so what is around it can be seen (RF07). */
  #showOutside(): void {
    const { outside } = this.#room;
    if (outside === undefined) return;

    const { width, height } = this.textures.getFrame(outside);
    const room = roomArea(this.#room);
    // Whole images, so that the drawing continues the one of the room.
    const [left, top] = [Math.ceil(AROUND / width) * width, Math.ceil(AROUND / height) * height];
    this.add
      .tileSprite(-left, -top, left + room.width + AROUND, top + room.height + AROUND, outside)
      .setOrigin(0)
      .setDepth(BEHIND - 1);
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

function wholeStar(place: Position): Mark {
  return { place, point: STAR_POINT, isGlint: false };
}

function rgb(color: string): [number, number, number] {
  const value = colorNumber(color);
  return [value >> 16, (value >> 8) & 255, value & 255];
}
