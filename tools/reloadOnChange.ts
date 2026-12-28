import { join, sep } from 'node:path';
import type { ViteDevServer } from 'vite';

/** During development, reloads the game when a file of these folders changes. */
export function reloadOnChange(
  server: ViteDevServer,
  folders: readonly string[],
  modulePrefix: string,
): void {
  const paths = folders.map((folder) => join(server.config.root, folder));

  server.watcher.add(paths);
  server.watcher.on('all', (_event, file) => {
    if (!paths.some((path) => file.startsWith(path + sep))) return;

    for (const [id, module] of server.moduleGraph.idToModuleMap) {
      if (id.startsWith(`\0${modulePrefix}`)) server.moduleGraph.invalidateModule(module);
    }
    server.ws.send({ type: 'full-reload' });
  });
}
