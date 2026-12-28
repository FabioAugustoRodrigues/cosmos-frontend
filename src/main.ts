import texts from 'virtual:content/pt-BR';
import { JsonContentReader } from './adapters/content/JsonContentReader';
import { createGame } from './game/createGame';

createGame('game', new JsonContentReader(texts));
