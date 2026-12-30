import { type GameObjects, type Scene, Scenes, type Sound } from 'phaser';
import { assetKey } from '../assets';
import {
  colorNumber,
  CREAM,
  DARK_BROWN,
  DUST,
  FLAME,
  IVORY,
  LIGHT_DUST,
  LIGHT_SILVER,
  OCHRE,
  PLUM,
  RUST,
  SMOKE_BLACK,
} from '../colors';
import {
  type Area,
  type LifePart,
  type Position,
  type Room,
  roomArea,
  type Solid,
} from '../rooms/room';
import { ColorLoss } from './ColorLoss';
import { Darkness } from './Darkness';
import { FlameGlow } from './FlameGlow';
import { Footprints } from './Footprints';
import {
  alongLine,
  belly,
  brush,
  crossing,
  flap,
  gust,
  heartbeat,
  isBlinking,
  isInShape,
  type Look,
  lookAt,
  peek,
  random,
  slitsLeft,
  squall,
  sway,
  swing,
  twinkle,
  whirlAt,
} from './motion';
import { musicAt, towards } from './music';
import { type Caster, shadowOf } from './shadows';
import { Sky } from './Sky';
import { Steps } from './steps';
import { Wind } from './wind';

/** Between two beats, the light is a little weaker (from 0 to 1). */
const REST_ALPHA = 0.8;

/** One grain of dust for this many pixels. */
const AREA_OF_DUST = 420;
const DUST_ALPHA = 1;

const WIND_ALPHA = 0.95;

/** How long the light takes to go along a line on the floor. */
const CURRENT_TIME = 2200;
const CURRENT_LENGTH = 0.12;

/** The volume of the sounds that never stop, from 0 to 1. */
const VOLUME = 0.35;
const MUSIC_VOLUME = 0.5;

/** How much of a window the people behind it take, and how round its corners are. */
const PASSER = { head: 3, shoulders: 5, corner: 4 };

/** The height of a cloth, and its line of the pattern of the place. */
const CLOTH_HEIGHT = 7;

/** How much a gust that crosses the room adds to the wind. */
const SQUALL_STRENGTH = 0.9;

/** The puffs of steam at once, how long each one lasts and the grains of each one. */
const STEAM = { puffs: 18, time: 3600, grains: 34 };

/** A whirl of dust: its height, its turns in a second and its grains. */
const WHIRL = { height: 34, turns: 1.1, grains: 70 };

/** The dust that a creature throws when it hides: its grains and how long they fly. */
const PUFF = { grains: 26, time: 700 };

/** The dust of each step: its grains, how long they fly and how high they go. */
const STEP_DUST = { grains: 9, time: 620, height: 7 };

/** Quieter than everything else, because it is heard all the time. */
const STEP_VOLUMES = { dust: 0.2, floor: 0.16 };

const PRINT_ALPHA = 0.55;

/** How long the rays of a star are when it shines the most. */
const STAR_RAY = 3;

/** A stronger wind does not tear the large cloth of a mast. */
const FLAG_WIND = 1.8;

type PartOf<T extends LifePart['type']> = LifePart & { type: T };

/** A flame in the hands of someone. */
export interface CarriedFlame {
  area: Area;
  /** Behind the body: only its light is seen. */
  isHidden: boolean;
  /** Where the feet are. */
  floor: Position;
  /** How visible who carries it is, from 0 to 1. */
  alpha: number;
}

/** What the room tells about itself in each frame. */
export interface Surroundings {
  /** Whether this layer or piece is showing. */
  isShowing(name: string): boolean;
  /** How visible this layer is, from 0 to 1. */
  setStrength(name: string, alpha: number): void;
  /** Who leaves marks on the floor. */
  walkers: readonly { who: object; feet: Position }[];
  /** What can have a shadow. */
  casters: readonly Caster[];
  /** Where Rember is, who hears the music. */
  listener: Position;
  isTalking: boolean;
  /** The flame that someone carries, if there is one (RF59). */
  carried?: CarriedFlame | undefined;
}

/** What the life of a room needs to know about it. */
type LivingRoom = Pick<Room, 'life' | 'walls' | 'columns' | 'rows'>;

/** The depths of the drawings of the room. */
export interface Depths {
  /** Over the floor and the walls, and behind the furniture and the people. */
  floor: number;
  /** In front of everything in the room. */
  front: number;
}

/**
 * Moves what is alive in a room: light that beats, a flame and its shadows, dust, wind (RF96). Each
 * part goes with a layer or a piece, and stops with it (RN130).
 */
export class RoomLife {
  readonly #parts: readonly LifePart[];
  readonly #walls: readonly Solid[];
  readonly #floor: GameObjects.Graphics;
  readonly #front: GameObjects.Graphics;
  readonly #flames: { flame: PartOf<'flame'>; glow: FlameGlow }[];
  readonly #cloths: { cloth: PartOf<'cloth'>; drawing: GameObjects.Graphics }[];
  readonly #hangings: { cloth: PartOf<'hanging'>; drawing: GameObjects.Graphics }[];
  readonly #screens: { cloth: PartOf<'screen'>; drawing: GameObjects.Graphics }[];
  readonly #flags: { cloth: PartOf<'flag'>; drawing: GameObjects.Graphics }[];
  readonly #burrowers: Burrower[];
  readonly #winds: Wind[];
  readonly #footprints = new Footprints();
  readonly #steps = new Steps();
  readonly #scene: Scene;
  /** The strength of the wind that the scenes chose. */
  #wind = 1;
  readonly #sounds: { goesWith: string; sound: Sound.BaseSound }[];
  readonly #music: { part: PartOf<'music'>; sound: Sound.BaseSound; strength: number }[];
  readonly #skies: { part: PartOf<'sky'>; sky: Sky }[];
  readonly #colorLoss: ColorLoss;
  readonly #hand: { glow: FlameGlow; darkness: Darkness };
  /** The layers with slits, which beat, and when each one went out. */
  readonly #beating = new Map<string, number | undefined>();

  constructor(scene: Scene, { life: parts, walls, ...size }: LivingRoom, depths: Depths) {
    this.#scene = scene;
    this.#parts = parts;
    this.#walls = walls;
    // Created first, to stay below the shadows of the same depth.
    this.#flames = this.#all('flame').map((flame) => ({
      flame,
      glow: new FlameGlow(scene, depths.floor, depths.front),
    }));
    this.#hand = {
      glow: new FlameGlow(scene, depths.floor, depths.front),
      darkness: new Darkness(scene, roomArea(size), depths.front - 1),
    };
    // In front of the darkness, and behind the stars that shine more.
    this.#skies = this.#all('sky').map((part) => ({
      part,
      sky: new Sky(scene, part.image, part, depths.front - 0.5),
    }));
    this.#colorLoss = new ColorLoss(
      scene,
      this.#skies.map(({ sky }) => sky.shape),
    );
    this.#floor = scene.add.graphics().setDepth(depths.floor);
    this.#front = scene.add.graphics().setDepth(depths.front);
    // People pass in front of a cloth and behind it: its area goes down to the floor.
    this.#cloths = this.#all('cloth').map((cloth) => ({
      cloth,
      drawing: scene.add.graphics().setDepth(cloth.y + cloth.height),
    }));
    this.#hangings = this.#all('hanging').map((cloth) => ({
      cloth,
      drawing: scene.add.graphics().setDepth(cloth.y + cloth.height),
    }));
    this.#screens = this.#all('screen').map((cloth) => ({
      cloth,
      drawing: scene.add.graphics().setDepth(cloth.y + cloth.height),
    }));
    this.#flags = this.#all('flag').map((cloth) => ({
      cloth,
      drawing: scene.add.graphics().setDepth(cloth.y + cloth.height),
    }));
    this.#burrowers = this.#all('burrower').map((place) => ({
      place,
      drawing: scene.add.graphics().setDepth(place.y),
      height: 1,
      hidSince: Number.NEGATIVE_INFINITY,
    }));
    this.#winds = this.#all('wind').map(({ shape }) => new Wind(shape));
    this.#sounds = this.#all('sound').map(({ goesWith, sound }) => ({
      goesWith,
      sound: scene.sound.add(assetKey('sounds', sound), { loop: true, volume: 0 }),
    }));
    // All of it starts together, so that the parts of the same music stay together.
    this.#music = this.#all('music').map((part) => ({
      part,
      sound: scene.sound.add(assetKey('music', part.music), { loop: true, volume: 0 }),
      strength: 0,
    }));
    for (const { sound } of [...this.#sounds, ...this.#music]) sound.play();
    scene.events.once(Scenes.Events.SHUTDOWN, () => {
      for (const { sound } of [...this.#sounds, ...this.#music]) sound.destroy();
    });
    for (const { goesWith } of this.#all('slit')) this.#beating.set(goesWith, undefined);
    this.settle();
  }

  /** What is out now went out long ago, such as after opening a saved game (RF61). */
  settle(): void {
    for (const name of this.#beating.keys()) this.#beating.set(name, Number.NEGATIVE_INFINITY);
  }

  /** The normal wind is 1. */
  setWind(strength: number): void {
    this.#wind = strength;
  }

  /** Runs in every frame. */
  update(time: number, seconds: number, room: Surroundings): void {
    const isOn = ({ goesWith }: LifePart) => goesWith === '' || room.isShowing(goesWith);
    for (const drawing of [this.#floor, this.#front]) drawing.clear();

    this.#mark(seconds, room);
    this.#step(seconds, room);
    this.#blow(time, seconds);
    this.#beat(time, room);
    for (const part of this.#all('current')) if (isOn(part)) this.#drawCurrent(part, time);
    for (const part of this.#all('dial')) this.#drawDial(part, isOn(part), time);
    this.#all('passer').forEach((part, i) => isOn(part) && this.#drawPasser(part, i, time));
    this.#cloths.forEach(({ cloth, drawing }, i) => {
      drawing.clear();
      if (isOn(cloth))
        drawCloth(drawing, cloth, time + i * 730, this.#clothWind(time, cloth, room));
    });
    this.#hangings.forEach(({ cloth, drawing }, i) => {
      drawing.clear();
      if (isOn(cloth))
        drawHanging(drawing, cloth, time + i * 910, this.#clothWind(time, cloth, room), i);
    });
    this.#screens.forEach(({ cloth, drawing }, i) => {
      drawing.clear();
      if (isOn(cloth))
        drawScreen(drawing, cloth, time + i * 410, this.#clothWind(time, cloth, room), i);
    });
    for (const { cloth, drawing } of this.#flags) {
      drawing.clear();
      if (isOn(cloth)) drawFlag(drawing, cloth, time, this.#clothWind(time, cloth, room));
    }
    this.#burrowers.forEach((burrower, i) => {
      burrower.drawing.clear();
      if (isOn(burrower.place)) moveBurrower(burrower, room.listener, time, seconds, i);
    });
    this.#all('steam').forEach((part) => isOn(part) && this.#drawSteam(part, time));
    this.#all('whirl').forEach((part, i) => isOn(part) && this.#drawWhirl(part, i, time));
    this.#all('dust').forEach((part, i) => isOn(part) && this.#drawDust(part, i, time));
    for (const { flame, glow } of this.#flames) {
      if (isOn(flame)) this.#drawFlame(flame, glow, time, room.casters);
      else glow.hide();
    }
    for (const { part, sky } of this.#skies) sky.show(isOn(part));
    this.#all('star').forEach((part, i) => isOn(part) && this.#drawStar(part, i, time));
    this.#drawCarried(room, time);
    if (room.carried) this.#colorLoss.show(lightOf(room.carried));
    else if (this.#all('color_loss').some(isOn)) this.#colorLoss.show();
    else this.#colorLoss.hide();
    for (const { goesWith, sound } of this.#sounds) {
      const isHeard = goesWith === '' || room.isShowing(goesWith);
      // What never stops outside is the wind and what it moves.
      const strength = goesWith === '' ? Math.min(2, this.#wind) : 1;
      setVolume(sound, isHeard ? VOLUME * strength : 0);
    }
    for (const music of this.#music) {
      const wanted = musicAt(room.listener, music.part, room.isTalking);
      music.strength = towards(music.strength, wanted, seconds);
      // It stops at once with what it goes with, such as the power (RN130).
      setVolume(music.sound, isOn(music.part) ? MUSIC_VOLUME * music.strength : 0);
    }
  }

  #all<T extends LifePart['type']>(type: T): PartOf<T>[] {
    return this.#parts.filter((part): part is PartOf<T> => part.type === type);
  }

  /** The wind of this moment, with the gusts that cross the room. */
  #windAt(time: number, x: number): number {
    return (gust(time) + squall(time, x) * SQUALL_STRENGTH) * this.#wind;
  }

  /** The wind on a cloth, which also shakes when someone passes close to it. */
  #clothWind(time: number, { x, y, width, height }: Area, { walkers }: Surroundings): number {
    const [middle, floor] = [x + width / 2, y + height];
    const touches = walkers.map(({ feet }) => brush(Math.hypot(feet.x - middle, feet.y - floor)));
    return this.#windAt(time, x) + Math.max(0, ...touches);
  }

  /** The wind plays with the dust: a thin column that turns, opens at the top and falls apart. */
  #drawWhirl({ x, y, width, height }: PartOf<'whirl'>, place: number, time: number): void {
    const part = whirlAt(time, place);
    if (part === undefined) return;

    // It is born and dies little by little.
    const strength = Math.min(1, Math.sin(part * Math.PI) * 2.5);
    const middle = x + part * width;
    const floor = y + height * (0.5 + 0.4 * Math.sin(part * 7 + place * 2));
    for (let i = 0; i < WHIRL.grains; i++) {
      const up = random(place * 50 + i);
      const angle = (time / 1000) * WHIRL.turns * Math.PI * 2 * (1.6 - up) + random(i + 0.5) * 6.3;
      const wide = (2 + up * 9) * strength;
      const lean = Math.sin(time / 500 + up * 3) * up * 4;
      const color = colorNumber(Math.sin(angle) > 0 ? LIGHT_DUST : DUST);
      dot(
        this.#front,
        middle + lean + Math.cos(angle) * wide,
        floor - up * WHIRL.height * strength + Math.sin(angle) * wide * 0.35,
        color,
        strength * (1 - up * 0.6),
      );
    }
  }

  /** Whoever walks on dust leaves marks. */
  #mark(seconds: number, { walkers }: Surroundings): void {
    const floors = this.#all('soft_floor');
    if (floors.length === 0) return;

    this.#footprints.update(seconds * 1000, this.#wind, walkers);
    for (const { x, y, strength, age } of this.#footprints.all) {
      if (!floors.some(({ shape }) => isInShape({ x, y }, shape))) continue;
      this.#floor.fillStyle(colorNumber(SMOKE_BLACK), PRINT_ALPHA * Math.min(1, strength * 1.5));
      this.#floor.fillRect(Math.round(x) - 1, Math.round(y), 3, 2);
      if (age < STEP_DUST.time) this.#drawStepDust({ x, y }, age / STEP_DUST.time);
    }
  }

  /** The foot throws a few grains, and the wind takes them. */
  #drawStepDust({ x, y }: Position, part: number): void {
    for (let i = 0; i < STEP_DUST.grains; i++) {
      const own = (n: number) => random(x * 3 + y * 7 + i + n);
      const side = (own(0) - 0.5) * 7 * (0.4 + part) + part * 6 * this.#wind;
      const up = Math.sin(part * Math.PI * 0.8) * STEP_DUST.height * (0.3 + own(0.5));
      this.#floor.fillStyle(colorNumber(LIGHT_DUST), (1 - part) * 0.9);
      const size = i % 3 === 0 && part < 0.6 ? 2 : 1;
      this.#floor.fillRect(Math.round(x + side), Math.round(y - up), size, size);
    }
  }

  /** Rember hears his own steps, on dust or on the floor of a house (RN139). */
  #step(seconds: number, { listener }: Surroundings): void {
    const step = this.#steps.update(seconds * 1000, listener);
    // The browser only allows sound after the first key.
    if (step === undefined || this.#scene.sound.locked) return;

    const isSoft = this.#all('soft_floor').some(({ shape }) => isInShape(listener, shape));
    const floor = isSoft ? 'dust' : 'floor';
    this.#scene.sound.play(assetKey('sounds', `step_${floor}_${step.sound}`), {
      volume: STEP_VOLUMES[floor] * step.strength,
      rate: step.rate,
    });
  }

  /** Goes up, opens and leans with the wind. */
  #drawSteam({ x, y, width, height }: PartOf<'steam'>, time: number): void {
    for (let puff = 0; puff < STEAM.puffs; puff++) {
      const moment = time / STEAM.time + puff / STEAM.puffs;
      const [turn, up] = [Math.floor(moment), moment % 1];
      const own = (n: number) => random(turn * 31 + puff * 7 + n);
      const lean = up ** 1.6 * width * 0.6 * this.#windAt(time, x);
      const middle = x + width * (0.2 + own(0) * 0.2) + lean;
      const size = 2 + up * 9;
      const color = colorNumber(up < 0.4 ? CREAM : LIGHT_SILVER);
      for (let i = 0; i < STEAM.grains * (1 - up * 0.5); i++) {
        const [angle, far] = [random(puff * 50 + i) * Math.PI * 2, random(puff * 90 + i + 0.5)];
        dot(
          this.#front,
          middle + Math.cos(angle + up * 2) * far * size * 1.4,
          y + height * (1 - up) + Math.sin(angle + up * 2) * far * size * 0.8,
          color,
          (1 - up) * 0.75,
        );
      }
    }
  }

  #blow(time: number, seconds: number): void {
    for (const wind of this.#winds) {
      wind.blow(seconds, (x) => this.#windAt(time, x));
      wind.grains.forEach(({ trail }, grain) => {
        const color = colorNumber(grain % 3 === 0 ? DUST : LIGHT_DUST);
        const strength = Math.min(1, this.#windAt(time, trail[0]?.x ?? 0));
        trail.forEach(({ x, y }, i) => {
          const alpha = WIND_ALPHA * strength * (1 - i / trail.length);
          dot(this.#floor, x, y, color, alpha);
        });
      });
    }
  }

  /** The light beats. When it goes out, the slits die one by one, from the top to the floor. */
  #beat(time: number, room: Surroundings): void {
    for (const [name, outSince] of this.#beating) {
      if (room.isShowing(name)) {
        room.setStrength(name, REST_ALPHA + (1 - REST_ALPHA) * Math.min(1, heartbeat(time)));
        this.#beating.set(name, undefined);
        continue;
      }

      const since = outSince ?? time;
      this.#beating.set(name, since);
      const slits = this.#all('slit').filter(({ goesWith }) => goesWith === name);
      const left = slitsLeft(time - since, slits.length);
      this.#front.fillStyle(colorNumber(IVORY), 0.9);
      for (const { x, y, width, height } of left === 0 ? [] : slits.slice(-left)) {
        this.#front.fillRect(x, y, width, height);
      }
    }
  }

  /** A light that goes along the line with each beat. */
  #drawCurrent({ shape }: PartOf<'current'>, time: number): void {
    const head = ((time / CURRENT_TIME) % 1) * (1 + CURRENT_LENGTH);
    const dots = 24;
    for (let i = 0; i < dots; i++) {
      const part = head - (i / dots) * CURRENT_LENGTH;
      if (part < 0 || part > 1) continue;
      const { x, y } = alongLine(shape, part);
      this.#floor.fillStyle(colorNumber(IVORY), 0.8 * (1 - i / dots));
      this.#floor.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4);
    }
  }

  /** A star that grows for a moment, with four rays. */
  #drawStar({ x, y }: PartOf<'star'>, place: number, time: number): void {
    const strength = twinkle(time, place);
    const ray = Math.round(STAR_RAY * strength);
    if (ray === 0) return;
    this.#front.fillStyle(colorNumber(IVORY), strength);
    this.#front.fillRect(x - ray, y, ray * 2 + 1, 1).fillRect(x, y - ray, 1, ray * 2 + 1);
  }

  /** The needle looks for a station. Without power, it lies on the left. */
  #drawDial({ x, y, width, height }: PartOf<'dial'>, isOn: boolean, time: number): void {
    const shake = sway(time * 2.3) * 0.5 + sway(time * 7) * 0.25;
    const angle = -Math.PI / 2 + (isOn ? shake * 1.5 : -1.2);
    const [middle, bottom] = [x + width / 2 - 0.5, y + height - 1];
    for (let far = 0; far < height; far++) {
      const place = { x: middle + Math.cos(angle) * far, y: bottom + Math.sin(angle) * far };
      dot(this.#floor, place.x, place.y, colorNumber(SMOKE_BLACK), 1);
    }
  }

  /** Grains that shine a little when they cross the light. */
  #drawDust({ x, y, width, height }: PartOf<'dust'>, place: number, time: number): void {
    const seconds = time / 1000;
    const total = Math.round((width * height) / AREA_OF_DUST);
    for (let i = 0; i < total; i++) {
      const own = (n: number) => random(place * 1000 + i * 7 + n);
      // Each one goes up slowly and appears again below.
      const up = (own(1) + (seconds * (2 + own(2) * 5)) / height) % 1;
      const across = own(3) + Math.sin(seconds * (0.2 + own(4) * 0.4) + own(5) * 6) * 0.06;
      if (across < 0 || across > 1) continue;
      const shine = 0.6 + 0.4 * Math.sin(seconds * (0.7 + own(6)) + own(7) * 6);
      const inLight = Math.sin(across * Math.PI) * Math.sin(up * Math.PI);
      dot(
        this.#front,
        x + across * width,
        y + (1 - up) * height,
        colorNumber(IVORY),
        DUST_ALPHA * shine * inLight,
      );
    }
  }

  /** The shadow of someone who walks behind a window with light. */
  #drawPasser({ x, y, width, height }: PartOf<'passer'>, place: number, time: number): void {
    const part = crossing(time, place);
    if (part === undefined) return;

    const { head, shoulders, corner } = PASSER;
    const middle = Math.round(x - shoulders + part * (width + shoulders * 2));
    this.#floor.fillStyle(colorNumber(DARK_BROWN), 0.8);
    for (let row = 3; row < height; row++) {
      const half = row < 9 ? head - (row === 3 || row === 8 ? 1 : 0) : shoulders;
      // The glass has its corners cut.
      const cut = Math.max(0, corner - row, row - (height - 1 - corner));
      const [left, right] = [
        Math.max(x + cut, middle - half),
        Math.min(x + width - cut, middle + half),
      ];
      if (right > left) this.#floor.fillRect(left, y + row, right - left, 1);
    }
  }

  /** The light goes with who carries it, and the rest of the room is dark. */
  #drawCarried({ carried, casters }: Surroundings, time: number): void {
    const { glow, darkness } = this.#hand;
    if (carried === undefined) {
      glow.hide();
      darkness.hide();
      return;
    }

    const { area, floor, isHidden, alpha } = carried;
    const middle = lightOf(carried);
    const movement = sway(time);
    glow.show(middle, area.height * alpha, strengthAt(time));
    darkness.show(middle);
    this.#drawShadows(floor, movement, casters);
    if (!isHidden && alpha === 1) this.#drawFire(area, movement, time);
  }

  #drawFlame(
    flame: PartOf<'flame'>,
    glow: FlameGlow,
    time: number,
    casters: readonly Caster[],
  ): void {
    const { x, y, width, height } = flame;
    const movement = sway(time);
    const middle = x + width / 2;
    const bottom = y + height;

    // The floor below the flame: what it stands on is the closest thing under it.
    const below = casters.filter((c) => isUnder(c, middle, bottom));
    const light = { x: middle, y: Math.max(bottom, ...below.map((c) => c.y)) };
    glow.show({ x: middle + movement * 3, y: bottom - 4 }, height, strengthAt(time));
    this.#drawShadows(
      light,
      movement,
      casters.filter((c) => !below.includes(c)),
    );
    this.#drawFire(flame, movement, time);
  }

  #drawShadows(light: Position, movement: number, casters: readonly Caster[]): void {
    for (const caster of casters) {
      const shadow = shadowOf(caster, light, movement, this.#walls);
      if (shadow === undefined) continue;
      this.#floor.fillStyle(colorNumber(SMOKE_BLACK), shadow.alpha);
      this.#floor.beginPath();
      shadow.corners.forEach(({ x: cornerX, y: cornerY }, i) => {
        if (i === 0) this.#floor.moveTo(cornerX, cornerY);
        else this.#floor.lineTo(cornerX, cornerY);
      });
      this.#floor.closePath().fillPath();
    }
  }

  /** Row by row, from the wick up. The higher, the more it moves. */
  #drawFire({ x, y, width, height }: Area, movement: number, time: number): void {
    const color = colorNumber(FLAME);
    const tall = height + Math.round((sway(time * 1.3 + 500) + 0.4) * 1.5);
    for (let row = 0; row < tall; row++) {
      const part = row / tall;
      const side = Math.round(movement * 2.2 * part ** 1.5);
      const wide = part < 0.15 ? width - 2 : part < 0.55 ? width : part < 0.85 ? width - 2 : 1;
      const left = x + side + Math.floor((width - wide) / 2);
      const top = y + height - 1 - row;
      this.#front.fillStyle(color, 0.7).fillRect(left, top, wide, 1);
      if (part >= 0.15 && part < 0.55)
        this.#front.fillStyle(color, 1).fillRect(left + 1, top, 2, 1);
    }
  }
}

/** Where the light of a carried flame falls. */
function lightOf({ area, floor }: CarriedFlame): Position {
  return { x: area.x + area.width / 2, y: floor.y - 8 };
}

/** Each cloth of a clothes line and the line of its pattern. The colors repeat. */
const CLOTH_COLORS = [
  { cloth: RUST, line: CREAM },
  { cloth: OCHRE, line: CREAM },
  { cloth: CREAM, line: RUST },
  { cloth: PLUM, line: CREAM },
] as const;

function clothColors(place: number): (typeof CLOTH_COLORS)[number] {
  return CLOTH_COLORS[place % CLOTH_COLORS.length] ?? CLOTH_COLORS[0];
}

/** Tied to the left, and loose in the wind. */
function drawCloth(
  drawing: GameObjects.Graphics,
  { x, y, width }: Area,
  time: number,
  strength: number,
): void {
  for (let i = 0; i < width; i++) {
    const top = Math.round(y + flap(time, i / width, strength) + (i / width) * 2);
    drawing.fillStyle(colorNumber(RUST), 1).fillRect(x + i, top, 1, CLOTH_HEIGHT);
    const wave = Math.round(Math.sin(i * 1.1) * 1.2);
    drawing.fillStyle(colorNumber(CREAM), 1).fillRect(x + i, top + 3 + wave, 1, 1);
  }
}

/** A cloth tied by its top side, with the lines of the pattern of the place. */
function drawHanging(
  drawing: GameObjects.Graphics,
  { x, y, width, height }: Area,
  time: number,
  strength: number,
  place: number,
): void {
  const { cloth, line } = clothColors(place);
  // The rest of the area is the way from the cloth to the floor.
  const tall = Math.round(height * 0.6);
  for (let row = 0; row < tall; row++) {
    const side = Math.round(swing(time, row / tall, strength));
    drawing.fillStyle(colorNumber(SMOKE_BLACK), 1).fillRect(x + side - 1, y + row, width + 2, 1);
    const isLine = row % 9 === 5;
    drawing.fillStyle(colorNumber(isLine ? line : cloth), 1);
    drawing.fillRect(x + side, y + row, width, 1);
    // A fold that goes with the wind.
    const fold = Math.round((Math.sin(time / 600 + row / 7 + place) + 1) * 0.35 * width);
    drawing.fillStyle(colorNumber(DARK_BROWN), 0.3).fillRect(x + side + fold, y + row, 3, 1);
  }
  const side = Math.round(swing(time, 1, strength));
  drawing.fillStyle(colorNumber(SMOKE_BLACK), 1).fillRect(x + side - 1, y + tall, width + 2, 1);
}

/** A cloth tied to a post on each side, which holds the dust and fills with the wind. */
/**
 * A large cloth on a mast, tied by its left side, with a light patch sewn by hand. The rest of the
 * area is the way from the cloth to the floor.
 */
function drawFlag(
  drawing: GameObjects.Graphics,
  { x, y, width, height }: Area,
  time: number,
  strength: number,
): void {
  const tall = Math.round(height * 0.32);
  const patch = { left: Math.round(width * 0.4), top: Math.round(tall * 0.3), side: 14 };
  const wind = Math.min(FLAG_WIND, strength);
  for (let i = 0; i < width; i++) {
    const part = i / width;
    const up = Math.round(flap(time * 0.55, part, wind) * 1.6 + part * 2);
    const next = Math.round(flap(time * 0.55, part + 0.06, wind) * 1.6 + (part + 0.06) * 2);
    const top = y + up;
    const isEnd = i === width - 1;
    // The old tip is a little torn.
    const bottom = top + tall - (i > width - 6 && i % 3 === 0 ? 3 : 0);
    drawing.fillStyle(colorNumber(SMOKE_BLACK), 1).fillRect(x + i, top - 1, 1, bottom - top + 2);
    if (isEnd) continue;

    drawing.fillStyle(colorNumber(RUST), 1).fillRect(x + i, top, 1, bottom - top);
    const wave = Math.round(Math.sin(i * 0.55) * 2);
    drawing.fillStyle(colorNumber(CREAM), 0.9);
    drawing.fillRect(x + i, top + 5 + wave, 1, 1).fillRect(x + i, top + tall - 7 + wave, 1, 1);
    const inPatch = i - patch.left;
    if (inPatch >= 0 && inPatch < patch.side) {
      const isSeam = inPatch === 0 || inPatch === patch.side - 1;
      drawing.fillStyle(colorNumber(CREAM), 1).fillRect(x + i, top + patch.top, 1, patch.side);
      drawing.fillStyle(colorNumber(DARK_BROWN), 1);
      for (let j = 0; j < patch.side; j++) {
        const isEdge = isSeam || j === 0 || j === patch.side - 1;
        if (isEdge && (inPatch + j) % 3 !== 0) drawing.fillRect(x + i, top + patch.top + j, 1, 1);
      }
    }
    // Where the cloth goes down, it turns away from the light.
    const shade = next > up ? 0.28 : next < up ? 0 : 0.12;
    drawing.fillStyle(colorNumber(SMOKE_BLACK), shade).fillRect(x + i, top, 1, bottom - top);
  }
}

function drawScreen(
  drawing: GameObjects.Graphics,
  { x, y, width, height }: Area,
  time: number,
  strength: number,
  place: number,
): void {
  // The posts of the same line have different cloths, with more rust than the rest.
  const { cloth, line } = clothColors(place % 3 === 0 ? 0 : place);
  const tall = Math.round(height * 0.7);
  for (let i = 0; i < width; i++) {
    const part = (i + 0.5) / width;
    const full = belly(time, part, strength);
    const top = y + Math.round(3 * Math.sin(part * Math.PI));
    const bottom = y + tall - Math.round(full * 0.6);
    drawing.fillStyle(colorNumber(cloth), 1).fillRect(x + i, top, 1, bottom - top);
    // The wind comes from the left, so the light side is there, and the fold goes with it.
    drawing.fillStyle(colorNumber(SMOKE_BLACK), 0.12 + part * 0.3 - Math.min(0.1, full * 0.02));
    drawing.fillRect(x + i, top, 1, bottom - top).fillRect(x + i, bottom - 1, 1, 1);
    const wave = Math.round(Math.sin(i * 0.8 + full * 0.4) * 1.5);
    drawing.fillStyle(colorNumber(line), 0.8);
    drawing.fillRect(x + i, top + 6 + wave, 1, 1).fillRect(x + i, top + 10 + wave, 1, 1);
  }
}

/** A creature of the dust: how much of it is out, and when it hid. */
interface Burrower {
  place: PartOf<'burrower'>;
  drawing: GameObjects.Graphics;
  height: number;
  hidSince: number;
}

function moveBurrower(
  burrower: Burrower,
  rember: Position,
  time: number,
  seconds: number,
  seed: number,
): void {
  const { place, drawing, height } = burrower;
  const distance = Math.hypot(rember.x - place.x, rember.y - place.y);
  burrower.height = peek(height, distance, seconds);
  if (height === 1 && burrower.height < 1) burrower.hidSince = time;

  const own = time + seed * 1700;
  // It goes a little down and up while it looks, as who is not sure.
  const out = burrower.height * (0.86 + 0.14 * sway(own * 0.6));
  if (out > 0.05) drawBurrower(drawing, place, out, own, lookAt(place, rember));
  const since = (time - burrower.hidSince) / PUFF.time;
  if (since < 1) drawPuff(drawing, place, since);
}

/** Half the width and half the height of a creature of the dust. */
const BODY = { x: 9, y: 8 };

/** Round, with a crest that bends with the wind. The dust covers the rest of it. */
function drawBurrower(
  drawing: GameObjects.Graphics,
  { x, y }: Position,
  out: number,
  time: number,
  look: Look,
): void {
  const middle = y + 9 - Math.round(out * 18);
  const row = (left: number, top: number, width: number, color: string, alpha = 1) => {
    if (top <= y + 1) drawing.fillStyle(colorNumber(color), alpha).fillRect(left, top, width, 1);
  };
  const halfAt = (top: number, size: number) =>
    top > middle
      ? BODY.x + size
      : (BODY.x + size) * Math.sqrt(1 - ((top - middle) / (BODY.y + size)) ** 2);

  drawing.fillStyle(colorNumber(SMOKE_BLACK), 0.45).fillEllipse(x + 0.5, y + 1, 26, 7);
  for (let top = middle - BODY.y - 1; top <= y + 1; top++) {
    const wide = Math.round(halfAt(top, 1));
    row(x - wide, top, wide * 2 + 1, SMOKE_BLACK, 0.8);
    if (top < middle - BODY.y) continue;
    const half = Math.round(halfAt(top, 0));
    row(x - half, top, half * 2 + 1, DUST);
    row(x - half, top, half * 2 + 1, IVORY, 0.16);
    if (top < middle - 1) row(x - half, top, half + 2, LIGHT_DUST);
  }
  const bend = 6 + Math.round(sway(time * 1.4));
  for (let i = 0; i < bend; i++) {
    const top = middle - BODY.y - 3 + Math.floor((i * i) / 9);
    row(x - 1 + i, top, 1, LIGHT_DUST);
    row(x - 1 + i, top + 1, 1, DUST);
  }

  const side = look === 'left' ? -1 : look === 'right' ? 1 : 0;
  for (const eye of [x - 5 + side, x + 3 + side]) {
    if (isBlinking(time)) {
      row(eye, middle + 2, 4, SMOKE_BLACK);
      continue;
    }
    for (let i = -1; i < 4; i++)
      row(
        i === -1 || i === 3 ? eye + 1 : eye,
        middle + i,
        i === -1 || i === 3 ? 2 : 4,
        SMOKE_BLACK,
      );
    row(eye + 1, middle, 2, IVORY);
    row(eye + 1, middle + 1, 1, IVORY);
  }
  row(x + side - 1, middle + 4, 1, SMOKE_BLACK, 0.7);
  row(x + side + 1, middle + 4, 1, SMOKE_BLACK, 0.7);
  row(x + side, middle + 5, 1, SMOKE_BLACK, 0.7);
  row(x - 8 + side, middle + 4, 2, RUST);
  row(x + 7 + side, middle + 4, 2, RUST);
  // The dust around its body.
  for (let i = -13; i <= 13; i++) {
    if (random(i + x) < 0.75)
      dot(drawing, x + i, y + 1 + random(i + y) * 2, colorNumber(DUST), 0.6);
  }
}

/** The dust goes up, opens to the right and falls. */
function drawPuff(drawing: GameObjects.Graphics, { x, y }: Position, part: number): void {
  for (let i = 0; i < PUFF.grains; i++) {
    const side = (random(i) - 0.4) * 34 * part ** 0.6;
    const up = Math.sin(part * Math.PI * 0.8) * (4 + random(i + 0.5) * 12);
    dot(drawing, x + side, y - up, colorNumber(i % 2 ? LIGHT_DUST : DUST), 1 - part);
  }
}

/** How strong the light of a flame is, from -1 to 1. */
function strengthAt(time: number): number {
  return (sway(time) + sway(time * 1.7 + 900)) / 2;
}

function isUnder({ x, y, width }: Caster, middle: number, bottom: number): boolean {
  return Math.abs(x - middle) < width / 2 && y >= bottom && y < bottom + 50;
}

function dot(
  drawing: GameObjects.Graphics,
  x: number,
  y: number,
  color: number,
  alpha: number,
): void {
  // Whole pixels keep the art sharp (RF90).
  drawing.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), 1, 1);
}

/** Phaser has one class of sound for each way to play it, and all of them have a volume. */
function setVolume(sound: Sound.BaseSound, volume: number): void {
  if ('volume' in sound && sound.volume !== volume) sound.volume = volume;
}
