import crypto from 'crypto';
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
  entity_type TEXT NOT NULL DEFAULT 'INDIVIDUAL' CHECK (entity_type IN ('INDIVIDUAL', 'LEGAL_ENTITY')),
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('GLOBAL_ADMIN', 'USER')),
  totp_secret TEXT,
  totp_enabled BOOLEAN NOT NULL DEFAULT false,
  blocked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_challenges (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('totp_login')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo TEXT,
  entity_type TEXT NOT NULL DEFAULT 'INDIVIDUAL' CHECK (entity_type IN ('INDIVIDUAL', 'LEGAL_ENTITY')),
  owner_id TEXT NOT NULL REFERENCES users(id),
  trusted BOOLEAN NOT NULL DEFAULT false,
  trusted_at TIMESTAMPTZ,
  trusted_by TEXT,
  employee_discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0
    CHECK (employee_discount_percent >= 0 AND employee_discount_percent <= 100),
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
  min_booking_duration INTEGER NOT NULL DEFAULT 60,
  max_booking_duration INTEGER,
  open_time TEXT NOT NULL DEFAULT '09:00',
  close_time TEXT NOT NULL DEFAULT '21:00',
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
  publication_status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (publication_status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')),
  publication_note TEXT,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  not_apartment_confirmed BOOLEAN NOT NULL DEFAULT false,
  egrn_storage_key TEXT,
  egrn_file_name TEXT,
  egrn_uploaded_at TIMESTAMPTZ,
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
  original_price NUMERIC(12, 2),
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  comment TEXT,
  rejection_reason TEXT,
  chat_claimed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  chat_claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS booking_messages (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'BOOKING_CREATED', 'BOOKING_CONFIRMED', 'BOOKING_REJECTED', 'BOOKING_AWAITING_PAYMENT',
    'BOOKING_PAID', 'BOOKING_CANCELLED', 'BOOKING_MESSAGE', 'BOOKING_CHAT_OPEN'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  booking_id TEXT REFERENCES bookings(id) ON DELETE CASCADE,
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
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS bookings_room_idx ON bookings (room_id);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_org_idx ON bookings (organization_id);
CREATE INDEX IF NOT EXISTS booking_messages_booking_idx ON booking_messages (booking_id, created_at);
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

  // Миграции для уже существующей rent_database.
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS entity_type TEXT`);
  await pool.query(`UPDATE users SET entity_type = 'INDIVIDUAL' WHERE entity_type IS NULL`);
  await pool.query(`ALTER TABLE users ALTER COLUMN entity_type SET DEFAULT 'INDIVIDUAL'`);
  await pool.query(`ALTER TABLE users ALTER COLUMN entity_type SET NOT NULL`);

  await pool.query(`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS entity_type TEXT`);
  await pool.query(`UPDATE organizations SET entity_type = 'LEGAL_ENTITY' WHERE entity_type IS NULL`);
  await pool.query(`ALTER TABLE organizations ALTER COLUMN entity_type SET DEFAULT 'INDIVIDUAL'`);
  await pool.query(`ALTER TABLE organizations ALTER COLUMN entity_type SET NOT NULL`);

  await pool.query(`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trusted BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trusted_at TIMESTAMPTZ`);
  await pool.query(`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trusted_by TEXT`);
  await pool.query(`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS employee_discount_percent NUMERIC(5, 2)`);
  await pool.query(`UPDATE organizations SET employee_discount_percent = 0 WHERE employee_discount_percent IS NULL`);
  await pool.query(`ALTER TABLE organizations ALTER COLUMN employee_discount_percent SET DEFAULT 0`);
  await pool.query(`ALTER TABLE organizations ALTER COLUMN employee_discount_percent SET NOT NULL`);

  await pool.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS original_price NUMERIC(12, 2)`);
  await pool.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5, 2) DEFAULT 0`);
  await pool.query(`UPDATE bookings SET discount_percent = 0 WHERE discount_percent IS NULL`);
  await pool.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS chat_claimed_by TEXT`);
  await pool.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS chat_claimed_at TIMESTAMPTZ`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS booking_messages (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS booking_messages_booking_idx ON booking_messages (booking_id, created_at)`);
  await pool.query(`ALTER TABLE room_photos ADD COLUMN IF NOT EXISTS mime_type TEXT`);
  await pool.query(`ALTER TABLE room_photos ADD COLUMN IF NOT EXISTS data BYTEA`);

  // После отказа от «деактивации» возвращаем в каталог одобренные публичные объявления.
  await pool.query(`
    UPDATE rooms
    SET status = 'ACTIVE', updated_at = now()
    WHERE visibility = 'PUBLIC'
      AND publication_status = 'APPROVED'
      AND status = 'INACTIVE'
  `);

  await pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS booking_id TEXT`);
  await pool.query(`
    DO $$
    BEGIN
      ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
      ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
        'BOOKING_CREATED', 'BOOKING_CONFIRMED', 'BOOKING_REJECTED', 'BOOKING_AWAITING_PAYMENT',
        'BOOKING_PAID', 'BOOKING_CANCELLED', 'BOOKING_MESSAGE', 'BOOKING_CHAT_OPEN'
      ));
    EXCEPTION WHEN others THEN NULL;
    END $$;
  `);

  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS not_apartment_confirmed BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS egrn_storage_key TEXT`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS egrn_file_name TEXT`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS egrn_uploaded_at TIMESTAMPTZ`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS open_time TEXT`);
  await pool.query(`UPDATE rooms SET open_time = '09:00' WHERE open_time IS NULL`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN open_time SET DEFAULT '09:00'`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN open_time SET NOT NULL`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS close_time TEXT`);
  await pool.query(`UPDATE rooms SET close_time = '21:00' WHERE close_time IS NULL`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN close_time SET DEFAULT '21:00'`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN close_time SET NOT NULL`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS publication_status TEXT`);
  await pool.query(`UPDATE rooms SET publication_status = CASE
    WHEN visibility = 'PUBLIC' AND status = 'ACTIVE' THEN 'APPROVED'
    WHEN visibility = 'PUBLIC' AND egrn_storage_key IS NOT NULL THEN 'PENDING_REVIEW'
    ELSE 'DRAFT'
  END WHERE publication_status IS NULL`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN publication_status SET DEFAULT 'DRAFT'`);
  await pool.query(`ALTER TABLE rooms ALTER COLUMN publication_status SET NOT NULL`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS publication_note TEXT`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ`);
  await pool.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS reviewed_by TEXT`);

  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_challenges (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK (purpose IN ('totp_login')),
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS auth_challenges_user_idx ON auth_challenges (user_id)`);

  // Суперадмины площадки: список email через запятую в GLOBAL_ADMIN_EMAILS.
  const adminEmails = String(process.env.GLOBAL_ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (adminEmails.length > 0) {
    await pool.query(
      `UPDATE users SET role = 'GLOBAL_ADMIN', updated_at = now() WHERE lower(email) = ANY($1::text[])`,
      [adminEmails],
    );
  }

  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'sessions' AND column_name = 'token'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'sessions' AND column_name = 'token_hash'
      ) THEN
        DELETE FROM sessions;
        ALTER TABLE sessions RENAME COLUMN token TO token_hash;
      END IF;
    END $$;
  `);

  // Демо-выписки из старого сида: привязываем ключ хранения, не отдавая путь в API.
  await pool.query(`
    UPDATE rooms
    SET egrn_storage_key = 'demo-egrn.pdf',
        egrn_file_name = COALESCE(egrn_file_name, 'demo-egrn.pdf'),
        egrn_uploaded_at = COALESCE(egrn_uploaded_at, now()),
        not_apartment_confirmed = true
    WHERE egrn_file_name = 'demo-egrn.pdf' AND egrn_storage_key IS NULL
  `);

  // Публичные объявления без одобрения или без ЕГРН (у недоверенных) не должны быть активными.
  await pool.query(`
    UPDATE rooms r
    SET status = 'INACTIVE'
    FROM organizations o
    WHERE o.id = r.organization_id
      AND r.visibility = 'PUBLIC'
      AND r.status = 'ACTIVE'
      AND (
        r.publication_status IS DISTINCT FROM 'APPROVED'
        OR (
          COALESCE(o.trusted, false) = false
          AND (r.not_apartment_confirmed = false OR r.egrn_storage_key IS NULL)
        )
      )
  `);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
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
  const tokenHash = hashToken(token);
  const result = await pool.query(
    `SELECT u.id, u.email, u.name, u.phone, u.entity_type, u.role, u.blocked, u.totp_enabled, u.created_at, u.updated_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  if (result.rows.length === 0) return { user: null, invalid: true };
  if (result.rows[0].blocked) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
    return { user: null, invalid: true };
  }
  return { user: result.rows[0], invalid: false };
}
