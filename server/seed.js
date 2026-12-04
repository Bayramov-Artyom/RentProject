import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pool, withTx } from './db.js';
import { uploadsRoot } from './uploads.js';

const DEMO_EGRN_KEY = 'demo-egrn.pdf';

function ensureEgrnFile() {
  const filePath = path.join(uploadsRoot, DEMO_EGRN_KEY);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(
      filePath,
      '%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
    );
  }
  return DEMO_EGRN_KEY;
}

function at(dayOffset, hours, minutes = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

async function insertSeed(client, hashes) {
  const ids = {
    owner: crypto.randomUUID(),
    admin: crypto.randomUUID(),
    employee: crypto.randomUUID(),
    user: crypto.randomUUID(),
    siteAdmin: crypto.randomUUID(),
    org: crypto.randomUUID(),
  };

  const people = [
    [ids.owner, 'owner@example.com', hashes.owner, 'Иван Владелец', 'USER'],
    [ids.admin, 'admin@example.com', hashes.admin, 'Мария Админ', 'USER'],
    [ids.employee, 'employee@example.com', hashes.employee, 'Пётр Сотрудник', 'USER'],
    [ids.user, 'user@example.com', hashes.user, 'Алексей Пользователь', 'USER'],
    [ids.siteAdmin, 'siteadmin@example.com', hashes.siteAdmin, 'Админ Площадки', 'GLOBAL_ADMIN'],
  ];
  for (const [id, email, passwordHash, name, role] of people) {
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, entity_type, role) VALUES ($1, $2, $3, $4, 'LEGAL_ENTITY', $5)`,
      [id, email, passwordHash, name, role],
    );
  }

  await client.query(
    `INSERT INTO organizations (id, name, slug, description, entity_type, owner_id)
     VALUES ($1, $2, 'alfa', $3, 'LEGAL_ENTITY', $4)`,
    [ids.org, 'Бизнес-центр "Альфа"', 'Современный бизнес-центр с переговорными, офисами и конференц-залами', ids.owner],
  );

  const now = new Date().toISOString();
  const members = [
    [ids.owner, 'OWNER'],
    [ids.admin, 'ADMIN'],
    [ids.employee, 'EMPLOYEE'],
  ];
  for (const [userId, role] of members) {
    await client.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, invited_at, joined_at, status)
       VALUES ($1, $2, $3, $4, $5, $5, 'ACTIVE')`,
      [crypto.randomUUID(), ids.org, userId, role, now],
    );
  }

  const rooms = [
    {
      key: 'room1',
      name: 'Переговорная "Старт"',
      slug: 'peregovernaya-start',
      description: 'Уютная переговорная комната с современным оборудованием. Подходит для совещаний, презентаций и видеоконференций. Оборудована проектором, белой доской и системой видеосвязи.',
      address: 'ул. Ленина, 10, офис 101',
      capacity: 8,
      area: 25,
      roomType: 'MEETING_ROOM',
      visibility: 'PUBLIC',
      rentType: 'HOURLY',
      pricePerHour: 1500,
      min: 60,
      status: 'ACTIVE',
      photos: [
        'https://placehold.co/800x600/1E3932/D6C093?text=%D0%9F%D0%B5%D1%80%D0%B5%D0%B3%D0%BE%D0%B2%D0%BE%D1%80%D0%BD%D0%B0%D1%8F+%D0%A1%D1%82%D0%B0%D1%80%D1%82',
        'https://placehold.co/800x600/182521/E2D0AA?text=%D0%92%D0%B8%D0%B4+2',
        'https://placehold.co/800x600/2D403A/F7F5EF?text=%D0%92%D0%B8%D0%B4+3',
      ],
    },
    {
      key: 'room2',
      name: 'Конференц-зал "Форум"',
      slug: 'konferents-zal-forum',
      description: 'Просторный конференц-зал для крупных мероприятий, конференций и тренингов. Оснащён профессиональной звуковой системой, проектором и экраном. Вместимость до 50 человек.',
      address: 'ул. Ленина, 10, офис 102',
      capacity: 50,
      area: 120,
      roomType: 'HALL',
      visibility: 'PUBLIC',
      rentType: 'HOURLY',
      pricePerHour: 5000,
      min: 120,
      status: 'ACTIVE',
      photos: [
        'https://placehold.co/800x600/14241F/D6C093?text=%D0%9A%D0%BE%D0%BD%D1%84%D0%B5%D1%80%D0%B5%D0%BD%D1%86-%D0%B7%D0%B0%D0%BB+%D0%A4%D0%BE%D1%80%D1%83%D0%BC',
        'https://placehold.co/800x600/1E3932/E2D0AA?text=%D0%A1%D1%86%D0%B5%D0%BD%D0%B0',
        'https://placehold.co/800x600/3A4F47/F2F4F2?text=%D0%97%D1%80%D0%B8%D1%82%D0%B5%D0%BB%D1%8C%D0%BD%D1%8B%D0%B9+%D0%B7%D0%B0%D0%BB',
      ],
    },
    {
      key: 'room3',
      name: 'Офис на 10 мест',
      slug: 'ofis-na-10-mest',
      description: 'Светлый офис с панорамными окнами. Включает мебель, интернет, климат-контроль. Идеально для небольшой команды.',
      address: 'ул. Ленина, 10, офис 201',
      capacity: 10,
      area: 45,
      roomType: 'OFFICE',
      visibility: 'PUBLIC',
      rentType: 'MONTHLY',
      pricePerMonth: 80000,
      min: 30,
      status: 'ACTIVE',
      photos: [
        'https://placehold.co/800x600/2D403A/D6C093?text=%D0%9E%D1%84%D0%B8%D1%81+10+%D0%BC%D0%B5%D1%81%D1%82',
        'https://placehold.co/800x600/182521/C9B07C?text=%D0%A0%D0%B0%D0%B1%D0%BE%D1%87%D0%B0%D1%8F+%D0%B7%D0%BE%D0%BD%D0%B0',
      ],
    },
    {
      key: 'room4',
      name: 'Переговорная для сотрудников',
      slug: 'peregovernaya-dlya-sotrudnikov',
      description: 'Переговорная комната для внутренних совещаний сотрудников. Бесплатно для сотрудников организации.',
      address: 'ул. Ленина, 10, офис 103',
      capacity: 6,
      area: 18,
      roomType: 'MEETING_ROOM',
      visibility: 'EMPLOYEES_ONLY',
      rentType: 'HOURLY',
      pricePerHour: 0,
      min: 30,
      status: 'ACTIVE',
      photos: ['https://placehold.co/800x600/1E3932/E2D0AA?text=%D0%9F%D0%B5%D1%80%D0%B5%D0%B3%D0%BE%D0%B2%D0%BE%D1%80%D0%BD%D0%B0%D1%8F+%D1%81%D0%BE%D1%82%D1%80%D1%83%D0%B4%D0%BD%D0%B8%D0%BA%D0%BE%D0%B2'],
    },
    {
      key: 'room5',
      name: 'Зона отдыха',
      slug: 'zona-otdykha',
      description: 'Комфортная зона отдыха для сотрудников. Диваны, настольные игры, кухня. Только для сотрудников.',
      address: 'ул. Ленина, 10, офис 104',
      capacity: 15,
      area: 40,
      roomType: 'STUDIO',
      visibility: 'EMPLOYEES_ONLY',
      rentType: 'HOURLY',
      pricePerHour: 0,
      min: 30,
      status: 'ACTIVE',
      photos: ['https://placehold.co/800x600/243832/D6C093?text=%D0%97%D0%BE%D0%BD%D0%B0+%D0%BE%D1%82%D0%B4%D1%8B%D1%85%D0%B0'],
    },
    {
      key: 'room6',
      name: 'Складское помещение',
      slug: 'skladskoe-pomeshchenie',
      description: 'Складское помещение для хранения товаров и оборудования.',
      address: 'ул. Ленина, 10, подвал',
      capacity: 5,
      area: 80,
      roomType: 'WAREHOUSE',
      visibility: 'PUBLIC',
      rentType: 'MONTHLY',
      pricePerMonth: 30000,
      min: 30,
      status: 'INACTIVE',
      photos: ['https://placehold.co/800x600/2D403A/A3B2AC?text=%D0%A1%D0%BA%D0%BB%D0%B0%D0%B4'],
    },
  ];

  for (const room of rooms) {
    const id = crypto.randomUUID();
    ids[room.key] = id;
    const isPublic = room.visibility === 'PUBLIC';
    const publicationStatus = isPublic && room.status === 'ACTIVE' ? 'APPROVED' : isPublic ? 'DRAFT' : 'APPROVED';
    await client.query(
      `INSERT INTO rooms (
        id, organization_id, name, slug, description, address, city, capacity, area,
        room_type, visibility, rent_type, price_per_hour, price_per_day, price_per_week, price_per_month,
        currency, min_booking_duration, open_time, close_time, status, publication_status, not_apartment_confirmed,
        egrn_storage_key, egrn_file_name, egrn_uploaded_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, 'Москва', $7, $8,
        $9, $10, $11, $12, $13, $14, $15,
        'RUB', 60, '09:00', '21:00', $16, $17, $18,
        $19, $20, CASE WHEN $18 THEN now() ELSE NULL END
      )`,
      [
        id, ids.org, room.name, room.slug, room.description, room.address, room.capacity, room.area,
        room.roomType, room.visibility, room.rentType,
        room.pricePerHour ?? null, room.pricePerDay ?? null, room.pricePerWeek ?? null, room.pricePerMonth ?? null,
        room.status, publicationStatus,
        isPublic,
        isPublic ? DEMO_EGRN_KEY : null,
        isPublic ? 'demo-egrn.pdf' : null,
      ],
    );
    for (let index = 0; index < room.photos.length; index += 1) {
      await client.query(
        `INSERT INTO room_photos (id, room_id, url, sort_order) VALUES ($1, $2, $3, $4)`,
        [crypto.randomUUID(), id, room.photos[index], index],
      );
    }
  }

  const bookings = [
    {
      key: 'pending',
      room: 'room1',
      user: ids.user,
      starts: at(1, 10),
      ends: at(1, 12),
      status: 'PENDING',
      paymentStatus: 'PENDING',
      total: 3000,
      comment: 'Нужна переговорная для встречи с клиентами',
    },
    {
      room: 'room2',
      user: ids.user,
      starts: at(2, 14),
      ends: at(2, 18),
      status: 'CONFIRMED',
      paymentStatus: 'PENDING',
      total: 20000,
      comment: 'Корпоративный тренинг',
    },
    {
      room: 'room1',
      user: ids.employee,
      starts: at(7, 9),
      ends: at(7, 11),
      status: 'AWAITING_PAYMENT',
      paymentStatus: 'AWAITING',
      method: 'BANK_TRANSFER',
      instructions: 'Перевод на р/с 40702810000000012345, Банк Сбербанк, БИК 044525225',
      total: 3000,
    },
    {
      key: 'completedHall',
      room: 'room2',
      user: ids.user,
      starts: at(-14, 10),
      ends: at(-14, 14),
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      method: 'INVOICE',
      total: 20000,
    },
    {
      room: 'room1',
      user: ids.user,
      starts: at(-7, 15),
      ends: at(-7, 17),
      status: 'CANCELLED',
      paymentStatus: 'NOT_REQUIRED',
      total: 3000,
      rejection: 'Помещение занято',
    },
    {
      key: 'completedRoom',
      room: 'room1',
      user: ids.employee,
      starts: at(-7, 10),
      ends: at(-7, 12),
      status: 'COMPLETED',
      paymentStatus: 'NOT_REQUIRED',
      total: 0,
    },
    {
      room: 'room1',
      user: ids.user,
      starts: at(-3, 14),
      ends: at(-3, 16),
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      method: 'ONSITE',
      total: 3000,
    },
  ];

  for (const booking of bookings) {
    const id = crypto.randomUUID();
    if (booking.key) ids[booking.key] = id;
    await client.query(
      `INSERT INTO bookings (
        id, room_id, user_id, organization_id, starts_at, ends_at, status,
        payment_method, payment_status, payment_instructions, total_price, comment, rejection_reason
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id, ids[booking.room], booking.user, ids.org, booking.starts, booking.ends, booking.status,
        booking.method ?? null, booking.paymentStatus, booking.instructions ?? null, booking.total,
        booking.comment ?? null, booking.rejection ?? null,
      ],
    );
  }

  await client.query(
    `INSERT INTO reviews (id, room_id, user_id, booking_id, rating, text, created_at)
     VALUES ($1,$2,$3,$4,5,$5,$6)`,
    [
      crypto.randomUUID(), ids.room2, ids.user, ids.completedHall,
      'Отличный зал: звук, свет и вместимость полностью соответствуют описанию. Удобно для тренингов.',
      at(-5, 12),
    ],
  );
  await client.query(
    `INSERT INTO reviews (id, room_id, user_id, booking_id, rating, text, created_at)
     VALUES ($1,$2,$3,$4,4,$5,$6)`,
    [
      crypto.randomUUID(), ids.room1, ids.employee, ids.completedRoom,
      'Уютная переговорная, всё оборудование работает. Единственный минус — шум из коридора.',
      at(-3, 11),
    ],
  );
}

async function ensureSiteAdmin() {
  if (process.argv.includes('--serve') && process.env.SEED_DEMO !== '1') return;

  const email = 'siteadmin@example.com';
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    await pool.query(`UPDATE users SET role = 'GLOBAL_ADMIN', updated_at = now() WHERE email = $1`, [email]);
    return;
  }
  const passwordHash = await bcrypt.hash('SiteAdmin123!', 12);
  await pool.query(
    `INSERT INTO users (id, email, password_hash, name, entity_type, role)
     VALUES ($1, $2, $3, 'Админ Площадки', 'LEGAL_ENTITY', 'GLOBAL_ADMIN')`,
    [crypto.randomUUID(), email, passwordHash],
  );
  console.log('Создан демо-аккаунт администратора площадки: siteadmin@example.com');
}

export async function seedIfEmpty() {
  ensureEgrnFile();
  const existing = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  if (existing.rows[0].n > 0) {
    await ensureSiteAdmin();
    return;
  }

  const hashes = {
    owner: await bcrypt.hash('owner123', 12),
    admin: await bcrypt.hash('admin123', 12),
    employee: await bcrypt.hash('employee123', 12),
    user: await bcrypt.hash('user123', 12),
    siteAdmin: await bcrypt.hash('SiteAdmin123!', 12),
  };

  const seeded = await withTx(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(84218421)');
    const again = await client.query('SELECT COUNT(*)::int AS n FROM users');
    if (again.rows.length > 0) return false;
    await insertSeed(client, hashes);
    return true;
  });

  if (seeded) console.log('В rent_database добавлены демо-организация, помещения и заявки.');
  await ensureSiteAdmin();
}
