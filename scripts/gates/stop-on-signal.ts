// A signal must not leave the temporary folder of a check behind, nor the programs the check started.
import { constants } from 'node:os';

const SIGNALS = ['SIGHUP', 'SIGINT', 'SIGTERM'] as const;
const SIGNAL_EXIT = 128; // The shell convention: 128 and the number of the signal.

/**
 * Runs a check and returns its exit code. The listeners keep the process alive on a signal: the check sees
 * the abort, ends its programs, removes its folder and returns; the code is then the one of the signal.
 */
export const stopOnSignal = async (
  check: (signal: AbortSignal) => Promise<number>,
): Promise<number> => {
  const stop = new AbortController();
  let interrupted = 0;
  for (const name of SIGNALS) {
    process.on(name, () => {
      interrupted = SIGNAL_EXIT + constants.signals[name];
      stop.abort();
    });
  }
  const code = await check(stop.signal);
  return interrupted || code;
};
