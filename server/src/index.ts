import { createGameServer } from './app.ts';
import { readConfig } from './config.ts';

const config = readConfig();
const game = await createGameServer(config);
try {
  await game.server.listen(config.PORT, config.HOST);
  console.info(`DriveZone multiplayer listening on http://${config.HOST}:${config.PORT}`);
} catch (error) {
  await game.close();
  throw error;
}
let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    if (closing) return;
    closing = true;
    void game.close().catch((error: unknown) => {
      console.error('Multiplayer shutdown failed:', error);
      process.exitCode = 1;
    });
  });
}
