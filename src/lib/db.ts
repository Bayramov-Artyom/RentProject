import type {
  Booking,
  Notification,
  Organization,
  OrganizationMember,
  Review,
  Room,
  User,
} from '../types';

export interface AppState {
  users: User[];
  organizations: Organization[];
  members: OrganizationMember[];
  rooms: Room[];
  bookings: Booking[];
  notifications: Notification[];
  reviews: Review[];
}

type ApiPayload = {
  user?: User | null;
  state?: AppState;
  token?: string;
  invalidToken?: boolean;
  error?: string;
  organization?: Organization;
  room?: Room;
  booking?: Booking;
  member?: OrganizationMember;
  review?: Review;
};

const TOKEN_KEY = 'rent_token';
const emptyState = (): AppState => ({
  users: [],
  organizations: [],
  members: [],
  rooms: [],
  bookings: [],
  notifications: [],
  reviews: [],
});

let state: AppState = emptyState();
let me: User | null = null;
let commit = 0;
let writeChain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function getMe(): User | null {
  return me;
}

function applySnapshot(data: ApiPayload) {
  if (data.invalidToken) localStorage.removeItem(TOKEN_KEY);
  me = data.user ?? null;
  state = {
    users: data.state?.users ?? [],
    organizations: data.state?.organizations ?? [],
    members: data.state?.members ?? [],
    rooms: data.state?.rooms ?? [],
    bookings: data.state?.bookings ?? [],
    notifications: data.state?.notifications ?? [],
    reviews: data.state?.reviews ?? [],
  };
  emit();
}

async function execute(path: string, options: RequestInit, mode: 'read' | 'write'): Promise<ApiPayload> {
  const seen = commit;
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(path, { ...options, headers, cache: 'no-store' });
  } catch {
    throw new Error('Не удалось подключиться к серверу. Запустите приложение командой npm run dev');
  }

  const text = await response.text();
  let data: ApiPayload = {};
  if (text) {
    try {
      data = JSON.parse(text) as ApiPayload;
    } catch {
      throw new Error('Сервер вернул некорректный ответ');
    }
  }

  const isAuthAttempt = path === '/api/auth/login' || path === '/api/auth/register';
  if (response.status === 401 && !isAuthAttempt) {
    localStorage.removeItem(TOKEN_KEY);
    me = null;
    emit();
  }
  if (!response.ok) throw new Error(data.error || 'Ошибка сервера');

  if (typeof data.token === 'string' && data.token) localStorage.setItem(TOKEN_KEY, data.token);
  if (data.state) {
    if (mode === 'write') {
      commit += 1;
      applySnapshot(data);
    } else if (seen === commit) {
      applySnapshot(data);
    }
  }
  return data;
}

export function apiRequest(path: string, options: RequestInit = {}, mode: 'read' | 'write' = 'read'): Promise<ApiPayload> {
  if (mode === 'read') return execute(path, options, mode);
  const run = writeChain.then(() => execute(path, options, mode));
  writeChain = run.then(() => undefined, () => undefined);
  return run;
}

export async function loadState(): Promise<void> {
  localStorage.removeItem('rent_session');
  await apiRequest('/api/bootstrap');
}

export async function loginRequest(email: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> {
  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, 'write');
    return { success: true, user: data.user || undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка входа' };
  }
}

export async function registerRequest(name: string, email: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> {
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }, 'write');
    return { success: true, user: data.user || undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка регистрации' };
  }
}

export async function logoutRequest(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' }, 'write');
  } catch {
    me = null;
    emit();
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('rent_session');
}

export function getUserById(id: string): User | undefined {
  return state.users.find((user) => user.id === id);
}
export function getUserByEmail(email: string): User | undefined {
  return state.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
}

export function getOrganizations(): Organization[] { return state.organizations.slice(); }
export function getOrgById(id: string): Organization | undefined { return state.organizations.find((org) => org.id === id); }
export function getOrgBySlug(slug: string): Organization | undefined { return state.organizations.find((org) => org.slug === slug); }

export async function createOrganization(data: { name: string; description?: string; logo?: string }): Promise<Organization> {
  const result = await apiRequest('/api/organizations', { method: 'POST', body: JSON.stringify(data) }, 'write');
  if (!result.organization) throw new Error('Сервер не вернул организацию');
  return result.organization;
}

export async function updateOrganization(id: string, data: Partial<Organization>): Promise<Organization | undefined> {
  const result = await apiRequest(`/api/organizations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, 'write');
  return result.organization;
}

export function getMembers(): OrganizationMember[] { return state.members.slice(); }
export function getMemberByOrgAndUser(orgId: string, userId: string): OrganizationMember | undefined {
  return state.members.find((member) => member.organizationId === orgId && member.userId === userId);
}
export function getMembersByOrg(orgId: string): OrganizationMember[] {
  return state.members.filter((member) => member.organizationId === orgId);
}
export function getMembersByUser(userId: string): OrganizationMember[] {
  return state.members.filter((member) => member.userId === userId && member.status === 'ACTIVE');
}

export async function inviteMember(organizationId: string, email: string, role: OrganizationMember['role']): Promise<OrganizationMember> {
  const result = await apiRequest('/api/members', {
    method: 'POST',
    body: JSON.stringify({ organizationId, email, role }),
  }, 'write');
  if (!result.member) throw new Error('Сервер не вернул участника');
  return result.member;
}

export async function updateMember(id: string, data: Partial<OrganizationMember>): Promise<OrganizationMember | undefined> {
  const result = await apiRequest(`/api/members/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, 'write');
  return result.member;
}

export async function deleteMember(id: string): Promise<void> {
  await apiRequest(`/api/members/${id}`, { method: 'DELETE' }, 'write');
}

export function getRooms(): Room[] { return state.rooms.slice(); }
export function getRoomById(id: string): Room | undefined { return state.rooms.find((room) => room.id === id); }
export function getRoomBySlug(slug: string): Room | undefined { return state.rooms.find((room) => room.slug === slug); }
export function getRoomsByOrg(orgId: string): Room[] { return state.rooms.filter((room) => room.organizationId === orgId); }

export async function createRoom(data: Partial<Omit<Room, 'area'>> & { area?: number | null; organizationId: string; name: string; address: string }): Promise<Room> {
  const result = await apiRequest('/api/rooms', { method: 'POST', body: JSON.stringify(data) }, 'write');
  if (!result.room) throw new Error('Сервер не вернул помещение');
  return result.room;
}

export async function updateRoom(id: string, data: Partial<Omit<Room, 'area'>> & { area?: number | null }): Promise<Room | undefined> {
  const result = await apiRequest(`/api/rooms/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, 'write');
  return result.room;
}

export function getBookings(): Booking[] { return state.bookings.slice(); }
export function getBookingById(id: string): Booking | undefined { return state.bookings.find((booking) => booking.id === id); }
export function getBookingsByRoom(roomId: string): Booking[] { return state.bookings.filter((booking) => booking.roomId === roomId); }
export function getBookingsByUser(userId: string): Booking[] { return state.bookings.filter((booking) => booking.userId === userId); }
export function getBookingsByOrg(orgId: string): Booking[] { return state.bookings.filter((booking) => booking.organizationId === orgId); }

export function getReviews(): Review[] { return state.reviews.slice(); }
export function getReviewsByRoom(roomId: string): Review[] { return state.reviews.filter((review) => review.roomId === roomId); }
export function getReviewByBooking(bookingId: string): Review | undefined { return state.reviews.find((review) => review.bookingId === bookingId); }

export function getNotifications(): Notification[] { return state.notifications.slice(); }
export function getNotificationsByUser(userId: string): Notification[] {
  return state.notifications
    .filter((notification) => notification.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' }, 'write');
}
