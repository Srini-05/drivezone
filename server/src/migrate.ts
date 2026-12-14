import { readConfig } from './config.ts';
import { Database } from './database.ts';

const database = new Database(readConfig().DATABASE_URL);
try {
  await database.migrate();
  console.info('DriveZone account/session schema is ready.');
} finally {
  await database.close();
}
