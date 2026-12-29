import { describe, expect, it } from 'vitest';
import type { Progress } from '../../core/progress';
import { BrowserProgressStore, type BrowserStorage } from './BrowserProgressStore';

const progress = (...happened: string[]): Progress => ({
  version: 1,
  savedAt: '2026-12-28T00:00:00.000Z',
  room: 'house',
  entrance: 'desk',
  happened,
});

function memory(): BrowserStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('save in the browser', () => {
  it('RF60: gives back the last save, also after the browser closes', async () => {
    const storage = memory();
    const store = new BrowserProgressStore(() => storage);
    expect(await store.load()).toBeNull();

    for (const id of ['fact_a', 'fact_b', 'fact_c']) await store.save(progress(id));

    expect(await new BrowserProgressStore(() => storage).load()).toEqual(progress('fact_c'));
    expect(storage.data.size).toBe(2);
  });

  it.each(['', '{"number":3,"progr', '{"number":3,"progress":{"version":99}}', 'null'])(
    'RNF07: uses the previous save when the last one is damaged: %s',
    async (damaged) => {
      const storage = memory();
      const store = new BrowserProgressStore(() => storage);
      await store.save(progress('fact_a'));
      await store.save(progress('fact_b'));
      storage.data.set('cosmos_save_2', damaged);

      expect(await store.load()).toEqual(progress('fact_a'));
      // The next save goes over the damaged one.
      await store.save(progress('fact_c'));
      expect(await store.load()).toEqual(progress('fact_c'));
      expect(storage.data.get('cosmos_save_1')).toContain('fact_a');
    },
  );

  it('RNF07: a failure while saving keeps the previous save and is reported', async () => {
    const storage = memory();
    const store = new BrowserProgressStore(() => storage);
    await store.save(progress('fact_a'));
    storage.setItem = () => {
      throw new Error('Full');
    };

    await expect(store.save(progress('fact_b'))).rejects.toThrow('Full');
    expect(await store.load()).toEqual(progress('fact_a'));
  });

  it('RNF07: without storage, there is nothing to load and saving is reported', async () => {
    const store = new BrowserProgressStore(() => {
      throw new Error('Denied');
    });

    expect(await store.load()).toBeNull();
    await expect(store.save(progress())).rejects.toThrow('Denied');
  });
});
