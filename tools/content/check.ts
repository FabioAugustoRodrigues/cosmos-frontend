import { readMaps } from '../maps/readMaps.ts';
import { formatProblem, type Problem } from './checkContent.ts';
import { languages, readContent } from './readContent.ts';

// The content checker: npm run content.
const root = process.cwd();
let failed = false;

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
  show(language, `${Object.keys(texts).length} text(s)`, problems);
}

if (failed) {
  console.error('\nmaps: not checked, because the content has problems');
} else {
  const { rooms, problems } = readMaps(root);
  show('maps', `${Object.keys(rooms).length} room(s)`, problems);
}

if (failed) process.exitCode = 1;
