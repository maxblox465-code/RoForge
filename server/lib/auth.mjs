import crypto from 'node:crypto';
import { db, id, now, save, token } from './store.mjs';

const SESSION_DAYS = 30;
export const COOKIE = 'rf_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored || '').split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function createSession(userId) {
  const value = token(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db().sessions.push({ id: id('sess'), token: value, userId, createdAt: now(), expiresAt });
  save();
  return { token: value, expiresAt };
}

export function sessionCookie(value, secure) {
  const attrs = [
    `${COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_DAYS * 86400}`,
  ];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function userFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const value = cookies[COOKIE];
  if (!value) return null;
  const session = db().sessions.find((s) => s.token === value);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) return null;
  const user = db().users.find((u) => u.id === session.userId);
  return user || null;
}

export function destroySession(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const value = cookies[COOKIE];
  if (!value) return;
  db().sessions = db().sessions.filter((s) => s.token !== value);
  save();
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarColor: user.avatarColor,
    appearance: user.appearance || 'dark',
    bio: user.bio || '',
    createdAt: user.createdAt,
    preferences: {
      theme: user.preferences?.theme || user.appearance || 'dark',
      sidebarCollapsed: user.preferences?.sidebarCollapsed ?? false,
      propertiesOpen: user.preferences?.propertiesOpen ?? true,
      reduceMotion: user.preferences?.reduceMotion ?? false,
    },
  };
}

export function requireUser(req, res) {
  const user = userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Not signed in', code: 'unauthorized' });
    return null;
  }
  return user;
}
