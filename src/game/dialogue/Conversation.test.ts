import { describe, expect, it } from 'vitest';
import {
  Conversation,
  hasSound,
  LETTER_TIME,
  LONG_PAUSE,
  SHORT_PAUSE,
  SUNG_LETTER_TIME,
} from './Conversation';

function talk(...texts: string[]) {
  return new Conversation(texts.map((text) => ({ speaker: 'character_example', text })));
}

describe('conversation', () => {
  it('RF51: shows the text letter by letter', () => {
    const conversation = talk('Achei');

    expect(conversation.shown).toBe('');
    expect(conversation.update(LETTER_TIME)).toBe('A');
    expect(conversation.update(LETTER_TIME * 2)).toBe('ch');
    expect(conversation.shown).toBe('Ach');
    expect(conversation.complete).toBe(false);
  });

  it('RF51: takes the same time at any number of frames per second', () => {
    const [slow, fast] = [talk('Pronto. Outra vez.'), talk('Pronto. Outra vez.')];

    slow.update(600);
    for (let i = 0; i < 100; i++) fast.update(6);

    expect(fast.shown).toBe(slow.shown);
  });

  it.each([
    ['. b', LONG_PAUSE],
    [', b', SHORT_PAUSE],
    ['.b', 0],
  ])('RF51: waits the right time after "%s"', (text, pause) => {
    const conversation = talk(text);
    conversation.update(LETTER_TIME);

    conversation.update(LETTER_TIME + pause - 1);
    expect(conversation.shown).toHaveLength(1);
    conversation.update(1);
    expect(conversation.shown).toHaveLength(2);
  });

  it('RF51: a sung line appears more slowly', () => {
    const song = new Conversation([{ speaker: 'character_example', text: 'uân', song: 'song_a' }]);

    expect(song.update(LETTER_TIME)).toBe('u');
    expect(song.update(SUNG_LETTER_TIME - 1)).toBe('');
    expect(song.update(1)).toBe('â');
  });

  it('RN59: the first press completes the text and the second goes on', () => {
    const conversation = talk('Pronto.', 'Outra vez.');
    conversation.update(LETTER_TIME);

    conversation.advance();
    expect(conversation.shown).toBe('Pronto.');
    expect(conversation.complete).toBe(true);

    conversation.advance();
    expect(conversation.page?.text).toBe('Outra vez.');
    expect(conversation.shown).toBe('');
  });

  it('RN59: never goes on without the player', () => {
    const conversation = talk('Pronto.', 'Outra vez.');
    conversation.update(60_000);

    expect(conversation.page?.text).toBe('Pronto.');
  });

  it('RN59: ends after the last page', () => {
    const conversation = talk('Pronto.');
    conversation.advance();
    conversation.advance();
    conversation.advance();

    expect(conversation.page).toBeUndefined();
    expect(conversation.complete).toBe(false);
    expect(conversation.update(1000)).toBe('');
  });

  it('RF95: only letters and numbers make a sound', () => {
    expect([...'Tá, 14 "ó"!\n'].filter(hasSound).join('')).toBe('Tá14ó');
  });
});
