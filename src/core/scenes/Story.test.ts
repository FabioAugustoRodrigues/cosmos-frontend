import { describe, expect, it } from 'vitest';
import { MemoryStage } from '../../adapters/stage/MemoryStage';
import type { SceneScript, Step } from './script';
import { Story } from './Story';

const say = (text: string): Step => ({ do: 'say', line: { speaker: 'character_kipi', text } });
const scene = (id: string, steps: Step[], changes: Partial<SceneScript> = {}): SceneScript => ({
  id,
  room: 'house',
  steps,
  ...changes,
});

async function enter(story: Story, room = 'house'): Promise<string[]> {
  const stage = new MemoryStage();
  await story.enter(room, stage);
  return stage.events;
}

async function interact(story: Story, target: string, room = 'house'): Promise<string[]> {
  const stage = new MemoryStage();
  await story.interact(target, room, stage);
  return stage.events;
}

describe('story', () => {
  it('RF50: runs every kind of step, in order', async () => {
    const story = new Story([
      scene('scene_a', [
        { do: 'sound', sound: 'click' },
        { do: 'hide', names: ['light', 'glow'] },
        { do: 'show', names: ['dark'] },
        { do: 'wait', milliseconds: 500 },
        say('one'),
        { do: 'until', spot: 'kitchen' },
        { do: 'walk', character: 'character_rember', spot: 'bed' },
        { do: 'go', room: 'ship', entrance: 'start' },
        say('two'),
      ]),
    ]);

    expect(await enter(story)).toEqual([
      'sound click',
      'hide light glow',
      'show dark',
      'wait 500',
      'say one',
      'until kitchen',
      'walk character_rember bed',
      'go ship start',
      'say two',
    ]);
  });

  it('RF50: waits for a step to end before the next one', async () => {
    const story = new Story([scene('scene_a', [{ do: 'until', spot: 'kitchen' }, say('one')])]);
    const stage = new MemoryStage();
    let arrive = () => {};
    stage.playerReaches = () => new Promise((resolve) => (arrive = resolve));

    const end = story.enter('house', stage);
    await Promise.resolve();
    expect(stage.events).toEqual([]);
    expect(story.playing).toBe(true);

    arrive();
    await end;
    expect(stage.events).toEqual(['say one']);
    expect(story.playing).toBe(false);
  });

  it('RF51: shows lines in a row as one conversation', async () => {
    const story = new Story([scene('scene_a', [say('one'), say('two')])]);

    expect(await enter(story)).toEqual(['say one two']);
  });

  it('RN110: plays each scene only once', async () => {
    const story = new Story([scene('scene_a', [say('one')])]);

    expect(await enter(story)).toEqual(['say one']);
    expect(await enter(story)).toEqual([]);
    expect(story.hasHappened('scene_a')).toBe(true);
  });

  it('RF50: plays a scene only in its room', async () => {
    const story = new Story([scene('scene_a', [say('one')], { room: 'ship' })]);

    expect(await enter(story, 'house')).toEqual([]);
    expect(await enter(story, 'ship')).toEqual(['say one']);
  });

  it('RF53: a scene waits for what it needs', async () => {
    const story = new Story([
      scene('scene_b', [say('two')], { if: ['scene_a'] }),
      scene('scene_a', [say('one')], { room: 'ship' }),
    ]);

    expect(await enter(story, 'house')).toEqual([]);
    await enter(story, 'ship');
    expect(await enter(story, 'house')).toEqual(['say two']);
  });

  it('RF53: a scene can make the next one start, also in the room where it ends', async () => {
    const story = new Story([
      scene('scene_a', [{ do: 'go', room: 'ship', entrance: 'start' }]),
      scene('scene_b', [say('two')], { room: 'ship', if: ['scene_a'] }),
    ]);

    expect(await enter(story)).toEqual(['go ship start', 'say two']);
  });

  it('RF53: a step depends on what was remembered', async () => {
    const story = new Story([
      scene('scene_a', [
        { ...say('before'), if: ['fact_candle'] },
        { ...say('without'), unless: ['fact_candle'] },
        { do: 'remember', fact: 'fact_candle' },
        { ...say('after'), if: ['fact_candle'] },
        { ...say('never'), unless: ['fact_candle'] },
      ]),
    ]);

    expect(await enter(story)).toEqual(['say without', 'say after']);
  });

  it('RF52: an interaction starts only with its person or object, in its room', async () => {
    const story = new Story([scene('scene_shelf', [say('one')], { with: 'item_shelf' })]);

    expect(await enter(story)).toEqual([]);
    expect(await interact(story, 'item_other')).toEqual([]);
    expect(await interact(story, 'item_shelf', 'ship')).toEqual([]);
    expect(await interact(story, 'item_shelf')).toEqual(['say one']);
  });

  it('RN114: an interaction repeats, unless there is another one for later', async () => {
    const story = new Story([
      scene('scene_shelf', [say('again')], { with: 'item_shelf' }),
      scene('scene_kipi_1', [say('first')], { with: 'kipi', unless: ['scene_kipi_1'] }),
      scene('scene_kipi_2', [say('second')], { with: 'kipi', if: ['scene_kipi_1'] }),
    ]);

    expect(await interact(story, 'item_shelf')).toEqual(['say again']);
    expect(await interact(story, 'item_shelf')).toEqual(['say again']);
    expect(await interact(story, 'kipi')).toEqual(['say first']);
    expect(await interact(story, 'kipi')).toEqual(['say second']);
  });

  it('RF53: tells when there is nothing to interact with', async () => {
    const story = new Story([
      scene('scene_candle', [{ do: 'remember', fact: 'fact_candle' }], {
        with: 'item_candle',
        unless: ['fact_candle'],
      }),
    ]);

    expect(story.canInteract('item_candle', 'house')).toBe(true);
    await interact(story, 'item_candle');
    expect(story.canInteract('item_candle', 'house')).toBe(false);
  });

  it('RN126: something seen is new again when there is another script for it', async () => {
    const story = new Story([
      scene('scene_bed', [say('cold')], { with: 'object_bed', unless: ['fact_kipi'] }),
      scene('scene_bed_kipi', [say('together')], { with: 'object_bed', if: ['fact_kipi'] }),
      scene('scene_found', [{ do: 'remember', fact: 'fact_kipi' }], { with: 'kipi' }),
    ]);

    await interact(story, 'object_bed');
    expect(story.isNew('object_bed', 'house')).toBe(false);
    await interact(story, 'kipi');
    expect(story.isNew('object_bed', 'house')).toBe(true);
  });

  it('RN151: a secret is not in the total, and is told only after it is found', async () => {
    const story = new Story([
      scene('scene_shelf', [say('dust')], { with: 'item_shelf' }),
      scene('scene_door', [say('dark')], { with: 'object_door', secret: true }),
    ]);
    await enter(story);
    expect(story.isSecret('object_door', 'house')).toBe(true);
    expect(story.isSecret('item_shelf', 'house')).toBe(false);
    expect(story.discoveries).toEqual([{ room: 'house', seen: 0, total: 1, secrets: 0 }]);

    await interact(story, 'object_door');
    expect(story.discoveries).toEqual([{ room: 'house', seen: 0, total: 1, secrets: 1 }]);
  });

  it('RF59: tells what the player has not seen yet', async () => {
    const story = new Story([scene('scene_shelf', [say('dust')], { with: 'item_shelf' })]);

    expect(story.isNew('item_shelf', 'house')).toBe(true);
    await interact(story, 'item_shelf');
    expect(story.isNew('item_shelf', 'house')).toBe(false);
    expect(story.isNew('item_window', 'house')).toBe(false);
  });

  it('RN54: the scene waits for the mandatory interaction, and the optional one is free', async () => {
    const story = new Story([
      scene('scene_a', [{ do: 'untilHappened', id: 'fact_candle' }, say('end')]),
      scene('scene_candle', [{ do: 'remember', fact: 'fact_candle' }, say('candle')], {
        with: 'item_candle',
      }),
      scene('scene_shelf', [say('shelf')], { with: 'item_shelf' }),
    ]);
    const stage = new MemoryStage();
    const end = story.enter('house', stage);
    expect(story.playerInControl).toBe(true);
    expect(story.isMandatory('item_candle', 'house')).toBe(true);
    expect(story.isMandatory('item_shelf', 'house')).toBe(false);

    await story.interact('item_shelf', 'house', stage);
    expect(stage.events).toEqual(['say shelf']);
    expect(story.playing).toBe(true);

    await story.interact('item_candle', 'house', stage);
    await end;
    expect(stage.events).toEqual(['say shelf', 'say candle', 'say end']);
    expect(story.isMandatory('item_candle', 'house')).toBe(false);
  });

  it('RN54: does not wait for what already happened', async () => {
    const story = new Story([
      scene('scene_a', [{ do: 'untilHappened', id: 'scene_shelf' }, say('end')], { room: 'ship' }),
      scene('scene_shelf', [say('shelf')], { with: 'item_shelf' }),
    ]);

    await interact(story, 'item_shelf');
    expect(await enter(story, 'ship')).toEqual(['say end']);
  });

  it('RN112: the player has no control during lines, in a scene or in an interaction', async () => {
    const story = new Story([
      scene('scene_a', [say('one'), { do: 'until', spot: 'kitchen' }]),
      scene('scene_shelf', [say('shelf')], { with: 'item_shelf' }),
    ]);
    const stage = new MemoryStage();
    const control: boolean[] = [];
    stage.say = () => Promise.resolve(void control.push(story.playerInControl));
    stage.playerReaches = async () => {
      control.push(story.playerInControl);
      await story.interact('item_shelf', 'house', stage);
      control.push(story.playerInControl);
    };

    await story.enter('house', stage);
    expect(control).toEqual([false, true, false, true]);
    expect(story.playerInControl).toBe(true);
  });

  it('RF50: entering a room in the middle of a scene does not start another', async () => {
    const story = new Story([
      scene('scene_a', [{ do: 'go', room: 'ship', entrance: 'start' }, say('one')]),
      scene('scene_b', [say('two')], { room: 'ship' }),
    ]);
    const stage = new MemoryStage();
    const go = stage.go.bind(stage);
    stage.go = async (room, entrance) => {
      await go(room, entrance);
      await story.enter(room, stage);
    };

    await story.enter('house', stage);
    expect(stage.events).toEqual(['go ship start', 'say one', 'say two']);
  });

  it('RF50: turns a character, changes the pose and returns to normal', async () => {
    const character = 'character_rember';
    const story = new Story([
      scene('scene_a', [
        { do: 'look', character, side: 'up' },
        { do: 'pose', character, pose: 'candle' },
        say('one'),
        { do: 'pose', character },
      ]),
    ]);

    expect(await enter(story, 'house')).toEqual([
      'look character_rember up',
      'pose character_rember candle',
      'say one',
      'pose character_rember normal',
    ]);
  });

  it('RF59: places someone, makes them go with Rember and gives them light', async () => {
    const character = 'character_kipi';
    const story = new Story([
      scene('scene_a', [
        { do: 'place', character, spot: 'jars' },
        { do: 'follow', character },
        { do: 'light', character: 'character_rember' },
        { do: 'shine', character },
      ]),
    ]);

    expect(await enter(story)).toEqual([
      'place character_kipi jars',
      'follow character_kipi',
      'light character_rember',
      'shine character_kipi',
    ]);
  });

  it('RF96: people walk by themselves and the wind changes, without the scene waiting', async () => {
    const story = new Story([
      scene('scene_a', [
        { do: 'send', character: 'character_kipi', spot: 'door', leaves: true },
        { do: 'send', character: 'character_kipi', spot: 'square', leaves: false },
        { do: 'wander', character: 'character_kipi', spot: 'rope' },
        { do: 'wind', strength: 1.5 },
        { do: 'remove', characters: ['character_kipi', 'character_cook'] },
      ]),
    ]);

    expect(await enter(story)).toEqual([
      'send character_kipi door leaves',
      'send character_kipi square',
      'wander character_kipi rope',
      'wind 1.5',
      'remove character_kipi character_cook',
    ]);
  });

  it('RN125: a scene of a spot happens once, while another one waits', async () => {
    const story = new Story([
      scene('scene_a', [{ do: 'untilHappened', id: 'scene_door' }, say('home')]),
      scene('scene_door', [say('door')], { with: 'door' }),
      scene('scene_view', [say('view')], { at: 'hill' }),
    ]);
    const stage = new MemoryStage();
    const ending = story.enter('house', stage);

    expect(stage.events).not.toContain('say view');
    expect(story.canInteract('hill', 'ship')).toBe(false);
    expect(await interact(story, 'hill')).toEqual(['say view']);
    expect(story.canInteract('hill', 'house')).toBe(false);
    expect(story.playing).toBe(true);

    await interact(story, 'door');
    await ending;
    expect(stage.events).toContain('say home');
  });

  it('RF143: passing by a spot is not a discovery', async () => {
    const story = new Story([
      scene('scene_view', [say('view')], { at: 'hill' }),
      scene('scene_rope', [say('rope')], { with: 'rope' }),
    ]);
    await enter(story);
    await interact(story, 'hill');

    expect(story.discoveries).toMatchObject([{ room: 'house', total: 1 }]);
  });

  it('RN122: tells the sound of what the player searches for, until it is found', async () => {
    const story = new Story([
      scene('scene_a', [
        { do: 'untilHappened', id: 'scene_candle' },
        { do: 'untilHappened', id: 'scene_found', hear: 'rattle' },
      ]),
      scene('scene_candle', [say('light')], { with: 'candle' }),
      scene('scene_found', [say('found')], { with: 'kipi' }),
    ]);
    const ending = story.enter('house', new MemoryStage());

    expect(story.searching).toBeUndefined();
    await interact(story, 'candle');
    await Promise.resolve();
    expect(story.searching).toBe('rattle');
    expect(story.isMandatory('kipi', 'house')).toBe(true);
    await interact(story, 'kipi');
    await ending;
    expect(story.searching).toBeUndefined();
  });

  it('RF50, RF54: shows tutorials, moves the camera, takes someone out and ends', async () => {
    const story = new Story([
      scene('scene_a', [
        { do: 'hint', text: 'ui_hint', action: 'walk' },
        { do: 'camera', target: 'character_kipi' },
        { do: 'leave', character: 'character_rember' },
        { do: 'end', text: 'ui_end' },
      ]),
    ]);

    expect(await enter(story, 'house')).toEqual([
      'hint ui_hint walk',
      'camera character_kipi',
      'leave character_rember',
      'end ui_end',
    ]);
  });

  describe('objectives', () => {
    const story = () =>
      new Story([
        scene('scene_a', [
          say('one'),
          { do: 'untilHappened', id: 'fact_candle', objective: 'objective_light' },
          say('two'),
          { do: 'until', spot: 'exit', objective: 'objective_ship' },
          say('three'),
        ]),
        scene('scene_candle', [{ do: 'remember', fact: 'fact_candle' }], { with: 'item_candle' }),
        scene('scene_shelf', [say('dust')], { with: 'item_shelf', unless: ['fact_candle'] }),
        scene('scene_shelf_lit', [say('books')], { with: 'item_shelf', if: ['fact_candle'] }),
        scene('scene_bed', [say('bed')], { with: 'item_bed' }),
        scene('scene_panel', [say('panel')], { with: 'item_panel', room: 'ship' }),
      ]);
    const settle = () => new Promise((resolve) => setTimeout(resolve));

    it('RF140, RN140, RN142: there is one only while the scene waits for the player', async () => {
      const current = story();
      const stage = new MemoryStage();
      const during: (string | undefined)[] = [];
      let arrive = () => {};
      stage.say = () => Promise.resolve(void during.push(current.objective));
      stage.playerReaches = () => new Promise((resolve) => (arrive = resolve));

      const end = current.enter('house', stage);
      await settle();
      expect(current.objective).toBe('objective_light');

      await current.interact('item_candle', 'house', stage);
      await settle();
      expect(current.objective).toBe('objective_ship');

      arrive();
      await end;
      expect(current.objective).toBeUndefined();
      expect(during).toEqual([undefined, undefined, undefined]);
    });

    it('RF142: keeps the completed ones, from the last to the first', async () => {
      const current = story();
      const stage = new MemoryStage();
      const end = current.enter('house', stage);
      await settle();
      expect(current.completedObjectives).toEqual([]);

      await current.interact('item_candle', 'house', stage);
      await end;
      expect(current.completedObjectives).toEqual(['objective_ship', 'objective_light']);
    });

    it('RF143, RN145: counts what is optional, once for each thing, in known rooms', async () => {
      const current = story();
      const stage = new MemoryStage();
      void current.enter('house', stage);
      await settle();
      expect(current.discoveries).toEqual([{ room: 'house', seen: 0, total: 2, secrets: 0 }]);

      await current.interact('item_shelf', 'house', stage);
      await current.interact('item_candle', 'house', stage);
      await current.interact('item_shelf', 'house', stage);
      expect(current.discoveries).toEqual([{ room: 'house', seen: 1, total: 2, secrets: 0 }]);
    });
  });
});
