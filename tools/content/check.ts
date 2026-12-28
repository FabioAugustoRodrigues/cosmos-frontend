import { formatProblem } from './checkContent.ts';
import { languages, readContent } from './readContent.ts';

// The content checker: npm run content.
let failed = false;

for (const language of languages(process.cwd())) {
  const { texts, problems } = readContent(process.cwd(), language);

  if (problems.length > 0) {
    failed = true;
    console.error(`${language}: ${problems.length} problem(s)\n`);
    for (const problem of problems) console.error(`  ${formatProblem(problem)}`);
  } else {
    console.log(`${language}: ${Object.keys(texts).length} text(s), no problems`);
  }
}

if (failed) process.exitCode = 1;
