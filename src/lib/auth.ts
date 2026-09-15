import type { User, Session } from '../types';
import { getUserByEmail, getUserById, createUser } from './db';
import { verifyPassword, hashPassword } from './utils';

const SESSION_KEY = 'rent_session';

export function getSession(): Session | null {
  const data = localStorage.getItem(SESSION_KEY);
  if (!data) return null;
  try {
    const session: Session = JSON.parse(data);
    // Check if session is still valid (user exists)
    const user = getUserById(session.userId);
    if (!user) {
      logout();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function getCurrentUser(): User | null {
  const session = getSession();
  if (!session) return null;
  return getUserById(session.userId) || null;
}

export function login(email: string, password: string): { success: boolean; error?: string; user?: User } {
  const user = getUserByEmail(email);
  if (!user) {
    return { success: false, error: 'Пользователь с таким email не найден' };
  }
  if (!verifyPassword(password, user.passwordHash)) {
    return { success: false, error: 'Неверный пароль' };
  }
  const session: Session = { userId: user.id, email: user.email, role: user.role };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return { success: true, user };
}

export function register(name: string, email: string, password: string): { success: boolean; error?: string; user?: User } {
  const existing = getUserByEmail(email);
  if (existing) {
    return { success: false, error: 'Пользователь с таким email уже зарегистрирован' };
  }
  if (password.length < 6) {
    return { success: false, error: 'Пароль должен содержать минимум 6 символов' };
  }
  if (name.length < 2) {
    return { success: false, error: 'Имя должно содержать минимум 2 символа' };
  }
  const user = createUser({
    email,
    passwordHash: hashPassword(password),
    name,
    role: 'USER',
  });
  const session: Session = { userId: user.id, email: user.email, role: user.role };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return { success: true, user };
}

export function logout(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function isAuthenticated(): boolean {
  return getSession() !== null;
}
