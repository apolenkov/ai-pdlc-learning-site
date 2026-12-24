import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, get, type RequestListener, type Server } from 'node:http';
import type { TestContext } from 'node:test';

export interface CommandResult {
  status: number | string;
  output: string;
}

interface ExecFailure {
  code?: number | string;
  signal?: string | null;
  killed?: boolean;
  stdout?: string;
  stderr?: string;
}

/** Normalize a spawned command's outcome so tests can assert on exit code and combined output. */
export const asCommandResult = (
  run: Promise<{ stdout: string; stderr: string }>,
): Promise<CommandResult> =>
  run.then(
    ({ stdout, stderr }) => ({ status: 0, output: stdout + stderr }),
    (error: ExecFailure) => {
      // A killed run (signal or timeout) exits with code 1 and empty output; keep the reason visible.
      const killInfo =
        error.signal || error.killed
          ? `signal: ${error.signal ?? 'none'}, killed: ${String(error.killed ?? false)}\n`
          : '';
      return {
        status: error.code ?? 1,
        output: `${error.stdout ?? ''}${error.stderr ?? ''}${killInfo}`,
      };
    },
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
      response.on('error', () => {
        resolveOutcome('aborted');
      });
      response.on('close', () => {
        resolveOutcome(response.complete ? 'complete' : 'aborted');
      });
    });
    request.on('error', () => {
      resolveOutcome('aborted');
    });
  });

/** Starts a local server for one test, stops it with the test and resolves to its origin. */
export const serveForTest = async (t: TestContext, handle: RequestListener): Promise<string> => {
  const server = createServer(handle);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${portOf(server)}`;
};
