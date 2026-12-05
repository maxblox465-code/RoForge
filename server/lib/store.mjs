import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), 'data');
export const FILES_DIR = path.join(DATA_DIR, 'files');
const DB_PATH = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(FILES_DIR, { recursive: true });

const SCHEMA = () => ({
  version: 1,
  users: [],
  sessions: [],
  pairings: [],
  projects: [],
  conversations: [],
  messages: [],
  assets: [],
  uploads: [],
  folders: [],
  skills: [],
  templates: [],
});

let state = SCHEMA();

function load() {
  const base = SCHEMA();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    state = { ...base, ...parsed };
  } catch {
    state = base;
  }
  // Older database files predate some collections; never let a route hit undefined.
  for (const key of Object.keys(base)) {
    if (Array.isArray(base[key]) && !Array.isArray(state[key])) state[key] = [];
  }
}

load();

let saveTimer = null;
let dirty = false;

export function save() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!dirty) return;
    dirty = false;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DB_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, DB_PATH);
    } catch (err) {
      console.error('[roforge] failed to persist database', err?.message || err);
    }
  }, 120);
  if (typeof saveTimer.unref === 'function') saveTimer.unref();
}

export function saveNow() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, DB_PATH);
  } catch (err) {
    console.error('[roforge] failed to persist database', err?.message || err);
  }
}

export function db() {
  return state;
}

export function id(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

export function now() {
  return new Date().toISOString();
}

export function token(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

const EXT_BY_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/webm': 'weba',
  'application/json': 'json',
  'application/pdf': 'pdf',
  'model/gltf-binary': 'glb',
};

export function extForMime(mime, fallback = 'bin') {
  return EXT_BY_MIME[mime] || fallback;
}

export function writeBinary(buffer, ext = 'bin') {
  const fileId = id('file');
  const safeExt = String(ext || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'bin';
  const target = path.join(FILES_DIR, `${fileId}.${safeExt}`);
  fs.writeFileSync(target, buffer);
  return { fileId, ext: safeExt, size: buffer.length, path: target };
}

export function readBinary(fileId) {
  if (!/^file_[a-f0-9]{18}$/.test(String(fileId || ''))) return null;
  const dir = fs.readdirSync(FILES_DIR);
  const match = dir.find((name) => name.startsWith(`${fileId}.`));
  if (!match) return null;
  const full = path.join(FILES_DIR, match);
  return { buffer: fs.readFileSync(full), ext: match.split('.').pop(), path: full };
}

export function readTextFile(fileId, maxChars = 200000) {
  const file = readBinary(fileId);
  if (!file) return '';
  const text = file.buffer.toString('utf8');
  return text.length > maxChars ? `${text.slice(0, maxChars)}\n-- [truncated] --` : text;
}

export function publicFileUrl(fileId) {
  return `/api/files/${fileId}`;
}

export function pruneSessions() {
  const cutoff = Date.now();
  const before = state.sessions.length;
  state.sessions = state.sessions.filter((s) => new Date(s.expiresAt).getTime() > cutoff);
  if (state.sessions.length !== before) save();
}
