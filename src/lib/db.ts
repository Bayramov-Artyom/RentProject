import type { User, Organization, OrganizationMember, Room, Booking, Notification, Review } from '../types';
import { generateId, hashPassword, generateSlug } from './utils';

const DB_KEYS = {
  users: 'rent_users',
  organizations: 'rent_organizations',
  members: 'rent_members',
  rooms: 'rent_rooms',
  bookings: 'rent_bookings',
  notifications: 'rent_notifications',
  reviews: 'rent_reviews',
  initialized: 'rent_db_initialized',
};

function get<T>(key: string): T[] {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

function set<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

// Users
export function getUsers(): User[] { return get<User>(DB_KEYS.users); }
export function getUserById(id: string): User | undefined { return getUsers().find(u => u.id === id); }
export function getUserByEmail(email: string): User | undefined { return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()); }
export function createUser(data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): User {
  const users = getUsers();
  const user: User = { ...data, id: generateId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  users.push(user);
  set(DB_KEYS.users, users);
  return user;
}
export function updateUser(id: string, data: Partial<User>): User | undefined {
  const users = getUsers();
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) return undefined;
  users[idx] = { ...users[idx], ...data, updatedAt: new Date().toISOString() };
  set(DB_KEYS.users, users);
  return users[idx];
}

// Organizations
export function getOrganizations(): Organization[] { return get<Organization>(DB_KEYS.organizations); }
export function getOrgById(id: string): Organization | undefined { return getOrganizations().find(o => o.id === id); }
export function getOrgBySlug(slug: string): Organization | undefined { return getOrganizations().find(o => o.slug === slug); }
export function createOrganization(data: Omit<Organization, 'id' | 'createdAt' | 'updatedAt'>): Organization {
  const orgs = getOrganizations();
  const org: Organization = { ...data, id: generateId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  orgs.push(org);
  set(DB_KEYS.organizations, orgs);
  return org;
}
export function updateOrganization(id: string, data: Partial<Organization>): Organization | undefined {
  const orgs = getOrganizations();
  const idx = orgs.findIndex(o => o.id === id);
  if (idx === -1) return undefined;
  orgs[idx] = { ...orgs[idx], ...data, updatedAt: new Date().toISOString() };
  set(DB_KEYS.organizations, orgs);
  return orgs[idx];
}

// Members
export function getMembers(): OrganizationMember[] { return get<OrganizationMember>(DB_KEYS.members); }
export function getMemberByOrgAndUser(orgId: string, userId: string): OrganizationMember | undefined {
  return getMembers().find(m => m.organizationId === orgId && m.userId === userId);
}
export function getMembersByOrg(orgId: string): OrganizationMember[] {
  return getMembers().filter(m => m.organizationId === orgId);
}
export function getMembersByUser(userId: string): OrganizationMember[] {
  return getMembers().filter(m => m.userId === userId && m.status === 'ACTIVE');
}
export function createMember(data: Omit<OrganizationMember, 'id'>): OrganizationMember {
  const members = getMembers();
  const member: OrganizationMember = { ...data, id: generateId() };
  members.push(member);
  set(DB_KEYS.members, members);
  return member;
}
export function updateMember(id: string, data: Partial<OrganizationMember>): OrganizationMember | undefined {
  const members = getMembers();
  const idx = members.findIndex(m => m.id === id);
  if (idx === -1) return undefined;
  members[idx] = { ...members[idx], ...data };
  set(DB_KEYS.members, members);
  return members[idx];
}
export function deleteMember(id: string): void {
  const members = getMembers().filter(m => m.id !== id);
  set(DB_KEYS.members, members);
}

// Rooms
export function getRooms(): Room[] { return get<Room>(DB_KEYS.rooms); }
export function getRoomById(id: string): Room | undefined { return getRooms().find(r => r.id === id); }
export function getRoomBySlug(slug: string): Room | undefined { return getRooms().find(r => r.slug === slug); }
export function getRoomsByOrg(orgId: string): Room[] { return getRooms().filter(r => r.organizationId === orgId); }
export function createRoom(data: Omit<Room, 'id' | 'createdAt' | 'updatedAt' | 'photos'>): Room {
  const rooms = getRooms();
  const room: Room = { ...data, id: generateId(), photos: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  rooms.push(room);
  set(DB_KEYS.rooms, rooms);
  return room;
}
export function updateRoom(id: string, data: Partial<Room>): Room | undefined {
  const rooms = getRooms();
  const idx = rooms.findIndex(r => r.id === id);
  if (idx === -1) return undefined;
  rooms[idx] = { ...rooms[idx], ...data, updatedAt: new Date().toISOString() };
  set(DB_KEYS.rooms, rooms);
  return rooms[idx];
}

// Bookings
export function getBookings(): Booking[] { return get<Booking>(DB_KEYS.bookings); }
export function getBookingById(id: string): Booking | undefined { return getBookings().find(b => b.id === id); }
export function getBookingsByRoom(roomId: string): Booking[] { return getBookings().filter(b => b.roomId === roomId); }
export function getBookingsByUser(userId: string): Booking[] { return getBookings().filter(b => b.userId === userId); }
export function getBookingsByOrg(orgId: string): Booking[] { return getBookings().filter(b => b.organizationId === orgId); }
export function createBooking(data: Omit<Booking, 'id' | 'createdAt' | 'updatedAt'>): Booking {
  const bookings = getBookings();
  const booking: Booking = { ...data, id: generateId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  bookings.push(booking);
  set(DB_KEYS.bookings, bookings);
  return booking;
}
export function updateBooking(id: string, data: Partial<Booking>): Booking | undefined {
  const bookings = getBookings();
  const idx = bookings.findIndex(b => b.id === id);
  if (idx === -1) return undefined;
  bookings[idx] = { ...bookings[idx], ...data, updatedAt: new Date().toISOString() };
  set(DB_KEYS.bookings, bookings);
  return bookings[idx];
}

// Reviews
export function getReviews(): Review[] { return get<Review>(DB_KEYS.reviews); }
export function getReviewsByRoom(roomId: string): Review[] { return getReviews().filter(r => r.roomId === roomId); }
export function getReviewByBooking(bookingId: string): Review | undefined { return getReviews().find(r => r.bookingId === bookingId); }
export function createReview(data: Omit<Review, 'id' | 'createdAt'>): Review {
  const reviews = getReviews();
  const review: Review = { ...data, id: generateId(), createdAt: new Date().toISOString() };
  reviews.push(review);
  set(DB_KEYS.reviews, reviews);
  return review;
}

// Notifications
export function getNotifications(): Notification[] { return get<Notification>(DB_KEYS.notifications); }
export function getNotificationsByUser(userId: string): Notification[] {
  return getNotifications().filter(n => n.userId === userId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
export function createNotification(data: Omit<Notification, 'id' | 'createdAt'>): Notification {
  const notifs = getNotifications();
  const notif: Notification = { ...data, id: generateId(), createdAt: new Date().toISOString() };
  notifs.push(notif);
  set(DB_KEYS.notifications, notifs);
  return notif;
}
export function markNotificationRead(id: string): void {
  const notifs = getNotifications();
  const idx = notifs.findIndex(n => n.id === id);
  if (idx !== -1) {
    notifs[idx].readAt = new Date().toISOString();
    set(DB_KEYS.notifications, notifs);
  }
}

// Seed data
export function seedDatabase(): void {
  if (localStorage.getItem(DB_KEYS.initialized)) return;

  // Create users
  const owner = createUser({ email: 'owner@example.com', passwordHash: hashPassword('owner123'), name: 'Иван Владелец', role: 'USER' });
  const admin = createUser({ email: 'admin@example.com', passwordHash: hashPassword('admin123'), name: 'Мария Админ', role: 'USER' });
  const employee = createUser({ email: 'employee@example.com', passwordHash: hashPassword('employee123'), name: 'Пётр Сотрудник', role: 'USER' });
  const user = createUser({ email: 'user@example.com', passwordHash: hashPassword('user123'), name: 'Алексей Пользователь', role: 'USER' });

  // Create organization
  const org = createOrganization({
    name: 'Бизнес-центр "Альфа"',
    slug: 'alfa',
    description: 'Современный бизнес-центр с переговорными, офисами и конференц-залами',
    ownerId: owner.id,
  });

  // Create members
  createMember({ organizationId: org.id, userId: owner.id, role: 'OWNER', invitedAt: new Date().toISOString(), joinedAt: new Date().toISOString(), status: 'ACTIVE' });
  createMember({ organizationId: org.id, userId: admin.id, role: 'ADMIN', invitedAt: new Date().toISOString(), joinedAt: new Date().toISOString(), status: 'ACTIVE' });
  createMember({ organizationId: org.id, userId: employee.id, role: 'EMPLOYEE', invitedAt: new Date().toISOString(), joinedAt: new Date().toISOString(), status: 'ACTIVE' });

  // Create rooms
  const now = new Date();
  const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(now); dayAfter.setDate(dayAfter.getDate() + 2);
  const nextWeek = new Date(now); nextWeek.setDate(nextWeek.getDate() + 7);
  const lastWeek = new Date(now); lastWeek.setDate(lastWeek.getDate() - 7);
  const twoWeeksAgo = new Date(now); twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  const room1 = createRoom({
    organizationId: org.id, name: 'Переговорная "Старт"', slug: generateSlug('peregovernaya-start'),
    description: 'Уютная переговорная комната с современным оборудованием. Подходит для совещаний, презентаций и видеоконференций. Оборудована проектором, белой доской и системой видеосвязи.',
    address: 'ул. Ленина, 10, офис 101', city: 'Москва', capacity: 8, area: 25,
    roomType: 'MEETING_ROOM', visibility: 'PUBLIC', rentType: 'HOURLY',
    pricePerHour: 1500, currency: 'RUB', minBookingDuration: 60, status: 'ACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/4F46E5/white?text=Переговорная+Старт', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  const room2 = createRoom({
    organizationId: org.id, name: 'Конференц-зал "Форум"', slug: generateSlug('konferents-zal-forum'),
    description: 'Просторный конференц-зал для крупных мероприятий, конференций и тренингов. Оснащён профессиональной звуковой системой, проектором и экраном. Вместимость до 50 человек.',
    address: 'ул. Ленина, 10, офис 102', city: 'Москва', capacity: 50, area: 120,
    roomType: 'HALL', visibility: 'PUBLIC', rentType: 'HOURLY',
    pricePerHour: 5000, currency: 'RUB', minBookingDuration: 120, status: 'ACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/059669/white?text=Конференц-зал+Форум', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  const room3 = createRoom({
    organizationId: org.id, name: 'Офис на 10 мест', slug: generateSlug('ofis-na-10-mest'),
    description: 'Светлый офис с панорамными окнами. Включает мебель, интернет, климат-контроль. Идеально для небольшой команды.',
    address: 'ул. Ленина, 10, офис 201', city: 'Москва', capacity: 10, area: 45,
    roomType: 'OFFICE', visibility: 'PUBLIC', rentType: 'MONTHLY',
    pricePerMonth: 80000, currency: 'RUB', minBookingDuration: 30, status: 'ACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/D97706/white?text=Офис+10+мест', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  const room4 = createRoom({
    organizationId: org.id, name: 'Переговорная для сотрудников', slug: generateSlug('peregovernaya-dlya-sotrudnikov'),
    description: 'Переговорная комната для внутренних совещаний сотрудников. Бесплатно для сотрудников организации.',
    address: 'ул. Ленина, 10, офис 103', city: 'Москва', capacity: 6, area: 18,
    roomType: 'MEETING_ROOM', visibility: 'EMPLOYEES_ONLY', rentType: 'HOURLY',
    pricePerHour: 0, currency: 'RUB', minBookingDuration: 30, status: 'ACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/7C3AED/white?text=Переговорная+сотрудников', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  const room5 = createRoom({
    organizationId: org.id, name: 'Зона отдыха', slug: generateSlug('zona-otdykha'),
    description: 'Комфортная зона отдыха для сотрудников. Диваны, настольные игры, кухня. Только для сотрудников.',
    address: 'ул. Ленина, 10, офис 104', city: 'Москва', capacity: 15, area: 40,
    roomType: 'STUDIO', visibility: 'EMPLOYEES_ONLY', rentType: 'HOURLY',
    pricePerHour: 0, currency: 'RUB', minBookingDuration: 30, status: 'ACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/EC4899/white?text=Зона+отдыха', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  createRoom({
    organizationId: org.id, name: 'Складское помещение', slug: generateSlug('skladskoe-pomeshchenie'),
    description: 'Складское помещение для хранения товаров и оборудования.',
    address: 'ул. Ленина, 10, подвал', city: 'Москва', capacity: 5, area: 80,
    roomType: 'WAREHOUSE', visibility: 'PUBLIC', rentType: 'MONTHLY',
    pricePerMonth: 30000, currency: 'RUB', minBookingDuration: 30, status: 'INACTIVE',
    photos: [{ id: generateId(), roomId: '', url: 'https://placehold.co/800x600/6B7280/white?text=Склад', sortOrder: 0, createdAt: new Date().toISOString() }],
  } as any);

  // Create bookings
  // 1. PENDING - user books room1 for tomorrow
  createBooking({
    roomId: room1.id, userId: user.id, organizationId: org.id,
    startsAt: new Date(tomorrow.setHours(10, 0, 0, 0)).toISOString(),
    endsAt: new Date(tomorrow.setHours(12, 0, 0, 0)).toISOString(),
    status: 'PENDING', paymentStatus: 'PENDING', totalPrice: 3000,
    comment: 'Нужна переговорная для встречи с клиентами',
  });

  // 2. CONFIRMED - user books room2
  createBooking({
    roomId: room2.id, userId: user.id, organizationId: org.id,
    startsAt: new Date(dayAfter.setHours(14, 0, 0, 0)).toISOString(),
    endsAt: new Date(dayAfter.setHours(18, 0, 0, 0)).toISOString(),
    status: 'CONFIRMED', paymentStatus: 'PENDING', totalPrice: 20000,
    comment: 'Корпоративный тренинг',
  });

  // 3. AWAITING_PAYMENT
  createBooking({
    roomId: room1.id, userId: employee.id, organizationId: org.id,
    startsAt: new Date(nextWeek.setHours(9, 0, 0, 0)).toISOString(),
    endsAt: new Date(nextWeek.setHours(11, 0, 0, 0)).toISOString(),
    status: 'AWAITING_PAYMENT', paymentStatus: 'AWAITING',
    paymentMethod: 'BANK_TRANSFER', paymentInstructions: 'Перевод на р/с 40702810000000012345, Банк Сбербанк, БИК 044525225',
    totalPrice: 3000,
  });

  // 4. COMPLETED (past) — можно оставить отзыв
  const completedBooking = createBooking({
    roomId: room2.id, userId: user.id, organizationId: org.id,
    startsAt: new Date(twoWeeksAgo.setHours(10, 0, 0, 0)).toISOString(),
    endsAt: new Date(twoWeeksAgo.setHours(14, 0, 0, 0)).toISOString(),
    status: 'COMPLETED', paymentStatus: 'PAID', paymentMethod: 'INVOICE',
    totalPrice: 20000,
  });

  // 5. CANCELLED
  createBooking({
    roomId: room1.id, userId: user.id, organizationId: org.id,
    startsAt: new Date(lastWeek.setHours(15, 0, 0, 0)).toISOString(),
    endsAt: new Date(lastWeek.setHours(17, 0, 0, 0)).toISOString(),
    status: 'CANCELLED', paymentStatus: 'NOT_REQUIRED', totalPrice: 3000,
    rejectionReason: 'Помещение занято',
  });

  // 6. Ещё одна завершённая аренда для отзывов на room1
  const completedRoom1 = createBooking({
    roomId: room1.id, userId: employee.id, organizationId: org.id,
    startsAt: new Date(lastWeek.setHours(10, 0, 0, 0)).toISOString(),
    endsAt: new Date(lastWeek.setHours(12, 0, 0, 0)).toISOString(),
    status: 'COMPLETED', paymentStatus: 'NOT_REQUIRED',
    totalPrice: 0,
  });

  const threeDaysAgo = new Date(now); threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
  const fiveDaysAgo = new Date(now); fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

  createReview({
    roomId: room2.id, userId: user.id, bookingId: completedBooking.id, rating: 5,
    text: 'Отличный зал: звук, свет и вместимость полностью соответствуют описанию. Удобно для тренингов.',
  });
  // Подправим дату отзыва для демо-сортировки
  const reviews = getReviews();
  reviews[0].createdAt = fiveDaysAgo.toISOString();
  set(DB_KEYS.reviews, reviews);

  createReview({
    roomId: room1.id, userId: employee.id, bookingId: completedRoom1.id, rating: 4,
    text: 'Уютная переговорная, всё оборудование работает. Единственный минус — шум из коридора.',
  });
  const reviews2 = getReviews();
  reviews2[1].createdAt = threeDaysAgo.toISOString();
  set(DB_KEYS.reviews, reviews2);

  // Завершённая аренда без отзыва — user сможет оставить отзыв на room1
  createBooking({
    roomId: room1.id, userId: user.id, organizationId: org.id,
    startsAt: new Date(threeDaysAgo.setHours(14, 0, 0, 0)).toISOString(),
    endsAt: new Date(threeDaysAgo.setHours(16, 0, 0, 0)).toISOString(),
    status: 'COMPLETED', paymentStatus: 'PAID', paymentMethod: 'ONSITE',
    totalPrice: 3000,
  });

  localStorage.setItem(DB_KEYS.initialized, 'true');
}

export function resetDatabase(): void {
  Object.values(DB_KEYS).forEach(key => localStorage.removeItem(key));
  seedDatabase();
}

export function isInitialized(): boolean {
  return !!localStorage.getItem(DB_KEYS.initialized);
}
