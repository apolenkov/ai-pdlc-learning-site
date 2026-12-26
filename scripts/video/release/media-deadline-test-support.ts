import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { TestContext } from 'node:test';

const HTTP_OK = 200;

interface DelayedBody {
  url: string;
  requestCount: () => number;
}

export const serveDelayedBody = async (
  t: TestContext,
  asset: Buffer,
  delayMs: number,
): Promise<DelayedBody> => {
  let requests = 0;
  const server = createServer((_request, response) => {
    requests += 1;
    response.writeHead(HTTP_OK);
    response.flushHeaders();
    setTimeout(() => response.end(asset), delayMs).unref();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return { url: `http://127.0.0.1:${address.port}`, requestCount: () => requests };
};
