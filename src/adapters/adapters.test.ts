import { describe, expect, it } from 'vitest';
import type { ContentReader } from '../core/ports/ContentReader';
import type { EventSender } from '../core/ports/EventSender';
import type { ProgressStore } from '../core/ports/ProgressStore';
import { MemoryContentReader } from './content/MemoryContentReader';
import { MemoryEventSender } from './events/MemoryEventSender';
import { SilentEventSender } from './events/SilentEventSender';
import { MemoryProgressStore } from './progress/MemoryProgressStore';

describe('test versions of the ports', () => {
  it('RNF02: content is read without files', () => {
    const content: ContentReader = new MemoryContentReader({ text_example: 'Exemplo' });

    expect(content.text('text_example')).toBe('Exemplo');
    expect(() => content.text('text_missing')).toThrow('text_missing');
  });

  it('RNF02: progress is saved without a browser or an API', async () => {
    const store: ProgressStore = new MemoryProgressStore();
    expect(await store.load()).toBeNull();

    const progress = { scenes: ['scene_example'] };
    await store.save(progress);
    progress.scenes.push('scene_not_saved');

    expect(await store.load()).toEqual({ scenes: ['scene_example'] });
  });

  it('RNF02: events are sent without an API', () => {
    const memory = new MemoryEventSender();
    const senders: EventSender[] = [memory, new SilentEventSender()];

    for (const sender of senders) sender.send({ name: 'scene_started' });

    expect(memory.sent).toEqual([{ name: 'scene_started' }]);
  });
});
