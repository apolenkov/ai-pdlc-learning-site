/*
 * Marks a test of the Russian edition: the modules and files it reads carry the Russian text.
 * Run such a test with `node --import ./scripts/i18n/edition/register.ts --test <file>`.
 */
if (!Reflect.has(globalThis, 'courseEditionHooks'))
  throw new Error(
    'This test reads the Russian edition: run it with node --import ./scripts/i18n/edition/register.ts --test',
  );

export {};
