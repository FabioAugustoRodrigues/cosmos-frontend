import { describe, expect, it } from 'vitest';
import { MemoryStage } from '../../adapters/stage/MemoryStage';
import type { SceneScript, Step } from './script';
import { Story } from './Story';

const say = (text: string): Step => ({ do: 'say', line: { speaker: 'character_seiva', text } });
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

describe('story', () => {
  it('RF50: runs every kind of step, in order', async () => {
    const story = new Story([
      scene('scene_a', [
        { do: 'sound', sound: 'click' },
        { do: 'hide', layers: ['light', 'glow'] },
        { do: 'show', layers: ['dark'] },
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
});
