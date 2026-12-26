// The full check, split into named parts targeting ten minutes each (no enforced timeout) (fullParts in local-checks.ts).
// Without an argument every part runs, in two lanes; with a part name only that part runs, for example
// `npm run check:full:tests-1`. The coverage part needs the data of every tests part of the same commit.
import { fullParts, runParts, runSteps } from '../../.lefthook/pre-push/local-checks.ts';

const parts = fullParts(process.env.PAGES_OUTPUT_DIR);
const requested = process.argv[2];

if (requested === undefined) {
  process.exitCode = await runParts(parts, process.env);
} else {
  const part = parts.find(({ name }) => name === requested);
  if (!part) {
    console.error(
      `check-full: no part «${requested}», parts are: ${parts.map(({ name }) => name).join(', ')}`,
    );
    process.exitCode = 2;
  } else {
    process.exitCode = await runSteps(part.steps, process.env);
  }
}
