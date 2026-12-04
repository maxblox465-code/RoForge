import express from 'express';
import { db, id, now, save } from '../lib/store.mjs';
import {
  hashPassword,
  verifyPassword,
  createSession,
  sessionCookie,
  clearCookie,
  userFromRequest,
  destroySession,
  publicUser,
  requireUser,
  COOKIE,
} from '../lib/auth.mjs';
import { providerStatus } from '../lib/providers.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { UPLOAD_DIR } from '../lib/store.mjs';

const router = express.Router();
const isSecure = (req) => req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function starterProject(userId) {
  const project = {
    id: id('prj'),
    userId,
    name: 'My First Roblox Game',
    description: 'A scratch project for RoForge. Rename it or create a new one any time.',
    color: '#3b82f6',
    coverAssetId: null,
    createdAt: now(),
    updatedAt: now(),
  };
  db().projects.push(project);
  return project;
}

router.post('/register', (req, res) => {
  const { email, password, name } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  if (!EMAIL_RE.test(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (String(password || '').length < 8) return res.status(400).json({ error: 'Use a password with at least 8 characters.' });
  if (db().users.some((u) => u.email === cleanEmail)) return res.status(409).json({ error: 'An account with that email already exists.' });
  const user = {
    id: id('usr'),
    email: cleanEmail,
    name: cleanName || cleanEmail.split('@')[0],
    passwordHash: hashPassword(password),
    avatarColor: '#3b82f6',
    plan: 'Free',
    preferences: { theme: 'dark', sidebarCollapsed: false, propertiesOpen: true, reduceMotion: false },
    createdAt: now(),
  };
  db().users.push(user);
  const project = starterProject(user.id);
  const { token } = createSession(user.id);
  save();
  res.setHeader('Set-Cookie', sessionCookie(token, isSecure(req)));
  res.status(201).json({ user: publicUser(user), defaultProjectId: project.id, providers: providerStatus() });
});

router.post('/login', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = db().users.find((u) => u.email === cleanEmail);
  if (!user || !verifyPassword(req.body?.password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  const { token } = createSession(user.id);
  save();
  res.setHeader('Set-Cookie', sessionCookie(token, isSecure(req)));
  res.json({ user: publicUser(user), providers: providerStatus() });
});

router.post('/logout', (req, res) => {
  destroySession(req);
  res.setHeader('Set-Cookie', clearCookie());
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ user: publicUser(user), providers: providerStatus() });
});

router.patch('/profile', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const { name, avatarColor, preferences } = req.body || {};
  if (typeof name === 'string' && name.trim()) user.name = name.trim().slice(0, 80);
  if (typeof avatarColor === 'string' && /^#[0-9a-f]{6}$/i.test(avatarColor)) user.avatarColor = avatarColor;
  if (preferences && typeof preferences === 'object') {
    user.preferences = { ...user.preferences, ...preferences };
  }
  user.updatedAt = now();
  save();
  res.json({ user: publicUser(user) });
});

router.post('/password', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(currentPassword || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (String(newPassword || '').length < 8) return res.status(400).json({ error: 'New password needs at least 8 characters.' });
  user.passwordHash = hashPassword(newPassword);
  save();
  res.json({ ok: true });
});

router.delete('/account', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const data = db();
  const userId = user.id;
  const projects = new Set(data.projects.filter((p) => p.userId === userId).map((p) => p.id));
  const conversations = new Set(data.conversations.filter((c) => c.userId === userId).map((c) => c.id));
  const assets = data.assets.filter((a) => a.userId === userId);
  const fileIds = new Set(assets.map((a) => a.fileId).filter(Boolean));
  for (const conversation of data.conversations.filter((c) => c.userId === userId)) {
    for (const message of conversation.messages || []) {
      for (const attachment of message.attachments || []) if (attachment?.fileId) fileIds.add(attachment.fileId);
    }
  }
  data.users = data.users.filter((u) => u.id !== userId);
  data.sessions = data.sessions.filter((s) => s.userId !== userId);
  data.projects = data.projects.filter((p) => !projects.has(p.id));
  data.conversations = data.conversations.filter((c) => !conversations.has(c.id));
  data.assets = data.assets.filter((a) => a.userId !== userId);
  data.folders = (data.folders || []).filter((f) => f.userId !== userId);
  data.skills = (data.skills || []).filter((s) => s.userId !== userId);
  data.notifications = (data.notifications || []).filter((n) => n.userId !== userId);
  data.pairings = (data.pairings || []).filter((p) => p.userId !== userId);
  data.files = (data.files || []).filter((f) => !fileIds.has(f.fileId || f.id));
  for (const fileId of fileIds) {
    try {
      fs.rmSync(path.join(UPLOAD_DIR, fileId), { force: true });
    } catch {
      /* already gone */
    }
  }
  save();
  res.setHeader('Set-Cookie', clearCookie(req));
  res.status(204).end();
});

export { COOKIE };
export default router;
