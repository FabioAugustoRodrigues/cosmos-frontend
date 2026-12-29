import texts from 'virtual:content/pt-BR';
import roomFiles from 'virtual:maps';
import scenes from 'virtual:scenes';
import { JsonContentReader } from './adapters/content/JsonContentReader';
import { BrowserProgressStore } from './adapters/progress/BrowserProgressStore';
import { createGame } from './game/createGame';

createGame('game', {
  content: new JsonContentReader(texts),
  store: new BrowserProgressStore(() => window.localStorage),
  roomFiles,
  scenes,
  start: { room: 'poeira_baixa_village', entrance: 'start' },
});
