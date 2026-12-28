import { checkAssets } from '../assets/checkAssets.ts';
import { readAssets } from '../assets/readAssets.ts';
import { readMaps } from '../maps/readMaps.ts';
import { readScenes } from '../scenes/readScenes.ts';
import { formatProblem, type Problem } from './checkContent.ts';
import { languages, readContent } from './readContent.ts';

// The content checker: npm run content.
const root = process.cwd();
let failed = false;
const allTexts: Record<string, Record<string, string>> = {};

function show(name: string, total: string, problems: readonly Problem[]): void {
  if (problems.length === 0) {
    console.log(`${name}: ${total}, no problems`);
    return;
  }

  failed = true;
  console.error(`${name}: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`  ${formatProblem(problem)}`);
}

for (const language of languages(root)) {
  const { texts, problems } = readContent(root, language);
  allTexts[language] = texts;
  show(language, `${Object.keys(texts).length} text(s)`, problems);
}

if (failed) {
  console.error('\nmaps, assets and scenes: not checked, because the content has problems');
} else {
  const { rooms, problems } = readMaps(root);
  show('maps', `${Object.keys(rooms).length} room(s)`, problems);

  const assets = readAssets(root);
  show('assets', `${assets.paths.length} file(s)`, checkAssets({ ...assets, texts: allTexts }));

  if (problems.length > 0) {
    console.error('\nscenes: not checked, because the maps have problems');
  } else {
    const checked = readScenes(root);
    show('scenes', `${checked.scenes.length} scene(s)`, checked.problems);
  }
}

if (failed) process.exitCode = 1;
