import pg from 'pg';
import { loadEnv } from './env.js';

loadEnv();

const { Pool, Client } = pg;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export let pool;
let databaseName = 'rent_database';

const FORBIDDEN_DATABASES = new Set(['postgres', 'template0', 'template1']);

function assertDatabaseName(name) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Некорректное имя базы «${name}»`);
  }
  if (FORBIDDEN_DATABASES.has(name)) {
    throw new Error(`Нельзя создавать таблицы приложения в базе «${name}»`);
  }
}

function connectionConfig(database) {
  return {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD,
    database,
    max: 10,
    application_name: 'arendapro',
  };
}

async function ensureDatabase(name) {
  const admin = new Client(connectionConfig('postgres'));
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (exists.rows.length === 0) {
      await admin.query(`CREATE DATABASE "${name}"`);
      console.log(`Создана база ${name}. Остальные базы не изменялись.`);
    }
  } finally {
    await admin.end();
  }
}

export function currentDatabaseName() {
  return databaseName;
}

export async function initDb() {
  if (process.env.DATABASE_URL) {
    const fromUrl = decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.replace(/^\//, ''));
    databaseName = process.env.PGDATABASE || 'rent_database';
    assertDatabaseName(databaseName);
    if (fromUrl !== databaseName) {
      throw new Error(`DATABASE_URL указывает на «${fromUrl}», а приложению нужна база «${databaseName}»`);
    }
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, application_name: 'arendapro' });
  } else {
    if (!process.env.PGPASSWORD) {
      throw new Error('Не задан PGPASSWORD. Создайте файл .env по образцу .env.example.');
    }
    databaseName = process.env.PGDATABASE || 'rent_database';
    assertDatabaseName(databaseName);
    await ensureDatabase(databaseName);
    pool = new Pool(connectionConfig(databaseName));
  }

  const current = await pool.query('SELECT current_database() AS name');
  const connected = current.rows[0].name;
  if (connected !== databaseName) {
    throw new Error(`Подключение открыто к «${connected}», ожидалась «${databaseName}»`);
  }
  await migrate();
  return pool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('GLOBAL_ADMIN', 'USER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo TEXT,
  owner_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_members (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'EMPLOYEE')),
  invited_at TIMESTAMPTZ NOT NULL,
  joined_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('INVITED', 'ACTIVE', 'BLOCKED')),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  area NUMERIC(10, 2),
  room_type TEXT NOT NULL CHECK (room_type IN ('MEETING_ROOM', 'OFFICE', 'HALL', 'WAREHOUSE', 'STUDIO', 'OTHER')),
  visibility TEXT NOT NULL CHECK (visibility IN ('PUBLIC', 'EMPLOYEES_ONLY', 'UNLISTED')),
  rent_type TEXT NOT NULL CHECK (rent_type IN ('HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY')),
  price_per_hour NUMERIC(12, 2),
  price_per_day NUMERIC(12, 2),
  price_per_week NUMERIC(12, 2),
  price_per_month NUMERIC(12, 2),
  currency TEXT NOT NULL DEFAULT 'RUB',
  min_booking_duration INTEGER NOT NULL,
  max_booking_duration INTEGER,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS room_photos (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID', 'COMPLETED', 'CANCELLED', 'REJECTED')),
  payment_method TEXT CHECK (payment_method IS NULL OR payment_method IN ('ONSITE', 'INVOICE', 'BANK_TRANSFER', 'EXTERNAL_LINK', 'SBP_QR', 'MANUAL')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('NOT_REQUIRED', 'PENDING', 'AWAITING', 'PAID', 'REFUNDED')),
  payment_instructions TEXT,
  payment_reference TEXT,
  total_price NUMERIC(12, 2) NOT NULL,
  comment TEXT,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('BOOKING_CREATED', 'BOOKING_CONFIRMED', 'BOOKING_REJECTED', 'BOOKING_AWAITING_PAYMENT', 'BOOKING_PAID', 'BOOKING_CANCELLED')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS bookings_room_idx ON bookings (room_id);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_org_idx ON bookings (organization_id);
CREATE INDEX IF NOT EXISTS members_user_idx ON organization_members (user_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id);
CREATE INDEX IF NOT EXISTS reviews_room_idx ON reviews (room_id);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
`;

async function migrate() {
  const statements = SCHEMA_SQL
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) {
    await pool.query(statement);
  }
}

export async function withTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* соединение уже закрыто */ }
    throw error;
  } finally {
    client.release();
  }
}

export async function userFromToken(token) {
  if (!token) return { user: null, invalid: false };
  const result = await pool.query(
    `SELECT u.id, u.email, u.name, u.phone, u.role, u.created_at, u.updated_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token],
  );
  if (result.rows.length === 0) return { user: null, invalid: true };
  return { user: result.rows[0], invalid: false };
}
