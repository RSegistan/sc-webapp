export const MIN_HOST_PASSWORD_LENGTH = 12;
export const HOST_USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;
const HOST_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface HostSummary {
  id: string;
  name: string;
  username: string;
  displayUsername: string;
  email: string;
  createdAt: string;
}

export interface HostListResponse {
  currentHostId: string;
  hosts: HostSummary[];
}

export interface CreateHostAction {
  action: "create";
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface ResetHostPasswordAction {
  action: "reset-password";
  hostId: string;
  password: string;
}

export interface RemoveHostAction {
  action: "remove";
  hostId: string;
}

export type HostAction =
  | CreateHostAction
  | ResetHostPasswordAction
  | RemoveHostAction;

export function isValidHostUsername(value: string): boolean {
  return HOST_USERNAME_PATTERN.test(value);
}

export function isValidHostPassword(value: string): boolean {
  return value.length >= MIN_HOST_PASSWORD_LENGTH;
}

export function isValidHostEmail(value: string): boolean {
  return HOST_EMAIL_PATTERN.test(value);
}

const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_";

export function generateHostPassword(length = 16): string {
  const bytes = new Uint32Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += PASSWORD_ALPHABET[bytes[i] % PASSWORD_ALPHABET.length];
  }
  return result;
}
