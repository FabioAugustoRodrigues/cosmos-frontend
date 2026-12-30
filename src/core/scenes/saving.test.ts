import { describe, expect, it } from 'vitest';
import { MemoryProgressStore } from '../../adapters/progress/MemoryProgressStore';
import { MemoryStage } from '../../adapters/stage/MemoryStage';
import { type Progress, readProgress } from '../progress';
import { replay } from './replay';
import type { LastingStep, SceneScript, Step } from './script';
import { Story } from './Story';

const say = (text: string): Step => ({ do: 'say', line: { speaker: 'character_kipi', text } });
const show = (...names: string[]): Step => ({ do: 'show', names });
const hide = (...names: string[]): Step => ({ do: 'hide', names });

const SCENES: SceneScript[] = [
  {
    id: 'scene_a',
    room: 'house',
    steps: [
      { do: 'hint', text: 'ui_continue', action: 'continue' },
      say('one'),
      { do: 'remember', fact: 'fact_dark' },
      hide('light'),
      { do: 'hint', text: 'ui_walk', action: 'walk' },
      { do: 'untilHappened', id: 'fact_candle', objective: 'objective_light' },
      { do: 'walk', character: 'character_rember', spot: 'seat' },
      show('candle'),
      say('two'),
      { do: 'untilHappened', id: 'scene_talk' },
      say('three'),
    ],
  },
  {
    id: 'scene_candle',
    room: 'house',
    with: 'item_candle',
    steps: [hide('item'), { do: 'remember', fact: 'fact_candle' }],
  },
  { id: 'scene_shelf', room: 'house', with: 'item_shelf', steps: [say('shelf')] },
  { id: 'scene_talk', room: 'house', with: 'character_kipi', steps: [say('talk')] },
];

/** A stage that also keeps the restored steps. */
class RestoredStage extends MemoryStage {
  restored: readonly LastingStep[] = [];

  override restore(steps: readonly LastingStep[]): void {
    this.restored = steps;
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

/** Opens the game, as after closing the browser, and lets it run until it waits. */
async function open(store: MemoryProgressStore) {
  const errors: string[] = [];
  const story = new Story(SCENES, { store, onError: () => errors.push('error') });
  const progress = await store.load();
  story.load(progress);
  const stage = new RestoredStage();
  void story.enter(progress?.room ?? 'house', stage, progress?.entrance ?? 'desk');
  await settle();

  const interact = async (target: string) => {
    stage.events.length = 0;
    await story.interact(target, 'house', stage);
    await settle();
  };
  return { story, stage, errors, interact };
}

describe('saving and continuing', () => {
  it('RN63, RN64: saves only IDs when the control goes to the player', async () => {
    const store = new MemoryProgressStore();
    await open(store);

    expect(await store.load()).toEqual({
      version: 1,
      savedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
      room: 'house',
      entrance: 'desk',
      happened: [],
      scene: { id: 'scene_a', until: 'fact_candle', happened: ['fact_dark'] },
    });
  });

  it('RF61: continues where the scene was waiting, without repeating the lines', async () => {
    const store = new MemoryProgressStore();
    await open(store);
    const { story, stage, interact } = await open(store);

    expect(stage.events).toEqual([]);
    expect(stage.restored).toEqual([
      hide('light'),
      { do: 'hint', text: 'ui_walk', action: 'walk' },
    ]);
    expect(story.playerInControl).toBe(true);

    await interact('item_candle');
    expect(stage.events).toEqual([
      'hide item',
      'walk character_rember seat',
      'show candle',
      'say two',
    ]);
  });

  it('RF61: closing the game after each step ends the same way', async () => {
    const store = new MemoryProgressStore();
    await open(store);
    for (const target of ['item_shelf', 'item_candle']) await (await open(store)).interact(target);

    const { stage, interact } = await open(store);
    expect(stage.restored).toEqual([
      hide('light'),
      hide('item'),
      { do: 'walk', character: 'character_rember', spot: 'seat' },
      show('candle'),
    ]);

    await interact('character_kipi');
    expect(stage.events).toEqual(['say talk', 'say three']);
    expect((await store.load())?.scene).toBeUndefined();
    expect((await store.load())?.happened).toContain('scene_a');

    const last = await open(store);
    expect(last.stage.events).toEqual([]);
    expect(last.story.playing).toBe(false);
  });

  it('RF59, RF61: keeps where someone was, who went with Rember and the light', async () => {
    const steps: Step[] = [
      { do: 'place', character: 'character_kipi', spot: 'jars' },
      { do: 'light', character: 'character_rember' },
      { do: 'follow', character: 'character_kipi' },
      { do: 'until', spot: 'exit' },
    ];
    const saved = { id: 'scene_a', until: 'exit', happened: [] };

    expect(replay([{ id: 'scene_a', room: 'house', steps }], [], saved)?.effects).toEqual(
      steps.slice(0, 3),
    );
  });

  it('RF61: closing right after an interaction does not lose it', async () => {
    const store = new MemoryProgressStore();
    await open(store);
    const saved = (await store.load()) as Progress;
    const happened = ['fact_dark', 'fact_candle', 'scene_candle'];
    await store.save({ ...saved, scene: { id: 'scene_a', until: 'fact_candle', happened } });

    const { stage } = await open(store);
    // Without the tutorial, already learned.
    expect(stage.restored).toEqual([hide('light'), hide('item')]);
    expect(stage.events).toEqual(['walk character_rember seat', 'show candle', 'say two']);
  });

  it('RN149: whoever continues finds the same objectives and discoveries', async () => {
    const store = new MemoryProgressStore();
    await open(store);
    for (const target of ['item_shelf', 'item_candle']) await (await open(store)).interact(target);

    const { story } = await open(store);
    expect(story.completedObjectives).toEqual(['objective_light']);
    expect(story.discoveries).toEqual([{ room: 'house', seen: 1, total: 1, secrets: 0 }]);
  });

  it('RN155: keeps the parts of the map that Rember drew, also in the middle of a scene', async () => {
    const store = new MemoryProgressStore();
    const { story: first } = await open(store);
    expect(first.visit('square', 'house')).toBe(true);
    expect(first.visit('square', 'house')).toBe(false);
    await settle();

    const { story, interact } = await open(store);
    expect(story.hasVisited('square', 'house')).toBe(true);
    expect(story.hasVisited('square', 'village')).toBe(false);
    await interact('item_candle');
    expect(story.completedObjectives).toEqual(['objective_light']);
  });

  it('RN157: the map knows what was found, but not the secrets', async () => {
    const steps = [say('look')];
    const story = new Story([
      { id: 'scene_x', room: 'house', with: 'item_x', steps },
      { id: 'scene_y', room: 'house', with: 'item_y', secret: true, steps },
      { id: 'scene_z', room: 'house', with: 'item_z', steps },
    ]);
    const stage = new MemoryStage();
    for (const target of ['item_x', 'item_y']) await story.interact(target, 'house', stage);

    expect(story.seenIn('house')).toEqual(['item_x']);
  });

  it('RF61: a scene that changed after the save starts again', async () => {
    const store = new MemoryProgressStore();
    await open(store);
    const saved = (await store.load()) as Progress;
    await store.save({ ...saved, scene: { id: 'scene_a', until: 'fact_old', happened: [] } });

    expect((await open(store)).stage.events[1]).toBe('say one');
  });

  it('RF61: a new game forgets everything', async () => {
    const story = new Story(SCENES);
    story.load({ version: 1, savedAt: '', room: 'house', entrance: '', happened: ['scene_a'] });
    story.load(null);

    expect(story.hasHappened('scene_a')).toBe(false);
  });

  it('RNF07: the game goes on when saving fails', async () => {
    const store = new MemoryProgressStore();
    store.save = () => Promise.reject(new Error('Full'));
    const { story, errors } = await open(store);

    expect(errors).toHaveLength(2);
    expect(story.playerInControl).toBe(true);
  });

  it.each([
    null,
    'text',
    {},
    { version: 2, savedAt: '', room: 'a', entrance: 'b', happened: [] },
    { version: 1, savedAt: '', room: 'a', entrance: 'b', happened: [3] },
    { version: 1, savedAt: '', room: 'a', entrance: 'b', happened: [], scene: { id: 'scene_a' } },
  ])('RNF07: refuses something that is not a progress: %j', (value) => {
    expect(readProgress(value)).toBeNull();
  });

  it('RF61: who already went home is not back on the street', () => {
    const door = { character: 'character_kipi', spot: 'door' };
    const scenes: SceneScript[] = [
      { id: 'scene_a', room: 'village', steps: [{ do: 'until', spot: 'home' }] },
      {
        id: 'scene_b',
        room: 'village',
        at: 'street',
        steps: [{ do: 'send', ...door, leaves: true }],
      },
    ];
    const saved = { id: 'scene_a', until: 'home', happened: ['scene_b'] };

    expect(replay(scenes, [], saved)?.effects).toEqual([{ do: 'send', ...door, leaves: true }]);
  });
});
