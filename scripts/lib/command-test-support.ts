import assert from 'node:assert/strict';
import { get } from 'node:http';
import type { Server } from 'node:http';

export type CommandResult = { status: number | string; output: string };

type ExecFailure = { code?: number | string; stdout?: string; stderr?: string };

/** Normalize a spawned command's outcome so tests can assert on exit code and combined output. */
export const asCommandResult = (
  run: Promise<{ stdout: string; stderr: string }>,
): Promise<CommandResult> =>
  run.then(
    ({ stdout, stderr }) => ({ status: 0, output: stdout + stderr }),
    (error: ExecFailure) => ({
      status: error.code ?? 1,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    }),
  );

export const portOf = (server: Server): number => {
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return address.port;
};

/** What a client sees when a response closes early or errors: `aborted` or `complete`. */
export const requestOutcome = (url: string): Promise<string> =>
  new Promise((resolveOutcome) => {
    const request = get(url, (response) => {
      response.resume();
      response.on('error', () => resolveOutcome('aborted'));
      response.on('close', () => resolveOutcome(response.complete ? 'complete' : 'aborted'));
    });
    request.on('error', () => resolveOutcome('aborted'));
  });
