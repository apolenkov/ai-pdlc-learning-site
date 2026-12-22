import { fullSteps, runSteps } from '../../.lefthook/pre-push/local-checks.ts';

process.exitCode = await runSteps(fullSteps(process.env.PAGES_OUTPUT_DIR), process.env);
