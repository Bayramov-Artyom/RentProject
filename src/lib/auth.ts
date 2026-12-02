import type { EntityType, User } from '../types';
import {
  getMe,
  loginRequest,
  logoutRequest,
  registerRequest,
  verifyTotpReq,
} from './db';

export function currentUser(): User | null {
  return getMe();
}

export function isAuthenticated(): boolean {
  return getMe() !== null;
}

export function login(email: string, password: string) {
  return loginRequest(email, password);
}

export function verifyTotpLogin(challengeToken: string, code: string) {
  return verifyTotpReq(challengeToken, code);
}

export function register(name: string, email: string, password: string, entityType: EntityType) {
  return registerRequest(name, email, password, entityType);
}

export function logout() {
  return logoutRequest();
}
