import { type GameObjects, type Scene, Scenes, type Sound } from 'phaser';
import { assetKey } from '../assets';
import { colorNumber, IVORY, LIGHT_SILVER, SILVER_GRAY, SMOKE_BLACK } from '../colors';
import {
  type Area,
  type LifePart,
  type Position,
  type Room,
  roomArea,
  type Solid,
} from '../rooms/room';
import { Darkness } from './Darkness';
import { FlameGlow } from './FlameGlow';
import { alongLine, gust, heartbeat, random, slitsLeft, sway } from './motion';
import { type Caster, shadowOf } from './shadows';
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

type PartOf<T extends LifePart['type']> = Extract<LifePart, { type: T }>;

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
  /** What can have a shadow. */
  casters: readonly Caster[];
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
  readonly #winds: Wind[];
  readonly #sounds: { goesWith: string; sound: Sound.BaseSound }[];
  readonly #hand: { glow: FlameGlow; darkness: Darkness };
  /** The layers with slits, which beat, and when each one went out. */
  readonly #beating = new Map<string, number | undefined>();

  constructor(scene: Scene, { life: parts, walls, ...size }: LivingRoom, depths: Depths) {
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
    this.#floor = scene.add.graphics().setDepth(depths.floor);
    this.#front = scene.add.graphics().setDepth(depths.front);
    this.#winds = this.#all('wind').map(({ shape }) => new Wind(shape));
    this.#sounds = this.#all('sound').map(({ goesWith, sound }) => ({
      goesWith,
      sound: scene.sound.add(assetKey('sounds', sound), { loop: true, volume: 0 }),
    }));
    for (const { sound } of this.#sounds) sound.play();
    scene.events.once(Scenes.Events.SHUTDOWN, () => {
      for (const { sound } of this.#sounds) sound.destroy();
    });
    for (const { goesWith } of this.#all('slit')) this.#beating.set(goesWith, undefined);
    this.settle();
  }

  /** What is out now went out long ago, such as after opening a saved game (RF61). */
  settle(): void {
    for (const name of this.#beating.keys()) this.#beating.set(name, Number.NEGATIVE_INFINITY);
  }

  /** Runs in every frame. */
  update(time: number, seconds: number, room: Surroundings): void {
    const isOn = ({ goesWith }: LifePart) => goesWith === '' || room.isShowing(goesWith);
    for (const drawing of [this.#floor, this.#front]) drawing.clear();

    this.#blow(time, seconds);
    this.#beat(time, room);
    for (const part of this.#all('current')) if (isOn(part)) this.#drawCurrent(part, time);
    for (const part of this.#all('dial')) this.#drawDial(part, isOn(part), time);
    this.#all('dust').forEach((part, i) => isOn(part) && this.#drawDust(part, i, time));
    for (const { flame, glow } of this.#flames) {
      if (isOn(flame)) this.#drawFlame(flame, glow, time, room.casters);
      else glow.hide();
    }
    this.#drawCarried(room, time);
    for (const { goesWith, sound } of this.#sounds) {
      setVolume(sound, goesWith === '' || room.isShowing(goesWith) ? VOLUME : 0);
    }
  }

  #all<T extends LifePart['type']>(type: T): PartOf<T>[] {
    return this.#parts.filter((part): part is PartOf<T> => part.type === type);
  }

  #blow(time: number, seconds: number): void {
    const strength = gust(time);
    for (const wind of this.#winds) {
      wind.blow(seconds, strength);
      wind.grains.forEach(({ trail }, grain) => {
        const color = colorNumber(grain % 3 === 0 ? SILVER_GRAY : LIGHT_SILVER);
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

  /** The light goes with who carries it, and the rest of the room is dark. */
  #drawCarried({ carried, casters }: Surroundings, time: number): void {
    const { glow, darkness } = this.#hand;
    if (carried === undefined) {
      glow.hide();
      darkness.hide();
      return;
    }

    const { area, floor, isHidden, alpha } = carried;
    const movement = sway(time);
    const middle = { x: area.x + area.width / 2, y: floor.y - 8 };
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
    const color = colorNumber(IVORY);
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
