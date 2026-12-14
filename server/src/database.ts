import { Pool } from 'pg';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';

export const AVATARS = ['lime', 'blue', 'coral', 'gold'] as const;
export type Avatar = typeof AVATARS[number];
export interface Profile {
  id: string;
  username: string;
  avatar: Avatar;
  xp: number;
  level: number;
  wallet: number;
  ownedVehicles: string[];
  selectedVehicle: string;
  achievements: string[];
}
interface AccountRow {
  id: string;
  username: string;
  password_hash: string;
  avatar: Avatar;
  xp: number;
  wallet: number;
  owned_vehicles: string[];
  selected_vehicle: string;
  achievements: string[];
}
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const derive = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
    (error, key) => error ? reject(error) : resolve(key));
});
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) throw new Error('Invalid stored password hash.');
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function profile(row: AccountRow): Profile {
  return {
    id: row.id, username: row.username, avatar: row.avatar, xp: row.xp,
    level: 1, wallet: row.wallet, ownedVehicles: row.owned_vehicles,
    selectedVehicle: row.selected_vehicle, achievements: row.achievements,
  };
}

export class Database {
  readonly pool: Pool;
  constructor(url: string) {
    this.pool = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 });
    this.pool.on('error', (error) => console.error('PostgreSQL idle connection failed:', error.message));
  }
  async migrate() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS dz_accounts (
        id uuid PRIMARY KEY,
        username varchar(24) NOT NULL,
        username_key varchar(24) UNIQUE NOT NULL,
        password_hash text NOT NULL,
        avatar text NOT NULL DEFAULT 'lime' CHECK (avatar IN ('lime','blue','coral','gold')),
        xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
        wallet integer NOT NULL DEFAULT 3500 CHECK (wallet >= 0),
        owned_vehicles text[] NOT NULL DEFAULT ARRAY['volt','mountainbike'],
        selected_vehicle text NOT NULL DEFAULT 'volt',
        achievements text[] NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS dz_sessions (
        token_hash char(64) PRIMARY KEY,
        account_id uuid NOT NULL REFERENCES dz_accounts(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX IF NOT EXISTS dz_sessions_account ON dz_sessions(account_id);
      CREATE INDEX IF NOT EXISTS dz_sessions_expiry ON dz_sessions(expires_at);
    `);
  }
  async register(username: string, password: string, avatar: Avatar): Promise<Profile> {
    const result = await this.pool.query<AccountRow>(
      `INSERT INTO dz_accounts (id,username,username_key,password_hash,avatar)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [randomUUID(), username, username.toLowerCase(), await hashPassword(password), avatar],
    );
    return profile(result.rows[0]!);
  }
  async login(username: string, password: string): Promise<Profile | null> {
    const result = await this.pool.query<AccountRow>('SELECT * FROM dz_accounts WHERE username_key=$1', [username.toLowerCase()]);
    const row = result.rows[0];
    // Perform the same expensive derivation for unknown accounts.
    const valid = await verifyPassword(password, row?.password_hash ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`);
    return row && valid ? profile(row) : null;
  }
  async session(accountId: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    await this.pool.query('DELETE FROM dz_sessions WHERE expires_at <= now()');
    await this.pool.query('INSERT INTO dz_sessions VALUES ($1,$2,now()+interval \'7 days\')', [digest(token), accountId]);
    return token;
  }
  async authenticate(token: unknown): Promise<Profile | null> {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
    const result = await this.pool.query<AccountRow>(
      `SELECT a.* FROM dz_accounts a JOIN dz_sessions s ON a.id=s.account_id
       WHERE s.token_hash=$1 AND s.expires_at>now()`, [digest(token)],
    );
    return result.rows[0] ? profile(result.rows[0]) : null;
  }
  async logout(token: string) {
    await this.pool.query('DELETE FROM dz_sessions WHERE token_hash=$1', [digest(token)]);
  }
  async ready() { await this.pool.query('SELECT 1 FROM dz_accounts LIMIT 1'); }
  async close() { await this.pool.end(); }
}
