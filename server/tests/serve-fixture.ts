import { fixture } from './fixture.ts';

const game = await fixture(2567);
console.info(`Disposable browser test world ready: ${game.endpoint}. All test accounts are deleted when stopped.`);
let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
  if (closing) return;
  closing = true;
  void game.close().catch((error: unknown) => { console.error('Test world cleanup failed:', error); process.exitCode = 1; });
});
