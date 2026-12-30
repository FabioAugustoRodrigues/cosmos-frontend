import type { Position } from '../rooms/room.ts';

/** How the things of a room move with the time, in milliseconds. Nothing here draws (RN130). */

/** Two beats and a rest, like a heart. */
const BEAT_TIME = 2200;
const BEATS = [
  { at: 0.08, strength: 1 },
  { at: 0.24, strength: 0.6 },
];
const BEAT_LENGTH = 0.07;

/** After the light goes out, the slits stay a moment and then die one by one. */
const FIRST_SLIT = 180;
const SLIT_TIME = 100;

const BREATH_TIME = 3800;
/** Breathing in, holding, breathing out and resting: the drawing of each part. */
const BREATH = [0, 1, 2, 2, 2, 1, 0, 0, 0];

const BLINK_EVERY = 3700;
const BLINK_TIME = 140;

/** Closer than this, to the left or to the right, someone looks straight ahead. */
const AHEAD = 14;

/** From 0, at rest, to 1, in the strongest beat. */
export function heartbeat(time: number): number {
  const moment = (time / BEAT_TIME) % 1;
  return BEATS.reduce(
    (sum, { at, strength }) => sum + strength * Math.exp(-(((moment - at) / BEAT_LENGTH) ** 2)),
    0,
  );
}

/** How many slits still shine, this long after the light went out. */
export function slitsLeft(elapsed: number, total: number): number {
  const dead = Math.max(0, Math.floor((elapsed - FIRST_SLIT) / SLIT_TIME) + 1);
  return Math.max(0, total - dead);
}

/** The movement of a flame, from -1 to 1. Without a rhythm that the eye can follow. */
export function sway(time: number): number {
  const seconds = time / 1000;
  return (
    0.5 * Math.sin(seconds * 2.1) +
    0.3 * Math.sin(seconds * 5.3 + 1.7) +
    0.2 * Math.sin(seconds * 11.9 + 0.4)
  );
}

/** The wind, from 0.4 to 1: gusts that come and go. */
export function gust(time: number): number {
  const seconds = time / 1000;
  return 0.7 + 0.18 * Math.sin(seconds * 0.5) + 0.12 * Math.sin(seconds * 1.3 + 2);
}

/** The row of the drawing of someone who breathes. */
export function breathAt(time: number): number {
  const part = Math.floor(((time / BREATH_TIME) % 1) * BREATH.length);
  return BREATH[part] ?? 0;
}

/** Whether the eyes are closed. Not always after the same time, and sometimes twice. */
export function isBlinking(time: number): boolean {
  const turn = Math.floor(time / BLINK_EVERY);
  const late = random(turn) * (BLINK_EVERY - BLINK_TIME * 4);
  const since = (time % BLINK_EVERY) - late;
  const again = random(turn + 0.5) < 0.25 ? BLINK_TIME * 2 : 0;
  return isDuring(since) || (again > 0 && isDuring(since - again));
}

export type Look = 'left' | 'front' | 'right';

/** Where the eyes turn to follow something. */
export function lookAt(from: Position, to: Position): Look {
  const distance = to.x - from.x;
  if (Math.abs(distance) < AHEAD) return 'front';
  return distance < 0 ? 'left' : 'right';
}

/** Always the same number, from 0 to 1, for the same seed. */
export function random(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** How far up or down a cloth is in the wind, at this part of its length. It moves more at the tip. */
export function flap(time: number, part: number, strength: number): number {
  const seconds = time / 1000;
  const wave = Math.sin(seconds * 7 - part * 5) + 0.4 * Math.sin(seconds * 11.3 - part * 8 + 1);
  return wave * part * strength * 2.4;
}

/** A strong gust that crosses the room from the left: its speed, its size and the space between two. */
const SQUALL = { speed: 0.36, width: 300, every: 3400 };

/** How strong the gust that crosses the room is in this place, from 0 to 1. */
export function squall(time: number, x: number): number {
  const front = (time * SQUALL.speed) % SQUALL.every;
  const behind = front - x;
  if (behind <= 0 || behind >= SQUALL.width) return 0;
  return Math.sin((behind / SQUALL.width) * Math.PI);
}

/** How far to the right a cloth that hangs goes, at this part of its height, from 0 to 1. */
export function swing(time: number, part: number, strength: number): number {
  const seconds = time / 1000;
  const wave = Math.sin(seconds * 2.6 - part * 3) + 0.4 * Math.sin(seconds * 6.1 - part * 5);
  return part * strength * (5 + 3 * wave);
}

/** Someone crosses a room in this time, and only sometimes. */
const CROSSING_TIME = 5200;
const CROSSING_CHANCE = 0.22;

/** Where someone is behind a window, from 0 to 1, or nothing when nobody passes. */
export function crossing(time: number, seed: number): number | undefined {
  const moment = time / CROSSING_TIME + random(seed);
  const turn = Math.floor(moment);
  if (random(turn * 13 + seed * 7) > CROSSING_CHANCE) return undefined;
  const part = moment - turn;
  return random(turn + seed) < 0.5 ? part : 1 - part;
}

/** How much a cloth tied on both sides is full of wind, at this part of its width. It never turns back. */
export function belly(time: number, part: number, strength: number): number {
  const wave = Math.sin((time / 1000) * 3.4 - part * 4) + 0.5 * Math.sin((time / 1000) * 7.9);
  return Math.sin(part * Math.PI) * strength * (2.4 + wave);
}

/** Closer than this a creature of the dust hides, and it only comes back when Rember is far. */
const HIDES_AT = 50;
const COMES_BACK_AT = 78;
/** How much of its body it shows or hides in one second. */
const COMING_OUT = 0.7;
const HIDING = 6;

/** How much of a creature is out of the dust, from 0 to 1, after these seconds. */
export function peek(height: number, distance: number, seconds: number): number {
  if (distance < HIDES_AT) return Math.max(0, height - HIDING * seconds);
  // In between, whoever was hidden stays hidden.
  if (distance < COMES_BACK_AT && height === 0) return 0;
  return Math.min(1, height + COMING_OUT * seconds);
}

/** A small whirl of dust crosses its place in this time, and then the dust rests. */
const WHIRL_TIME = 7000;
const WHIRL_EVERY = 19_000;

/** Where the whirl is, from 0 at the left to 1 at the right, or nothing while the dust rests. */
export function whirlAt(time: number, seed: number): number | undefined {
  const moment = (time + random(seed) * WHIRL_EVERY) % WHIRL_EVERY;
  return moment < WHIRL_TIME ? moment / WHIRL_TIME : undefined;
}

/** How much a cloth shakes when someone passes this far from it, in pixels: from 0 to 1. */
export function brush(distance: number): number {
  return Math.max(0, 1 - distance / 34);
}

export function isInShape({ x, y }: Position, corners: readonly Position[]): boolean {
  let inside = false;
  corners.forEach((a, i) => {
    const b = corners.at(i - 1) ?? a;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
}

/** The place at this part of a line, from 0 to 1. */
export function alongLine(line: readonly Position[], part: number): Position {
  const lengths = line.slice(1).map((b, i) => {
    const a = line[i] ?? b;
    return Math.hypot(b.x - a.x, b.y - a.y);
  });
  let left = part * lengths.reduce((sum, length) => sum + length, 0);

  for (const [i, length] of lengths.entries()) {
    const [a, b] = [line[i], line[i + 1]];
    if (a === undefined || b === undefined) break;
    if (left <= length) {
      const ratio = length === 0 ? 0 : left / length;
      return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
    }
    left -= length;
  }
  return line.at(-1) ?? { x: 0, y: 0 };
}

function isDuring(time: number): boolean {
  return time >= 0 && time < BLINK_TIME;
}

/** How far to the side the top of a pot is, at this part of its movement. It gets still at the end. */
export function wobble(part: number): number {
  if (part <= 0 || part >= 1) return 0;
  return Math.sin(part * Math.PI * 7) * 2.6 * (1 - part) ** 1.5;
}

/** How far a rope is from its place, at this part of its length and of its movement. */
export function tremble(part: number, along: number): number {
  if (part <= 0 || part >= 1) return 0;
  const held = Math.sin(along * Math.PI);
  return held * Math.sin(part * Math.PI * 12 - along * 5) * 2.2 * (1 - part) ** 1.5;
}

/** How long someone moves when they start to speak, and how far, in pixels. */
const HOP = { time: 230, height: 3 };

/** How high someone is, this long after they started to speak. A single small jump. */
export function hop(since: number): number {
  if (since < 0 || since >= HOP.time) return 0;
  return Math.round(Math.sin((since / HOP.time) * Math.PI) * HOP.height);
}

/** How long between two moments in which a star shines more, and how long each one lasts. */
const TWINKLE = { every: 7000, time: 1500 };

/** How much more a star shines now, from 0 to 1. Each star has its own moment. */
export function twinkle(time: number, seed: number): number {
  const every = TWINKLE.every * (0.7 + random(seed) * 0.9);
  const since = (time + random(seed + 0.5) * every) % every;
  return since < TWINKLE.time ? Math.sin((since / TWINKLE.time) * Math.PI) : 0;
}
