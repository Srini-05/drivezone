import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Database } from '../src/database.ts';
import { readConfig } from '../src/config.ts';
import { createGameServer } from '../src/app.ts';

const execute = promisify(execFile);
export async function fixture(port = 0) {
  const directory = await mkdtemp(join(tmpdir(), 'drivezone-online-test-'));
  const data = join(directory, 'data');
  let postgres: ReturnType<typeof spawn> | undefined;
  let game: Awaited<ReturnType<typeof createGameServer>> | undefined;
  let logs = '';
  const close = async () => {
    if (game) { await game.close(); game = undefined; }
    if (postgres && postgres.exitCode === null && postgres.signalCode === null) {
      const exited = once(postgres, 'exit');
      postgres.kill('SIGTERM');
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
  };
  try {
    // A private Unix socket inside mkdtemp's 0700 directory; no TCP listener.
    await execute('initdb', ['-D', data, '-U', 'drivezone_test', '-A', 'trust', '--no-sync']);
    postgres = spawn('postgres', ['-D', data, '-h', '', '-k', directory, '-p', '55440'], { stdio: ['ignore', 'ignore', 'pipe'] });
    postgres.stderr?.on('data', (chunk: Buffer) => { logs = (logs + chunk.toString()).slice(-8000); });
    const started = new Promise<void>((resolve, reject) => {
      postgres!.once('spawn', resolve); postgres!.once('error', reject);
    });
    await started;
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (postgres.exitCode !== null) throw new Error(`Test PostgreSQL exited: ${logs}`);
      const result = await execute('pg_isready', ['-h', directory, '-p', '55440']).then(() => true, () => false);
      if (result) { ready = true; break; }
      await delay(100);
    }
    if (!ready) throw new Error(`Test PostgreSQL did not become ready: ${logs}`);
    const url = `postgresql://drivezone_test@localhost/postgres?host=${encodeURIComponent(directory)}&port=55440`;
    const database = new Database(url);
    try { await database.migrate(); } finally { await database.close(); }
    const config = {
      ...readConfig({
        DATABASE_URL: url,
        ALLOWED_ORIGINS: 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173',
        ROOM_CAPACITY: '3', INTEREST_RADIUS: '20', RECONNECT_SECONDS: '5',
      }),
      PORT: port,
    };
    game = await createGameServer(config);
    await game.server.listen(port, '127.0.0.1');
    const address = game.server.transport.server?.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    return { ...game, config, close, endpoint: `http://127.0.0.1:${address.port}`, directory };
  } catch (error) {
    await close();
    throw error;
  }
}
