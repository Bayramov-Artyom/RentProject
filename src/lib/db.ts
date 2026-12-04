import type {
  Booking,
  BookingMessage,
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
  bookingMessages: BookingMessage[];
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
  message?: BookingMessage;
  requiresTotp?: boolean;
  challengeToken?: string;
  totpEnabled?: boolean;
  secret?: string;
  otpauthUrl?: string;
  qrDataUrl?: string;
};

const TOKEN_KEY = 'rentslot_token';
const emptyState = (): AppState => ({
  users: [],
  organizations: [],
  members: [],
  rooms: [],
  bookings: [],
  bookingMessages: [],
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
    bookingMessages: data.state?.bookingMessages ?? [],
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

  const isAuthAttempt = path === '/api/auth/login'
    || path === '/api/auth/register'
    || path === '/api/auth/totp/verify';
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
  localStorage.removeItem('rentslot_session');
  await apiRequest('/api/bootstrap');
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<{ success: boolean; error?: string; user?: User; requiresTotp?: boolean; challengeToken?: string }> {
  try {
    localStorage.removeItem(TOKEN_KEY);
    me = null;
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, 'write');
    if (data.requiresTotp && data.challengeToken) {
      return { success: false, requiresTotp: true, challengeToken: data.challengeToken };
    }
    return { success: true, user: data.user || undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка входа' };
  }
}

export async function verifyTotpReq(
  challengeToken: string,
  code: string,
): Promise<{ success: boolean; error?: string; user?: User }> {
  try {
    const data = await apiRequest('/api/auth/totp/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
    }, 'write');
    return { success: true, user: data.user || undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка проверки кода' };
  }
}

export async function beginTotpSetup(): Promise<{ secret: string; otpauthUrl: string; qrDataUrl: string }> {
  const data = await apiRequest('/api/auth/totp/setup', { method: 'POST' }, 'write');
  if (!data.secret || !data.otpauthUrl || !data.qrDataUrl) {
    throw new Error('Не удалось начать настройку TOTP');
  }
  return { secret: data.secret, otpauthUrl: data.otpauthUrl, qrDataUrl: data.qrDataUrl };
}

export async function confirmTotpSetup(code: string): Promise<void> {
  await apiRequest('/api/auth/totp/confirm', {
    method: 'POST',
    body: JSON.stringify({ code }),
  }, 'write');
}

export async function disableTotpSetup(code: string): Promise<void> {
  await apiRequest('/api/auth/totp/disable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  }, 'write');
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
  entityType: User['entityType'],
): Promise<{ success: boolean; error?: string; user?: User }> {
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, entityType }),
    }, 'write');
    return { success: true, user: data.user || undefined };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка регистрации' };
  }
}

export async function uploadEgrn(roomId: string, file: File, notApartmentConfirmed: boolean): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  const form = new FormData();
  form.append('file', file);
  form.append('notApartmentConfirmed', String(notApartmentConfirmed));
  const response = await fetch(`/api/rooms/${roomId}/egrn`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const text = await response.text();
  let data: ApiPayload = {};
  if (text) {
    try { data = JSON.parse(text) as ApiPayload; } catch { throw new Error('Сервер вернул некорректный ответ'); }
  }
  if (!response.ok) throw new Error(data.error || 'Не удалось загрузить выписку ЕГРН');
  if (data.state) {
    commit += 1;
    applySnapshot(data);
  }
}

export async function reviewPublication(
  roomId: string,
  decision: 'APPROVE' | 'REJECT',
  note?: string,
): Promise<Room> {
  const result = await apiRequest(`/api/rooms/${roomId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
  }, 'write');
  if (!result.room) throw new Error('Сервер не вернул помещение');
  return result.room;
}

export async function setOrgTrusted(orgId: string, trusted: boolean): Promise<Organization> {
  const result = await apiRequest(`/api/organizations/${orgId}/trust`, {
    method: 'POST',
    body: JSON.stringify({ trusted }),
  }, 'write');
  if (!result.organization) throw new Error('Сервер не вернул организацию');
  return result.organization;
}

export async function logoutRequest(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' }, 'write');
  } catch {
    me = null;
    emit();
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('rentslot_session');
}

export function getUsers(): User[] { return state.users.slice(); }
export function getUserById(id: string): User | undefined {
  return state.users.find((user) => user.id === id);
}
export function getUserByEmail(email: string): User | undefined {
  return state.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
}

export function getOrganizations(): Organization[] { return state.organizations.slice(); }
export function getOrgById(id: string): Organization | undefined { return state.organizations.find((org) => org.id === id); }
export function getOrgBySlug(slug: string): Organization | undefined { return state.organizations.find((org) => org.slug === slug); }

export async function createOrganization(data: {
  name: string;
  description?: string;
  logo?: string;
  entityType?: Organization['entityType'];
}): Promise<Organization> {
  const result = await apiRequest('/api/organizations', { method: 'POST', body: JSON.stringify(data) }, 'write');
  if (!result.organization) throw new Error('Сервер не вернул организацию');
  return result.organization;
}

export async function updateOrganization(id: string, data: Partial<Organization>): Promise<Organization | undefined> {
  const result = await apiRequest(`/api/organizations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, 'write');
  return result.organization;
}

export async function deleteOrganization(id: string): Promise<void> {
  await apiRequest(`/api/organizations/${id}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export function getMembers(): OrganizationMember[] { return state.members.slice(); }
export function orgMember(orgId: string, userId: string): OrganizationMember | undefined {
  const found = state.members.find((member) => member.organizationId === orgId && member.userId === userId);
  if (found) return found;
  // Суперадмин без membership в орг. — виртуальная роль OWNER для UI-проверок
  if (me && me.id === userId && me.role === 'GLOBAL_ADMIN' && state.organizations.some((org) => org.id === orgId)) {
    return {
      id: `site-admin-view:${orgId}`,
      organizationId: orgId,
      userId,
      role: 'OWNER',
      status: 'ACTIVE',
      invitedAt: new Date(0).toISOString(),
      joinedAt: new Date(0).toISOString(),
    };
  }
  return undefined;
}
export function orgMembers(orgId: string): OrganizationMember[] {
  return state.members.filter((member) => member.organizationId === orgId);
}
export function userMemberships(userId: string): OrganizationMember[] {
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
export function orgRooms(orgId: string): Room[] { return state.rooms.filter((room) => room.organizationId === orgId); }

export async function createRoom(data: Partial<Omit<Room, 'area'>> & { area?: number | null; organizationId: string; name: string; address: string }): Promise<Room> {
  const result = await apiRequest('/api/rooms', { method: 'POST', body: JSON.stringify(data) }, 'write');
  if (!result.room) throw new Error('Сервер не вернул помещение');
  return result.room;
}

export async function updateRoom(id: string, data: Partial<Omit<Room, 'area'>> & { area?: number | null }): Promise<Room | undefined> {
  const result = await apiRequest(`/api/rooms/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, 'write');
  return result.room;
}

export async function deleteRoom(id: string): Promise<void> {
  await apiRequest(`/api/rooms/${id}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export function getBookings(): Booking[] { return state.bookings.slice(); }
export function getBookingById(id: string): Booking | undefined { return state.bookings.find((booking) => booking.id === id); }
export function roomBookings(roomId: string): Booking[] { return state.bookings.filter((booking) => booking.roomId === roomId); }
export function userBookings(userId: string): Booking[] { return state.bookings.filter((booking) => booking.userId === userId); }
export function orgBookings(orgId: string): Booking[] { return state.bookings.filter((booking) => booking.organizationId === orgId); }

export function getReviews(): Review[] { return state.reviews.slice(); }
export function roomReviews(roomId: string): Review[] {
  return state.reviews.filter((review) => review.roomId === roomId && !review.hidden);
}

export async function hideReview(reviewId: string, hidden = true): Promise<void> {
  await apiRequest(`/api/reviews/${reviewId}/hide`, {
    method: 'POST',
    body: JSON.stringify({ hidden }),
  }, 'write');
}

export async function deleteReview(reviewId: string): Promise<void> {
  await apiRequest(`/api/reviews/${reviewId}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export async function deleteBooking(bookingId: string): Promise<void> {
  await apiRequest(`/api/bookings/${bookingId}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export async function deleteNotification(notificationId: string): Promise<void> {
  await apiRequest(`/api/notifications/${notificationId}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export async function deleteUser(userId: string): Promise<void> {
  await apiRequest(`/api/users/${userId}/delete`, { method: 'POST', body: '{}' }, 'write');
}

export async function setUserBlocked(userId: string, blocked: boolean): Promise<void> {
  await apiRequest(`/api/users/${userId}/block`, {
    method: 'POST',
    body: JSON.stringify({ blocked }),
  }, 'write');
}
export function reviewByBooking(bookingId: string): Review | undefined { return state.reviews.find((review) => review.bookingId === bookingId); }

export function getNotifications(): Notification[] { return state.notifications.slice(); }
export function userNotifications(userId: string): Notification[] {
  // ЛК и шапка — только свои уведомления (даже у суперадмина).
  return state.notifications
    .filter((notification) => notification.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function readNotification(id: string): Promise<void> {
  await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' }, 'write');
}

export function bookingMessages(bookingId: string): BookingMessage[] {
  return state.bookingMessages
    .filter((message) => message.bookingId === bookingId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function sendBookingMsg(bookingId: string, body: string): Promise<BookingMessage> {
  const result = await apiRequest(`/api/bookings/${bookingId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  }, 'write');
  if (!result.message) throw new Error('Сервер не вернул сообщение');
  return result.message;
}

export async function claimChat(bookingId: string, claim: boolean): Promise<Booking> {
  const result = await apiRequest(`/api/bookings/${bookingId}/chat-claim`, {
    method: 'POST',
    body: JSON.stringify({ claim }),
  }, 'write');
  if (!result.booking) throw new Error('Сервер не вернул заявку');
  return result.booking;
}

/** Подмешивает сообщения чата без полной перезагрузки snapshot. */
export function mergeChatMessages(
  bookingId: string,
  incoming: BookingMessage[],
  bookingPatch?: Partial<Booking>,
): void {
  if (incoming.length > 0) {
    const known = new Set(state.bookingMessages.map((message) => message.id));
    const fresh = incoming.filter((message) => !known.has(message.id));
    if (fresh.length > 0) {
      state = {
        ...state,
        bookingMessages: [...state.bookingMessages, ...fresh],
      };
    }
  }
  if (bookingPatch) {
    state = {
      ...state,
      bookings: state.bookings.map((booking) => (
        booking.id === bookingId ? { ...booking, ...bookingPatch } : booking
      )),
    };
  }
  emit();
}

export async function pollBookingChat(bookingId: string, after?: string): Promise<{
  messages: BookingMessage[];
  booking?: Booking;
}> {
  const query = after ? `?after=${encodeURIComponent(after)}` : '';
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`/api/bookings/${bookingId}/messages${query}`, {
    headers,
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({})) as {
    error?: string;
    messages?: BookingMessage[];
    booking?: Booking;
  };
  if (!response.ok) throw new Error(data.error || 'Не удалось обновить чат');
  const messages = data.messages || [];
  mergeChatMessages(bookingId, messages, data.booking ? {
    chatClaimedBy: data.booking.chatClaimedBy,
    chatClaimedAt: data.booking.chatClaimedAt,
  } : undefined);
  return { messages, booking: data.booking };
}

async function fetchRevision(): Promise<string> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch('/api/revision', { headers, cache: 'no-store' });
  if (!response.ok) throw new Error('revision failed');
  const data = await response.json() as { revision?: string | number };
  return String(data.revision ?? '');
}

/**
 * Тихий фон: раз в несколько секунд спрашиваем «есть ли изменения».
 * Полный snapshot качаем только когда revision изменился — без reload страницы.
 */
export function startBackgroundSync(intervalMs = 3000): () => void {
  let stopped = false;
  let lastRevision = '';
  let inflight = false;

  const tick = async () => {
    if (stopped || inflight || document.hidden) return;
    inflight = true;
    try {
      const revision = await fetchRevision();
      if (!revision) return;
      if (lastRevision && revision !== lastRevision) {
        await loadState();
      }
      lastRevision = revision;
    } catch {
      /* сеть/сервер — пропустим тик */
    } finally {
      inflight = false;
    }
  };

  void tick();
  const timer = window.setInterval(() => { void tick(); }, intervalMs);
  const onVisibility = () => {
    if (!document.hidden) void tick();
  };
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
