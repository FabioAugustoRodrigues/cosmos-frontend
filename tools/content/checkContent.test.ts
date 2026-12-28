import { describe, expect, it } from 'vitest';
import { checkContent, formatProblem } from './checkContent.ts';

function check(...sources: string[]) {
  return checkContent(sources.map((source, i) => ({ path: `file${i + 1}.yaml`, source })));
}

function problemsOf(...sources: string[]): string[] {
  return check(...sources).problems.map(formatProblem);
}

describe('content checker', () => {
  it('RF56: joins the texts of all the files', () => {
    expect(check('ui_title: COSMOS\n', '# Note\nui_continue: Continuar\n')).toEqual({
      texts: { ui_title: 'COSMOS', ui_continue: 'Continuar' },
      problems: [],
    });
  });

  it('RF57: tells the file and the line of each problem', () => {
    const problems = problemsOf('ui_title: COSMOS\n', 'ui_one: Um\nui_two:\nui_three: ""\n');

    expect(problems).toEqual([
      'file2.yaml:2  "ui_two" has no text.',
      'file2.yaml:3  "ui_three" has no text.',
    ]);
  });

  it.each([
    ['broken YAML', 'ui_title: "COSMOS\n', 'not valid'],
    ['a file without texts', '# Nothing here\n', '"id: text"'],
    ['a number', 'ui_title: 12\n', 'in quotes'],
    ['a list', 'ui_title: [a, b]\n', 'must be a text'],
  ])('RF57: refuses %s', (_name, source, message) => {
    expect(problemsOf(source)).toEqual([expect.stringContaining(message)]);
  });

  it.each(['Título', 'ui_Title', 'ui_título', 'title', 'ui', 'ui_', 'menu_title'])(
    'RN51: refuses the ID %s',
    (id) => {
      expect(problemsOf(`${id}: Texto\n`)).toEqual([expect.stringContaining('RN51')]);
    },
  );

  it('RN51: accepts proper names without accents', () => {
    expect(problemsOf('place_poeira_baixa: Poeira Baixa\ncharacter_unica: Única\n')).toEqual([]);
  });

  it('RN56: the songs are only in the file that every language shares', () => {
    const problemsWith = (source: string, shared: boolean) =>
      checkContent([{ path: 'a.yaml', source, shared }]).problems;

    expect(problemsWith('song_a: Uân mun\n', true)).toEqual([]);
    expect(problemsWith('song_a: Uân mun\n', false)).toHaveLength(1);
    expect(problemsWith('ui_title: COSMOS\n', true)).toHaveLength(1);
  });

  it('RN51: refuses a repeated ID, in the same file or in another', () => {
    const problems = problemsOf('ui_title: A\nui_title: B\n', 'ui_title: C\n');

    expect(problems).toEqual([
      'file1.yaml:2  The ID "ui_title" is already used in file1.yaml:1 (RN51).',
      'file2.yaml:1  The ID "ui_title" is already used in file1.yaml:1 (RN51).',
    ]);
  });

  it.each([
    'Volto na terça-feira.',
    'Volto na TERÇA FEIRA.',
    'Faz uma semana.',
    'Espera um minuto!',
    'Duas horas depois',
    'Só no sábado',
    'Todo domingo.',
  ])('RN52: refuses "%s"', (text) => {
    expect(problemsOf(`scene_example_1: "${text}"\n`)).toEqual([expect.stringContaining('RN52')]);
  });

  it.each(['A segunda cópia.', 'Agora não.', 'Ela melhorou, senhora.', 'A quinta nave.'])(
    'RN52: accepts "%s"',
    (text) => {
      expect(problemsOf(`scene_example_1: "${text}"\n`)).toEqual([]);
    },
  );
});
