import { ESLint } from 'eslint';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const FILE = 'src/core/example.ts';

/** Problems the code checker finds in a core file with this content. */
async function lintCore(code: string): Promise<string[]> {
  const [result] = await new ESLint().lintText(code, { filePath: FILE });
  return result?.messages.map((message) => message.message) ?? [];
}

/** Type errors in a core file with this content, using the core settings. */
function typeCheckCore(code: string): string[] {
  const settings = ts.readConfigFile('tsconfig.core.json', ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(settings.config, ts.sys, '.');
  const host = ts.createCompilerHost(options);
  const readSource = host.getSourceFile.bind(host);
  host.getSourceFile = (name, target) =>
    name === FILE ? ts.createSourceFile(name, code, target) : readSource(name, target);

  const program = ts.createProgram([FILE], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, '\n'));
}

describe('core boundaries', () => {
  it.each([
    ['Phaser', "import { Game } from 'phaser';\nexport const game = Game;\n"],
    ['Phaser, loaded later', "export const game = import('phaser');\n"],
    ['the screen', "export { SCREEN_WIDTH } from '../game/screen';\n"],
    ['an adapter', "export * from '../adapters/progress/MemoryProgressStore';\n"],
  ])('RNF01: the core cannot import %s', async (_name, code) => {
    expect(await lintCore(code)).toEqual([expect.stringContaining('RNF01')]);
  });

  it('RNF01: the core can import its own files', async () => {
    const code = "export type { ContentReader } from './ports/ContentReader';\n";

    expect(await lintCore(code)).toEqual([]);
    expect(typeCheckCore(code)).toEqual([]);
  });

  it.each(['window', 'localStorage', 'fetch'])('RNF01: the core cannot use %s', (name) => {
    expect(typeCheckCore(`export const used = ${name};\n`)).toEqual([
      expect.stringContaining(`Cannot find name '${name}'`),
    ]);
  });
});
