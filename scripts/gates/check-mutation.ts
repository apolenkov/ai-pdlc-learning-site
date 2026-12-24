import { mutationSteps, runSteps } from '../../.lefthook/pre-push/local-checks.ts';

process.exitCode = await runSteps(mutationSteps, process.env);
