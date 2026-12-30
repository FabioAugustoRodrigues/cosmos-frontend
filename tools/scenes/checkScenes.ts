import { isMap, isSeq, LineCounter, type Node, parseDocument } from 'yaml';
import {
  type Condition,
  HINT_ACTIONS,
  type SceneScript,
  SIDES,
  type Step,
} from '../../src/core/scenes/script.ts';
import { isInteraction, objectiveOf, waitOf } from '../../src/core/scenes/replay.ts';
import type { Room } from '../../src/game/rooms/room.ts';
import type { ContentFile, Problem } from '../content/checkContent.ts';

export interface ScenesToCheck {
  files: readonly ContentFile[];
  rooms: Readonly<Record<string, Room>>;
  /** The texts of each language, by ID. */
  texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** The names of the files in assets/sounds. */
  sounds: ReadonlySet<string>;
  /** The names of the files in assets/people. */
  people: ReadonlySet<string>;
  /** The names of the files in assets/portraits. */
  portraits: ReadonlySet<string>;
}

export interface CheckedScenes {
  /** In the order of the files. Only complete when there are no problems. */
  scenes: SceneScript[];
  problems: Problem[];
}

type Report = (message: string) => void;
type Fields = Record<string, unknown>;

/** The fields each kind of step has, besides the conditions. The first one names the step. */
const STEPS: Record<string, readonly string[]> = {
  say: ['say', 'by'],
  sing: ['sing', 'by'],
  walk: ['walk', 'to'],
  place: ['place', 'at'],
  follow: ['follow'],
  light: ['light'],
  shine: ['shine'],
  send: ['send', 'to'],
  wander: ['wander', 'to'],
  wind: ['wind'],
  look: ['look', 'to'],
  pose: ['pose', 'as'],
  sound: ['sound'],
  hint: ['hint', 'for'],
  camera: ['camera'],
  leave: ['leave'],
  remove: ['remove'],
  end: ['end'],
  show: ['show'],
  hide: ['hide'],
  wait: ['wait'],
  until: ['until', 'objective'],
  search: ['search', 'hear', 'objective'],
  go: ['go'],
  remember: ['remember'],
};
/** The fields that can be missing. */
const OPTIONAL: Record<string, readonly string[]> = { say: ['face'], send: ['then'] };
const CONDITIONS = ['if', 'unless'];

/** An interaction can happen while a scene waits, so it cannot wait or change rooms too. */
const NOT_IN_INTERACTIONS = ['until', 'search', 'go', 'end'];

/** Rember is in every room, without a point on the map. */
const REMBER = 'character_rember';

const STRONGEST_WIND = 3;

/** The pose that everybody has. */
const NORMAL = 'normal';

const FILE_FORMAT = /(?:^|\/)(scene(?:_[a-z0-9]+)+)\.yaml$/;
/** What can happen, and not a spot. */
const HAPPENING_FORMAT = /^(fact|scene)_/;
const OBJECTIVE_FORMAT = /^objective(?:_[a-z0-9]+)+$/;
const FACT_FORMAT = /^fact(?:_[a-z0-9]+)+$/;

/** Checks every scene, so that an error appears before anyone plays it (RF57). */
export function checkScenes({
  files,
  rooms,
  texts,
  sounds,
  people,
  portraits,
}: ScenesToCheck): CheckedScenes {
  const scenes: SceneScript[] = [];
  const problems: Problem[] = [];
  const conditions: { id: string; report: Report }[] = [];
  const objectives = new Set<string>();
  const waits: { id: string; current: readonly Room[]; report: Report }[] = [];

  for (const { path, source } of files) {
    const lines = new LineCounter();
    const document = parseDocument(source, { lineCounter: lines });
    const reportAt =
      (node: unknown): Report =>
      (message) => {
        const offset = (node as Node | null)?.range?.[0] ?? 0;
        problems.push({ path, line: Math.max(1, lines.linePos(offset).line), message });
      };
    const report = reportAt(null);

    const [error] = document.errors;
    if (error !== undefined) {
      const line = lines.linePos(error.pos[0]).line;
      const message = `The YAML is not valid: ${error.message.split('\n')[0]}`;
      problems.push({ path, line, message });
      continue;
    }

    const id = FILE_FORMAT.exec(path)?.[1];
    if (id === undefined) {
      report('The file name must be the ID of the scene, such as "scene_example.yaml" (RN51).');
      continue;
    }
    const steps = isMap(document.contents) ? document.contents.get('steps') : undefined;
    if (!isSeq(steps) || steps.items.length === 0) {
      report('The scene must have "room" and a list of "steps".');
      continue;
    }

    const { room, with: target, at, secret, ...rest } = document.toJS() as Fields;
    delete rest.steps;
    const first = typeof room === 'string' ? rooms[room] : undefined;
    if (typeof room !== 'string' || first === undefined) {
      report(`The room "${String(room)}" does not exist.`);
      continue;
    }
    for (const field of Object.keys(rest)) {
      if (!CONDITIONS.includes(field)) report(`"${field}" is not a field of a scene.`);
    }

    if (target !== undefined && !targetsOf(first).includes(String(target))) {
      report(`The room has no character or object "${String(target)}".`);
    }
    const isSpot = first.points.some((point) => point.type === 'spot' && point.name === at);
    if (at !== undefined && !isSpot) report(`The room has no spot "${String(at)}".`);
    if (at !== undefined && target !== undefined) report('A scene cannot have "with" and "at".');

    if (secret !== undefined && (secret !== true || target === undefined)) {
      report('"secret" must be "true", in a scene that has "with" (RN151).');
    }

    // After a "go" with a condition, Rember can be in more than one room.
    let current = [first];
    const checked: Step[] = [];

    for (const item of steps.items) {
      const reportStep = reportAt(item);
      const fields = isMap(item) ? (item.toJS(document) as Fields) : {};
      const condition = readCondition(fields, reportStep, conditions);
      const step = readStep(fields, {
        current,
        rooms,
        texts,
        sounds,
        people,
        portraits,
        report: reportStep,
      });
      if (step === undefined) continue;

      const kind = NOT_IN_INTERACTIONS.find((field) => field in fields);
      if ((target !== undefined || at !== undefined) && kind !== undefined) {
        reportStep(`An interaction cannot have "${kind}".`);
      }
      if (step.do === 'untilHappened') waits.push({ id: step.id, current, report: reportStep });

      const wait = waitOf(step);
      if (wait !== undefined && checked.some((other) => waitOf(other) === wait)) {
        reportStep(`The scene already waits for "${wait}", and could not continue here (RF61).`);
      }

      const objective = objectiveOf(step);
      if (objective !== undefined && objectives.has(objective)) {
        reportStep(`"${objective}" is already the objective of another step (RN144).`);
      }
      if (objective !== undefined) objectives.add(objective);

      checked.push({ ...step, ...condition });
      if (step.do === 'go') {
        const next = rooms[step.room];
        const always = Object.keys(condition).length === 0;
        if (next !== undefined) current = always ? [next] : [...current, next];
      }
    }

    scenes.push({
      id,
      room,
      ...(target === undefined ? {} : { with: String(target) }),
      ...(secret === true ? { secret } : {}),
      ...(at === undefined ? {} : { at: String(at) }),
      ...readCondition(rest, report, conditions),
      steps: checked,
    });
  }

  const known = new Set(scenes.flatMap(happeningsOf));
  for (const { id, report } of conditions) {
    if (!known.has(id)) report(`Nothing makes "${id}" happen: no scene has or remembers it.`);
  }

  // While a scene waits, only an interaction in the same room can make something happen (RN54).
  for (const { id, current, report } of waits) {
    const canHappen = (room: Room) =>
      scenes.some(
        (scene) =>
          isInteraction(scene) && rooms[scene.room] === room && happeningsOf(scene).includes(id),
      );
    if (!current.every(canHappen)) {
      report(`The scene would wait forever: no interaction in this room makes "${id}" happen.`);
    }
  }

  if (!people.has(REMBER)) {
    problems.push({ path: 'assets/people', message: `Has no "${REMBER}.png" (RF102).` });
  }
  for (const [roomId, room] of Object.entries(rooms)) {
    for (const [language, ids] of Object.entries(texts)) {
      if (targetsOf(room).length === 0 || Object.hasOwn(ids, `room_${roomId}`)) continue;
      const message = `"room_${roomId}" does not exist in content/${language} (RF143).`;
      problems.push({ path: `maps/${roomId}.tmj`, message });
    }
    for (const target of targetsOf(room)) {
      if (target.startsWith('character_') && !people.has(target)) {
        const message = `There is no assets/people/${target}.png (RF102).`;
        problems.push({ path: `maps/${roomId}.tmj`, message });
      }
      if (scenes.some((scene) => scene.room === roomId && scene.with === target)) continue;
      // Someone can also only be part of the scenes, such as who goes with Rember.
      const takesPart = (step: Step) => 'character' in step && step.character === target;
      if (scenes.some(({ room: id, steps }) => id === roomId && steps.some(takesPart))) continue;
      const message = `"${target}" has no interaction in scenes/ (RF52, RN07).`;
      problems.push({ path: `maps/${roomId}.tmj`, message });
    }
  }

  return { scenes, problems };
}

/** Everything a scene can make happen. */
function happeningsOf({ id, steps }: SceneScript): string[] {
  return [id, ...steps.flatMap((step) => (step.do === 'remember' ? [step.fact] : []))];
}

/** The people and the objects of a room. */
function targetsOf({ points }: Room): string[] {
  return points.flatMap((point) => ('contentId' in point ? [point.contentId] : []));
}

function readCondition(
  fields: Fields,
  report: Report,
  found: { id: string; report: Report }[],
): Condition {
  const condition: Record<string, string[]> = {};

  for (const field of CONDITIONS) {
    if (fields[field] === undefined) continue;
    const ids = names(fields[field]);
    if (ids.length === 0) report(`"${field}" must have one ID or a list of IDs.`);
    for (const id of ids) found.push({ id, report });
    condition[field] = ids;
  }
  return condition;
}

interface StepContext extends Omit<ScenesToCheck, 'files'> {
  current: readonly Room[];
  report: Report;
}

function readStep(fields: Fields, context: StepContext): Step | undefined {
  const { current, rooms, texts, sounds, people, portraits, report } = context;
  const all = Object.keys(fields).filter((field) => !CONDITIONS.includes(field));
  const kind = all.find((field) => field in STEPS);
  const own = all.filter((field) => !OPTIONAL[kind ?? '']?.includes(field));
  const expected = STEPS[kind ?? ''];

  if (kind === undefined || expected === undefined) {
    report(`The step must be one of these: ${Object.keys(STEPS).join(', ')}.`);
    return undefined;
  }
  if (own.length !== expected.length || !expected.every((field) => own.includes(field))) {
    report(`The step "${kind}" must have ${expected.map((field) => `"${field}"`).join(' and ')}.`);
    return undefined;
  }

  const value = fields[kind];
  const name = String(value);
  const needsText = (id: string) => {
    for (const [language, ids] of Object.entries(texts)) {
      if (!Object.hasOwn(ids, id)) report(`"${id}" does not exist in content/${language}.`);
    }
  };
  const needsPoint = (type: 'spot' | 'character', id: string) => {
    const has = ({ points }: Room) =>
      points.some((p) => p.type === type && (p.type === 'spot' ? p.name : p.contentId) === id);
    if (!current.every(has)) report(`The room has no ${type} "${id}".`);
  };

  const readObjective = () => {
    const objective = String(fields.objective);
    if (!OBJECTIVE_FORMAT.test(objective)) {
      report(`"${objective}" must be an objective, such as "objective_example" (RN144).`);
    }
    needsText(objective);
    return objective;
  };

  switch (kind) {
    case 'say':
    case 'sing': {
      const speaker = String(fields.by);
      if (!speaker.startsWith('character_')) report(`"${speaker}" is not a character.`);
      needsText(speaker);
      needsText(name);
      const sung = kind === 'sing';
      if (name.startsWith('song_') !== sung) report('A song, and only a song, uses "sing" (RN56).');
      const face = fields.face === undefined ? undefined : String(fields.face);
      if (face !== undefined && !portraits.has(`${speaker}_${face}`)) {
        report(`There is no assets/portraits/${speaker}_${face}.png.`);
      }
      return {
        do: 'say',
        line: {
          speaker,
          text: name,
          ...(sung ? { sung } : {}),
          ...(face === undefined ? {} : { face }),
        },
      };
    }
    case 'walk':
      if (name !== REMBER) needsPoint('character', name);
      needsPoint('spot', String(fields.to));
      return { do: 'walk', character: name, spot: String(fields.to) };
    case 'place':
      if (name !== REMBER) needsPoint('character', name);
      needsPoint('spot', String(fields.at));
      return { do: 'place', character: name, spot: String(fields.at) };
    case 'follow':
      if (name === REMBER) report('Rember cannot follow himself.');
      else needsPoint('character', name);
      return { do: 'follow', character: name };
    case 'light':
      if (name !== REMBER) needsPoint('character', name);
      return { do: 'light', character: name };
    case 'shine':
      if (name !== REMBER) needsPoint('character', name);
      return { do: 'shine', character: name };
    case 'send':
    case 'wander': {
      if (name === REMBER) report(`Rember cannot have "${kind}".`);
      else needsPoint('character', name);
      const spot = String(fields.to);
      needsPoint('spot', spot);
      if (kind === 'wander') return { do: 'wander', character: name, spot };
      if (fields.then !== undefined && fields.then !== 'leave') report('"then" must be "leave".');
      return { do: 'send', character: name, spot, leaves: fields.then === 'leave' };
    }
    case 'wind':
      if (typeof value !== 'number' || !(value >= 0 && value <= STRONGEST_WIND)) {
        report(`"wind" must be a number from 0 to ${STRONGEST_WIND}. The normal one is 1.`);
      }
      return { do: 'wind', strength: Number(value) };
    case 'look': {
      if (name !== REMBER) needsPoint('character', name);
      const side = SIDES.find((s) => s === fields.to);
      if (side === undefined) report(`"to" must be one of these: ${SIDES.join(', ')}.`);
      return { do: 'look', character: name, side: side ?? 'down' };
    }
    case 'pose': {
      if (name !== REMBER) needsPoint('character', name);
      const pose = String(fields.as);
      if (pose === NORMAL) return { do: 'pose', character: name };
      if (!people.has(`${name}_${pose}`)) report(`There is no assets/people/${name}_${pose}.png.`);
      return { do: 'pose', character: name, pose };
    }
    case 'hint': {
      needsText(name);
      const action = HINT_ACTIONS.find((a) => a === fields.for);
      if (action === undefined) report(`"for" must be one of these: ${HINT_ACTIONS.join(', ')}.`);
      return { do: 'hint', text: name, action: action ?? 'continue' };
    }
    case 'camera':
      if (name !== REMBER) needsPoint(name.startsWith('character_') ? 'character' : 'spot', name);
      return { do: 'camera', target: name };
    case 'leave':
      if (name !== REMBER) needsPoint('character', name);
      return { do: 'leave', character: name };
    case 'remove': {
      const characters = names(value);
      if (characters.length === 0) report('"remove" must have one name or a list of names.');
      for (const character of characters) {
        if (character === REMBER) report('Rember is always in the room.');
        else needsPoint('character', character);
      }
      return { do: 'remove', characters };
    }
    case 'end':
      needsText(name);
      return { do: 'end', text: name };
    case 'sound':
      if (!sounds.has(name)) report(`There is no assets/sounds/${name}.wav.`);
      return { do: 'sound', sound: name };
    case 'show':
    case 'hide': {
      const parts = names(value);
      if (parts.length === 0) report(`"${kind}" must have one name or a list of names.`);
      for (const part of parts) {
        if (!current.every((room) => partsOf(room).includes(part))) {
          report(`The room has no tile layer or piece of furniture "${part}".`);
        }
      }
      return { do: kind, names: parts };
    }
    case 'wait':
      if (typeof value !== 'number' || !(value > 0)) {
        report('"wait" must be a number of milliseconds, such as 500.');
      }
      return { do: 'wait', milliseconds: Number(value) };
    case 'until':
      if (HAPPENING_FORMAT.test(name)) {
        return { do: 'untilHappened', id: name, objective: readObjective() };
      }
      needsPoint('spot', name);
      return { do: 'until', spot: name, objective: readObjective() };
    case 'search': {
      const hear = String(fields.hear);
      if (!HAPPENING_FORMAT.test(name)) {
        report(`"${name}" must be a fact or a scene (RN122).`);
        return undefined;
      }
      if (!sounds.has(hear)) report(`There is no assets/sounds/${hear}.wav.`);
      return { do: 'untilHappened', id: name, hear, objective: readObjective() };
    }
    case 'go': {
      const [room = '', entrance = ''] = name.split('/');
      const points = rooms[room]?.points ?? [];
      if (!points.some((p) => p.type === 'entrance' && p.name === entrance)) {
        report(
          `"${name}" must be a room and an entrance that exist, such as "rember_house/start".`,
        );
      }
      return { do: 'go', room, entrance };
    }
    default:
      if (!FACT_FORMAT.test(name)) report(`"${name}" must be a fact, such as "fact_example".`);
      return { do: 'remember', fact: name };
  }
}

/** One name or a list of names. Empty when it is something else. */
function names(value: unknown): string[] {
  const list: unknown[] = Array.isArray(value) ? value : [value];
  return list.every((item) => typeof item === 'string') ? list : [];
}

/** What a scene can show or hide. */
function partsOf(room: Room): string[] {
  const { layers } = room.map as { layers: { name: string }[] };
  return [...layers, ...room.pieces].map(({ name }) => name);
}
