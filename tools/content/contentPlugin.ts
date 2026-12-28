import type { Plugin } from 'vite';
import { reloadOnChange } from '../reloadOnChange.ts';
import { formatProblem } from './checkContent.ts';
import { CONTENT_FOLDER, readContent } from './readContent.ts';

const PREFIX = 'virtual:content/';

/**
 * Converts the YAML of a language to JSON: import texts from 'virtual:content/pt-BR'.
 * Content with problems stops the build.
 */
export function contentPlugin(): Plugin {
  let root = process.cwd();

  return {
    name: 'cosmos-content',

    configResolved(config) {
      root = config.root;
    },

    resolveId(id) {
      return id.startsWith(PREFIX) ? `\0${id}` : undefined;
    },

    load(id) {
      if (!id.startsWith(`\0${PREFIX}`)) return undefined;

      const { texts, problems } = readContent(root, id.slice(PREFIX.length + 1));
      if (problems.length > 0) {
        this.error(`The content has problems:\n${problems.map(formatProblem).join('\n')}`);
      }

      return `export default ${JSON.stringify(texts)};`;
    },

    configureServer(server) {
      reloadOnChange(server, [CONTENT_FOLDER], PREFIX);
    },
  };
}
