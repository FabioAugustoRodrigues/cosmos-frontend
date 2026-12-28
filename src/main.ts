import texts from 'virtual:content/pt-BR';
import roomFiles from 'virtual:maps';
import scenes from 'virtual:scenes';
import { JsonContentReader } from './adapters/content/JsonContentReader';
import { createGame } from './game/createGame';

createGame('game', {
  content: new JsonContentReader(texts),
  roomFiles,
  scenes,
  // Temporary: Seiva's house takes its place in item 2.6.
  start: { room: 'test_room', entrance: 'start' },
});
