import { describe, expect, it } from 'vitest';
import type { Room, RoomPoint } from '../../src/game/rooms/room.ts';
import { formatProblem } from '../content/checkContent.ts';
import { checkScenes } from './checkScenes.ts';

const area = { x: 0, y: 0, width: 16, height: 16 };
const room = (layers: string[], ...points: RoomPoint[]): Room => ({
  columns: 40,
  rows: 23,
  points,
  pieces: [],
  solids: [],
  frontLayers: [],
  map: { layers: layers.map((name) => ({ name })) },
});

const rooms = {
  house: room(
    ['floor', 'light'],
    { type: 'character', contentId: 'character_seiva', ...area },
    { type: 'spot', name: 'kitchen', ...area },
  ),
  ship: room(['floor'], { type: 'entrance', name: 'start', ...area }),
};
const texts = {
  'pt-BR': { character_seiva: 'Seiva', character_rember: 'Rember', scene_a_1: 'Achei.' },
};

function check(sources: Record<string, string>) {
  const files = Object.entries(sources).map(([id, source]) => ({
    path: `scenes/${id}.yaml`,
    source,
  }));
  return checkScenes({ files, rooms, texts, sounds: new Set(['click']) });
}

const problemsOf = (sources: Record<string, string>) => check(sources).problems.map(formatProblem);
const withSteps = (...steps: string[]) =>
  `room: house\nsteps:\n${steps.map((step) => `  - ${step}\n`).join('')}`;

describe('scene checker', () => {
  it('RF50: reads every kind of step', () => {
    const source = withSteps(
      '{ say: scene_a_1, by: character_seiva }',
      '{ walk: character_rember, to: kitchen }',
      '{ sound: click }',
      '{ hide: [floor, light] }',
      '{ show: light }',
      '{ wait: 500 }',
      '{ until: kitchen }',
      '{ remember: fact_candle }',
      '{ go: ship/start, if: fact_candle }',
    );

    expect(check({ scene_a: source })).toEqual({
      problems: [],
      scenes: [
        {
          id: 'scene_a',
          room: 'house',
          steps: [
            { do: 'say', line: { speaker: 'character_seiva', text: 'scene_a_1' } },
            { do: 'walk', character: 'character_rember', spot: 'kitchen' },
            { do: 'sound', sound: 'click' },
            { do: 'hide', layers: ['floor', 'light'] },
            { do: 'show', layers: ['light'] },
            { do: 'wait', milliseconds: 500 },
            { do: 'until', spot: 'kitchen' },
            { do: 'remember', fact: 'fact_candle' },
            { do: 'go', room: 'ship', entrance: 'start', if: ['fact_candle'] },
          ],
        },
      ],
    });
  });

  it.each([
    ['{ say: scene_a_2, by: character_seiva }', '"scene_a_2" does not exist'],
    ['{ say: scene_a_1, by: character_unica }', '"character_unica" does not exist'],
    ['{ say: scene_a_1, by: scene_a_1 }', 'is not a character'],
    ['{ say: scene_a_1 }', '"say" and "by"'],
    ['{ walk: character_unica, to: kitchen }', 'no character "character_unica"'],
    ['{ walk: character_seiva, to: garden }', 'no spot "garden"'],
    ['{ until: garden }', 'no spot "garden"'],
    ['{ sound: boom }', 'no assets/sounds/boom.wav'],
    ['{ hide: roof }', 'no tile layer "roof"'],
    ['{ hide: 3 }', 'one layer or a list'],
    ['{ wait: soon }', 'number of milliseconds'],
    ['{ go: ship/back }', 'a room and an entrance that exist'],
    ['{ remember: candle }', 'must be a fact'],
    ['{ dance: character_seiva }', 'must be one of these'],
    ['{ wait: 5, if: fact_unknown }', 'Nothing makes "fact_unknown" happen'],
    ['{ wait: 5, unless: 3 }', '"unless" must have one ID'],
  ])('RF57: refuses the step %s', (step, message) => {
    expect(problemsOf({ scene_a: withSteps('{ wait: 1 }', step) })).toEqual([
      expect.stringContaining(message),
    ]);
  });

  it('RF57: tells the line of the step', () => {
    expect(problemsOf({ scene_a: withSteps('{ wait: 1 }', '{ until: garden }') })).toEqual([
      'scenes/scene_a.yaml:4  The room has no spot "garden".',
    ]);
  });

  it('RF57: looks for spots in the room where Rember is after changing rooms', () => {
    const until = '{ until: kitchen }';

    expect(problemsOf({ scene_a: withSteps('{ go: ship/start }', until) })).toHaveLength(1);
    // He may be in the ship.
    expect(
      problemsOf({
        scene_a: withSteps('{ remember: fact_a }', '{ go: ship/start, if: fact_a }', until),
      }),
    ).toHaveLength(1);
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
});
