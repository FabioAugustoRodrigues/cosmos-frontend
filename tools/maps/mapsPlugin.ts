import type { Plugin } from 'vite';
import { formatProblem } from '../content/checkContent.ts';
import { CONTENT_FOLDER } from '../content/readContent.ts';
import { reloadOnChange } from '../reloadOnChange.ts';
import { MAPS_FOLDER, readMaps } from './readMaps.ts';

const MODULE = 'virtual:maps';

/** Gives the game every room of maps/. A map with problems stops the build. */
export function mapsPlugin(): Plugin {
  let root = process.cwd();

  return {
    name: 'cosmos-maps',

    configResolved(config) {
      root = config.root;
    },

    resolveId(id) {
      return id === MODULE ? `\0${id}` : undefined;
    },

    load(id) {
      if (id !== `\0${MODULE}`) return undefined;

      const { rooms, tilesets, problems } = readMaps(root);
      if (problems.length > 0) {
        this.error(`The maps have problems:\n${problems.map(formatProblem).join('\n')}`);
      }

      // Vite publishes the images and tells their addresses.
      const images = Object.entries(tilesets);
      return [
        ...images.map(
          ([, image], i) =>
            `import image${i} from ${JSON.stringify(`/${MAPS_FOLDER}/${image}?url&no-inline`)};`,
        ),
        `const tilesets = {${images.map(([name], i) => `${JSON.stringify(name)}: image${i}`).join(', ')}};`,
        `export default { rooms: ${JSON.stringify(rooms)}, tilesets };`,
      ].join('\n');
    },

    // The maps also depend on the IDs of the content.
    configureServer(server) {
      reloadOnChange(server, [MAPS_FOLDER, CONTENT_FOLDER], MODULE);
    },
  };
}
