import express from 'express';
import { db, id, now, save } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { BUILTIN_SKILLS, skillCatalog } from '../lib/skills.mjs';
import { ALL_TEMPLATES, TEMPLATE_CATEGORIES, IMAGE_PRESETS, templatesForCategory, findTemplate } from '../lib/templates.mjs';
import { providerStatus } from '../lib/providers.mjs';
import { publicStatus } from '../lib/studio.mjs';

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true, service: 'roforge', time: now() });
});

router.get('/templates', (req, res) => {
  const category = req.query.category ? String(req.query.category) : null;
  const items = (category && category !== 'all' ? templatesForCategory(category) : ALL_TEMPLATES).map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    group: t.group,
    description: t.description,
    tags: t.tags || [],
    tool: t.tool,
    preview: t.preview || null,
  }));
  res.json({ templates: items, categories: TEMPLATE_CATEGORIES, imagePresets: IMAGE_PRESETS });
});

router.get('/templates/:templateId', (req, res) => {
  const template = findTemplate(req.params.templateId);
  if (!template) return res.status(404).json({ error: 'Template not found.' });
  res.json({ template });
});

router.get('/skills', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const custom = db().skills.filter((s) => s.userId === user.id);
  res.json({ builtin: BUILTIN_SKILLS, custom, catalog: skillCatalog() });
});

router.post('/skills', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const name = String(req.body?.name || '').trim();
  const instructions = String(req.body?.instructions || '').trim();
  if (!name || !instructions) return res.status(400).json({ error: 'A custom skill needs a name and instructions.' });
  const skill = {
    id: id('skl'),
    userId: user.id,
    projectId: req.body?.projectId || null,
    name: name.slice(0, 80),
    group: String(req.body?.group || 'Custom').slice(0, 40),
    brief: String(req.body?.brief || '').slice(0, 400),
    instructions: instructions.slice(0, 8000),
    keywords: String(req.body?.keywords || '')
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 20),
    createdAt: now(),
  };
  db().skills.push(skill);
  save();
  res.status(201).json({ skill });
});

router.patch('/skills/:skillId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const skill = db().skills.find((s) => s.id === req.params.skillId && s.userId === user.id);
  if (!skill) return res.status(404).json({ error: 'Skill not found.' });
  for (const key of ['name', 'group', 'brief', 'instructions']) {
    if (typeof req.body?.[key] === 'string') skill[key] = req.body[key].slice(0, key === 'instructions' ? 8000 : 400);
  }
  if (typeof req.body?.keywords === 'string') {
    skill.keywords = req.body.keywords.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  }
  save();
  res.json({ skill });
});

router.delete('/skills/:skillId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const skill = db().skills.find((s) => s.id === req.params.skillId && s.userId === user.id);
  if (!skill) return res.status(404).json({ error: 'Skill not found.' });
  db().skills = db().skills.filter((s) => s.id !== skill.id);
  save();
  res.json({ ok: true });
});

router.get('/notifications', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const since = user.preferences?.notificationsSeenAt || '1970-01-01T00:00:00.000Z';
  const assets = db()
    .assets.filter((a) => a.userId === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 12)
    .map((a) => ({
      id: `ntf_${a.id}`,
      kind: 'asset',
      title: `${a.kind === 'image' ? 'Image' : a.kind} created`,
      body: a.title,
      assetId: a.id,
      createdAt: a.createdAt,
      unread: new Date(a.createdAt) > new Date(since),
    }));
  const studio = publicStatus(user.id);
  const items = [];
  if (studio.connected) {
    items.push({
      id: 'ntf_studio',
      kind: 'studio',
      title: 'Roblox Studio connected',
      body: `${studio.studioName}${studio.projectName ? ` — ${studio.projectName}` : ''}`,
      createdAt: studio.connectedAt,
      unread: false,
    });
  }
  res.json({ notifications: [...items, ...assets], unread: [...items, ...assets].filter((n) => n.unread).length });
});

router.post('/notifications/seen', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  user.preferences = { ...user.preferences, notificationsSeenAt: now() };
  save();
  res.json({ ok: true });
});

router.get('/providers', (req, res) => {
  res.json({ providers: providerStatus(), imagePresets: IMAGE_PRESETS });
});

export default router;
