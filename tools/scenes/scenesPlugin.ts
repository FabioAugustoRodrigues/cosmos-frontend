import type { Plugin } from 'vite';
import { formatProblem } from '../content/checkContent.ts';
import { CONTENT_FOLDER } from '../content/readContent.ts';
import { MAPS_FOLDER } from '../maps/readMaps.ts';
import { reloadOnChange } from '../reloadOnChange.ts';
import { readScenes, SCENES_FOLDER } from './readScenes.ts';

const MODULE = 'virtual:scenes';

/** Gives the game every scene of scenes/. A scene with problems stops the build. */
export function scenesPlugin(): Plugin {
  let root = process.cwd();

  return {
    name: 'cosmos-scenes',

    configResolved(config) {
      root = config.root;
    },

    resolveId(id) {
      return id === MODULE ? `\0${id}` : undefined;
    },

    load(id) {
      if (id !== `\0${MODULE}`) return undefined;

      const { scenes, problems } = readScenes(root);
      if (problems.length > 0) {
        this.error(`The scenes have problems:\n${problems.map(formatProblem).join('\n')}`);
      }
      return `export default ${JSON.stringify(scenes)};`;
    },

    // The scenes also depend on the texts and on the rooms.
    configureServer(server) {
      reloadOnChange(server, [SCENES_FOLDER, CONTENT_FOLDER, MAPS_FOLDER], MODULE);
    },
  };
}
