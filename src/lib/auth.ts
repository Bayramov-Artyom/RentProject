import type { User } from '../types';
import { getMe, loginRequest, logoutRequest, registerRequest } from './db';

export function getCurrentUser(): User | null {
  return getMe();
}

export function isAuthenticated(): boolean {
  return getMe() !== null;
}

export function login(email: string, password: string) {
  return loginRequest(email, password);
}

export function register(name: string, email: string, password: string) {
  return registerRequest(name, email, password);
}

export function logout() {
  return logoutRequest();
}
