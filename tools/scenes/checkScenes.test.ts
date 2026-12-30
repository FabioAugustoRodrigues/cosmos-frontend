import { describe, expect, it } from 'vitest';
import type { Room, RoomPoint } from '../../src/game/rooms/room.ts';
import { formatProblem } from '../content/checkContent.ts';
import { checkScenes } from './checkScenes.ts';

const area = { x: 0, y: 0, width: 16, height: 16 };
const room = (layers: string[], ...points: RoomPoint[]): Room => ({
  columns: 40,
  rows: 23,
  points,
  pieces: [{ image: 'a.png', name: 'candle', visible: false, ...area }],
  solids: [],
  walls: [],
  life: [],
  frontLayers: [],
  map: { layers: layers.map((name) => ({ name })) },
});

const rooms = {
  house: room(
    ['floor', 'light'],
    { type: 'character', contentId: 'character_kipi', ...area },
    { type: 'object', contentId: 'item_candle', ...area },
    { type: 'spot', name: 'kitchen', ...area },
  ),
  ship: room(['floor'], { type: 'entrance', name: 'start', ...area }),
};
const texts = {
  'pt-BR': {
    character_kipi: 'Kipi',
    character_rember: 'Rember',
    scene_a_1: 'Achei.',
    song_a: 'Uân',
    objective_a: 'Achar',
    objective_b: 'Sair',
    room_house: 'Casa',
  },
};

const people = new Set(['character_rember', 'character_rember_candle', 'character_kipi']);

const portraits = new Set(['character_kipi', 'character_kipi_shy']);

/** So that everybody has an interaction. */
const INTERACTIONS = {
  scene_z_kipi: 'room: house\nwith: character_kipi\nsteps: [{ wait: 1 }]',
  scene_z_candle: 'room: house\nwith: item_candle\nsteps: [{ remember: fact_taken }]',
};

function check(scenes: Record<string, string>, interactions: object = INTERACTIONS) {
  const sources: Record<string, string> = { ...scenes, ...interactions };
  const files = Object.entries(sources).map(([id, source]) => ({
    path: `scenes/${id}.yaml`,
    source,
  }));
  return checkScenes({ files, rooms, texts, sounds: new Set(['click']), people, portraits });
}

const problemsOf = (sources: Record<string, string>) => check(sources).problems.map(formatProblem);
const withSteps = (...steps: string[]) =>
  `room: house\nsteps:\n${steps.map((step) => `  - ${step}\n`).join('')}`;

describe('scene checker', () => {
  it('RF50: reads every kind of step', () => {
    const source = withSteps(
      '{ say: scene_a_1, by: character_kipi }',
      '{ say: scene_a_1, by: character_kipi, face: shy }',
      '{ walk: character_rember, to: kitchen }',
      '{ place: character_kipi, at: kitchen }',
      '{ follow: character_kipi }',
      '{ light: character_rember }',
      '{ shine: character_kipi }',
      '{ send: character_kipi, to: kitchen, then: leave }',
      '{ send: character_kipi, to: kitchen }',
      '{ wander: character_kipi, to: kitchen }',
      '{ wind: 1.5 }',
      '{ look: character_rember, to: up }',
      '{ pose: character_rember, as: candle }',
      '{ pose: character_rember, as: normal }',
      '{ sound: click }',
      '{ sing: song_a, by: character_kipi }',
      '{ hint: scene_a_1, for: walk }',
      '{ camera: character_kipi }',
      '{ camera: kitchen }',
      '{ leave: character_rember }',
      '{ remove: [character_kipi] }',
      '{ hide: [floor, light] }',
      '{ show: [light, candle] }',
      '{ wait: 500 }',
      '{ until: kitchen, objective: objective_a }',
      '{ search: fact_taken, hear: click, objective: objective_b }',
      '{ remember: fact_candle }',
      '{ go: ship/start, if: fact_candle }',
    );

    const { scenes, problems } = check({ scene_a: source });
    expect({ problems, scenes: scenes.slice(0, 1) }).toEqual({
      problems: [],
      scenes: [
        {
          id: 'scene_a',
          room: 'house',
          steps: [
            { do: 'say', line: { speaker: 'character_kipi', text: 'scene_a_1' } },
            {
              do: 'say',
              line: { speaker: 'character_kipi', text: 'scene_a_1', face: 'shy' },
            },
            { do: 'walk', character: 'character_rember', spot: 'kitchen' },
            { do: 'place', character: 'character_kipi', spot: 'kitchen' },
            { do: 'follow', character: 'character_kipi' },
            { do: 'light', character: 'character_rember' },
            { do: 'shine', character: 'character_kipi' },
            { do: 'send', character: 'character_kipi', spot: 'kitchen', leaves: true },
            { do: 'send', character: 'character_kipi', spot: 'kitchen', leaves: false },
            { do: 'wander', character: 'character_kipi', spot: 'kitchen' },
            { do: 'wind', strength: 1.5 },
            { do: 'look', character: 'character_rember', side: 'up' },
            { do: 'pose', character: 'character_rember', pose: 'candle' },
            { do: 'pose', character: 'character_rember' },
            { do: 'sound', sound: 'click' },
            { do: 'say', line: { speaker: 'character_kipi', text: 'song_a', sung: true } },
            { do: 'hint', text: 'scene_a_1', action: 'walk' },
            { do: 'camera', target: 'character_kipi' },
            { do: 'camera', target: 'kitchen' },
            { do: 'leave', character: 'character_rember' },
            { do: 'remove', characters: ['character_kipi'] },
            { do: 'hide', names: ['floor', 'light'] },
            { do: 'show', names: ['light', 'candle'] },
            { do: 'wait', milliseconds: 500 },
            { do: 'until', spot: 'kitchen', objective: 'objective_a' },
            { do: 'untilHappened', id: 'fact_taken', hear: 'click', objective: 'objective_b' },
            { do: 'remember', fact: 'fact_candle' },
            { do: 'go', room: 'ship', entrance: 'start', if: ['fact_candle'] },
          ],
        },
      ],
    });
  });

  it.each([
    ['{ say: scene_a_2, by: character_kipi }', '"scene_a_2" does not exist'],
    ['{ say: scene_a_1, by: character_unica }', '"character_unica" does not exist'],
    ['{ say: scene_a_1, by: scene_a_1 }', 'is not a character'],
    ['{ say: scene_a_1 }', '"say" and "by"'],
    ['{ walk: character_unica, to: kitchen }', 'no character "character_unica"'],
    ['{ walk: character_kipi, to: garden }', 'no spot "garden"'],
    ['{ until: garden, objective: objective_a }', 'no spot "garden"'],
    ['{ pose: character_kipi, as: candle }', 'no assets/people/character_kipi_candle.png'],
    ['{ pose: character_unica, as: normal }', 'no character "character_unica"'],
    ['{ look: character_rember, to: kitchen }', '"to" must be one of these'],
    ['{ sing: scene_a_1, by: character_kipi }', 'uses "sing"'],
    ['{ say: song_a, by: character_kipi }', 'uses "sing"'],
    ['{ hint: scene_a_1, for: dance }', '"for" must be one of these'],
    ['{ camera: character_unica }', 'no character "character_unica"'],
    ['{ camera: garden }', 'no spot "garden"'],
    ['{ say: scene_a_1, by: character_kipi, face: sad }', 'character_kipi_sad.png'],
    ['{ place: character_kipi, at: garden }', 'no spot "garden"'],
    ['{ follow: character_rember }', 'cannot follow himself'],
    ['{ light: character_unica }', 'no character "character_unica"'],
    ['{ until: kitchen }', '"until" and "objective"'],
    ['{ until: kitchen, objective: scene_a_1 }', 'must be an objective'],
    ['{ until: kitchen, objective: objective_c }', '"objective_c" does not exist'],
    ['{ search: fact_taken }', '"search" and "hear"'],
    ['{ search: fact_taken, hear: boom, objective: objective_b }', 'no assets/sounds/boom.wav'],
    ['{ search: kitchen, hear: click, objective: objective_b }', 'must be a fact or a scene'],
    ['{ end: ui_end }', '"ui_end" does not exist'],
    ['{ sound: boom }', 'no assets/sounds/boom.wav'],
    ['{ remove: [character_kipi, character_unica] }', 'no character "character_unica"'],
    ['{ remove: character_rember }', 'always in the room'],
    ['{ hide: roof }', 'no tile layer or piece of furniture "roof"'],
    ['{ hide: 3 }', 'one name or a list'],
    ['{ wait: soon }', 'number of milliseconds'],
    ['{ go: ship/back }', 'a room and an entrance that exist'],
    ['{ remember: candle }', 'must be a fact'],
    ['{ dance: character_kipi }', 'must be one of these'],
    ['{ wait: 5, if: fact_unknown }', 'Nothing makes "fact_unknown" happen'],
    ['{ wait: 5, unless: 3 }', '"unless" must have one ID'],
  ])('RF57: refuses the step %s', (step, message) => {
    expect(problemsOf({ scene_a: withSteps('{ wait: 1 }', step) })).toEqual([
      expect.stringContaining(message),
    ]);
  });

  it('RF57: tells the line of the step', () => {
    expect(
      problemsOf({
        scene_a: withSteps('{ wait: 1 }', '{ until: garden, objective: objective_a }'),
      }),
    ).toEqual(['scenes/scene_a.yaml:4  The room has no spot "garden".']);
  });

  it('RF57: looks for spots in the room where Rember is after changing rooms', () => {
    const until = '{ until: kitchen, objective: objective_a }';

    expect(problemsOf({ scene_a: withSteps('{ go: ship/start }', until) })).toHaveLength(1);
    // He may be in the ship.
    expect(
      problemsOf({
        scene_a: withSteps('{ remember: fact_a }', '{ go: ship/start, if: fact_a }', until),
      }),
    ).toHaveLength(1);
  });

  it('RF52: reads an interaction, and a scene that waits for it', () => {
    const { scenes, problems } = check({
      scene_a: withSteps('{ until: fact_taken, objective: objective_a }'),
    });

    expect(problems).toEqual([]);
    expect(scenes[0]?.steps).toEqual([
      { do: 'untilHappened', id: 'fact_taken', objective: 'objective_a' },
    ]);
    expect(scenes[1]).toMatchObject({ id: 'scene_z_kipi', with: 'character_kipi' });
  });

  it('RN54: refuses a scene that would wait forever', () => {
    const problems = problemsOf({
      scene_a: withSteps('{ until: fact_b, objective: objective_a }'),
      scene_b: withSteps('{ remember: fact_b }'),
      scene_c: 'room: ship\nsteps: [{ until: fact_taken, objective: objective_b }]',
    });

    expect(problems).toEqual([
      expect.stringContaining('makes "fact_b" happen'),
      expect.stringContaining('makes "fact_taken" happen'),
    ]);
  });

  it('RF52: refuses an interaction with nobody, or that waits or changes rooms', () => {
    const interaction = (target: string, step: string) =>
      problemsOf({ scene_a: `with: ${target}\n${withSteps(step)}` });

    expect(interaction('item_lamp', '{ wait: 1 }')).toEqual([
      expect.stringContaining('no character or object "item_lamp"'),
    ]);
    expect(interaction('item_candle', '{ until: kitchen, objective: objective_a }')).toEqual([
      expect.stringContaining('cannot have "until"'),
    ]);
    expect(interaction('item_candle', '{ go: ship/start }')).toEqual([
      expect.stringContaining('cannot have "go"'),
    ]);
  });

  it('RN125: reads a scene that starts at a spot, and refuses what it cannot do', () => {
    const at = (spot: string, step: string) => ({ scene_a: `at: ${spot}\n${withSteps(step)}` });

    const { scenes, problems } = check(at('kitchen', '{ wait: 1 }'));
    expect(problems).toEqual([]);
    expect(scenes[0]).toMatchObject({ id: 'scene_a', at: 'kitchen' });
    expect(problemsOf(at('garden', '{ wait: 1 }'))).toEqual([
      expect.stringContaining('no spot "garden"'),
    ]);
    expect(problemsOf(at('kitchen', '{ go: ship/start }'))).toEqual([
      expect.stringContaining('cannot have "go"'),
    ]);
    expect(problemsOf(at('kitchen\nwith: item_candle', '{ wait: 1 }'))).toEqual([
      expect.stringContaining('cannot have "with" and "at"'),
    ]);
  });

  it('RN151: reads a secret, which must be a person or an object', () => {
    const secret = (fields: string) => ({ scene_a: `${fields}\n${withSteps('{ wait: 1 }')}` });

    const { scenes, problems } = check(secret('with: item_candle\nsecret: true'));
    expect(problems).toEqual([]);
    expect(scenes[0]).toMatchObject({ with: 'item_candle', secret: true });
    for (const wrong of ['secret: true', 'with: item_candle\nsecret: maybe']) {
      expect(problemsOf(secret(wrong))).toEqual([expect.stringContaining('"secret" must be')]);
    }
  });

  it.each([
    ['{ send: character_kipi, to: garden }', 'no spot "garden"'],
    ['{ send: character_kipi, to: kitchen, then: sleep }', '"then" must be "leave"'],
    ['{ send: character_rember, to: kitchen }', 'Rember cannot have "send"'],
    ['{ wander: character_rember, to: kitchen }', 'Rember cannot have "wander"'],
    ['{ wind: strong }', '"wind" must be a number'],
    ['{ wind: 9 }', '"wind" must be a number'],
  ])('RF57: refuses %s', (step, message) => {
    expect(problemsOf({ scene_a: withSteps(step) })).toEqual([expect.stringContaining(message)]);
  });

  it('RF59: who goes with Rember needs no interaction', () => {
    const { scene_z_candle } = INTERACTIONS;
    const scene = { scene_a: withSteps('{ follow: character_kipi }') };

    expect(check(scene, { scene_z_candle }).problems).toEqual([]);
  });

  it('RF52: refuses a person or an object without interaction', () => {
    const { scene_z_kipi } = INTERACTIONS;

    expect(check({}, { scene_z_kipi }).problems.map(formatProblem)).toEqual([
      'maps/house.tmj  "item_candle" has no interaction in scenes/ (RF52, RN07).',
    ]);
  });

  it('RF53: a scene can depend on another one', () => {
    const second = (id: string) => `if: ${id}\n${withSteps('{ wait: 1 }')}`;
    const first = withSteps('{ wait: 1 }');

    expect(problemsOf({ scene_a: first, scene_b: second('scene_a') })).toEqual([]);
    expect(problemsOf({ scene_a: first, scene_b: second('scene_c') })).toHaveLength(1);
  });

  it.each([
    ['a wrong name', 'Cena', withSteps('{ wait: 1 }'), 'RN51'],
    ['an unknown room', 'scene_a', 'room: garden\nsteps: [{ wait: 1 }]', '"garden" does not exist'],
    ['no steps', 'scene_a', 'room: house', 'a list of "steps"'],
    ['an unknown field', 'scene_a', `when: now\n${withSteps('{ wait: 1 }')}`, '"when" is not'],
    ['broken YAML', 'scene_a', 'room: "house', 'not valid'],
  ])('RF57: refuses a scene with %s', (_name, id, source, message) => {
    expect(problemsOf({ [id]: source })).toEqual([expect.stringContaining(message)]);
  });

  it('RF102: finds a person without a drawing', () => {
    const { problems } = checkScenes({
      files: [],
      rooms,
      texts,
      sounds: new Set(),
      portraits,
      people: new Set(['character_rember']),
    });
    expect(problems.map(formatProblem)).toContainEqual(
      expect.stringContaining('no assets/people/character_kipi.png'),
    );
  });

  it('RF61: refuses two waits for the same thing, because a save could not tell them apart', () => {
    const steps = [
      '{ until: kitchen, objective: objective_a }',
      '{ wait: 1 }',
      '{ until: kitchen, objective: objective_b }',
    ];

    expect(problemsOf({ scene_a: withSteps(...steps) })).toEqual([
      expect.stringContaining('already waits for "kitchen"'),
    ]);
  });

  it('RN144: two steps cannot have the same objective, also in different scenes', () => {
    const until = withSteps('{ until: kitchen, objective: objective_a }');
    expect(problemsOf({ scene_a: until, scene_b: until })).toEqual([
      expect.stringContaining('already the objective'),
    ]);
  });

  it('RF143: a room with something to look at has a name', () => {
    const { problems } = checkScenes({
      files: [],
      rooms: { attic: room([], { type: 'object', contentId: 'item_candle', ...area }) },
      texts,
      sounds: new Set(),
      people,
      portraits,
    });
    expect(problems.map(formatProblem)).toContainEqual(expect.stringContaining('"room_attic"'));
  });
});
