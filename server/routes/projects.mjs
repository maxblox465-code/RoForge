import express from 'express';
import { db, id, now, save } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { assetSummary } from '../lib/spec.mjs';

const router = express.Router();

const ownedProject = (userId, projectId) => db().projects.find((p) => p.id === projectId && p.userId === userId);

function projectPayload(project) {
  const conversations = db().conversations.filter((c) => c.projectId === project.id);
  const assets = db().assets.filter((a) => a.projectId === project.id);
  return {
    ...project,
    stats: {
      conversations: conversations.length,
      assets: assets.length,
      models: assets.filter((a) => a.kind === 'model').length,
      scripts: assets.filter((a) => a.kind === 'script').length,
      ui: assets.filter((a) => a.kind === 'ui').length,
      animations: assets.filter((a) => a.kind === 'animation').length,
      images: assets.filter((a) => a.kind === 'image').length,
    },
  };
}

router.get('/', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const projects = db().projects.filter((p) => p.userId === user.id).map(projectPayload);
  projects.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  res.json({ projects });
});

router.post('/', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Give the project a name.' });
  const project = {
    id: id('prj'),
    userId: user.id,
    name: name.slice(0, 80),
    description: String(req.body?.description || '').slice(0, 400),
    color: /^#[0-9a-f]{6}$/i.test(req.body?.color || '') ? req.body.color : '#3b82f6',
    coverAssetId: null,
    createdAt: now(),
    updatedAt: now(),
  };
  db().projects.push(project);
  save();
  res.status(201).json({ project: projectPayload(project) });
});

router.get('/:projectId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const project = ownedProject(user.id, req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const assets = db().assets.filter((a) => a.projectId === project.id).map(assetSummary);
  const conversations = db()
    .conversations.filter((c) => c.projectId === project.id)
    .map((c) => ({ ...c, messageCount: db().messages.filter((m) => m.conversationId === c.id).length }));
  res.json({ project: projectPayload(project), assets, conversations });
});

router.patch('/:projectId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const project = ownedProject(user.id, req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const { name, description, color, coverAssetId } = req.body || {};
  if (typeof name === 'string' && name.trim()) project.name = name.trim().slice(0, 80);
  if (typeof description === 'string') project.description = description.slice(0, 400);
  if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) project.color = color;
  if (coverAssetId === null || typeof coverAssetId === 'string') project.coverAssetId = coverAssetId;
  project.updatedAt = now();
  save();
  res.json({ project: projectPayload(project) });
});

router.delete('/:projectId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const project = ownedProject(user.id, req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const conversationIds = db().conversations.filter((c) => c.projectId === project.id).map((c) => c.id);
  const data = db();
  data.projects = data.projects.filter((p) => p.id !== project.id);
  data.conversations = data.conversations.filter((c) => c.projectId !== project.id);
  data.messages = data.messages.filter((m) => !conversationIds.includes(m.conversationId));
  data.assets = data.assets.filter((a) => a.projectId !== project.id);
  save();
  res.json({ ok: true });
});

export default router;
