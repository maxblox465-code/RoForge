import express from 'express';
import { db, id, now, save, writeBinary } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { findAsset, assetSummary, exportAsset } from '../lib/spec.mjs';

const router = express.Router();

router.get('/assets', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const { projectId, kind, tool, q, favorite, folderId } = req.query;
  let items = db().assets.filter((a) => a.userId === user.id);
  if (projectId) items = items.filter((a) => a.projectId === String(projectId));
  if (kind && kind !== 'all') items = items.filter((a) => a.kind === String(kind));
  if (tool && tool !== 'all') items = items.filter((a) => a.tool === String(tool));
  if (favorite === 'true') items = items.filter((a) => a.favorite);
  if (folderId) items = items.filter((a) => a.folderId === String(folderId));
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter((a) =>
      `${a.title} ${a.prompt} ${a.kind} ${a.tool}`.toLowerCase().includes(needle),
    );
  }
  items = items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(assetSummary);
  res.json({ assets: items });
});

router.get('/assets/counts', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const counts = {};
  for (const asset of db().assets.filter((a) => a.userId === user.id)) {
    const key = asset.projectId || 'none';
    counts[key] = (counts[key] || 0) + 1;
  }
  res.json({ counts });
});

router.get('/assets/:assetId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const asset = findAsset(user.id, req.params.assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found.' });
  res.json({ asset });
});

router.patch('/assets/:assetId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const asset = findAsset(user.id, req.params.assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found.' });
  const { title, favorite, folderId, meta, spec, tree } = req.body || {};
  if (typeof title === 'string' && title.trim()) asset.title = title.trim().slice(0, 120);
  if (typeof favorite === 'boolean') asset.favorite = favorite;
  if (folderId === null || typeof folderId === 'string') asset.folderId = folderId;
  if (meta && typeof meta === 'object') asset.meta = { ...asset.meta, ...meta };
  if (spec && typeof spec === 'object' && asset.kind === 'model') asset.spec = spec;
  if (tree && typeof tree === 'object' && asset.kind === 'ui') asset.tree = tree;
  if (typeof req.body?.code === 'string' && asset.kind === 'script') {
    const code = req.body.code;
    if (code.length > 400000) return res.status(413).json({ error: 'That script is too large to save.' });
    const file = writeBinary(Buffer.from(code, 'utf8'), 'lua');
    asset.fileId = file.fileId;
    asset.mime = 'text/plain';
    asset.meta = { ...asset.meta, code, lines: code.split('\n').length };
  }
  asset.updatedAt = now();
  save();
  res.json({ asset: assetSummary(asset) });
});

router.delete('/assets/:assetId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const asset = findAsset(user.id, req.params.assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found.' });
  db().assets = db().assets.filter((a) => a.id !== asset.id);
  save();
  res.json({ ok: true });
});

router.get('/assets/:assetId/export', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const asset = findAsset(user.id, req.params.assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found.' });
  if (asset.kind === 'image' || asset.kind === 'texture') {
    return res.redirect(`/api/files/${asset.fileId}`);
  }
  const format = String(req.query.format || '').toLowerCase();
  const file = exportAsset(asset, format);
  if (!file) return res.status(400).json({ error: 'That export format is not available for this asset.' });
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.send(file.body);
});

router.get('/folders', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const folders = db()
    .folders.filter((f) => f.userId === user.id)
    .map((f) => ({ ...f, count: db().assets.filter((a) => a.folderId === f.id).length }));
  res.json({ folders });
});

router.post('/folders', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name the folder.' });
  const folder = { id: id('fld'), userId: user.id, name: name.slice(0, 60), projectId: req.body?.projectId || null, createdAt: now() };
  db().folders.push(folder);
  save();
  res.status(201).json({ folder });
});

router.patch('/folders/:folderId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const folder = db().folders.find((f) => f.id === req.params.folderId && f.userId === user.id);
  if (!folder) return res.status(404).json({ error: 'Folder not found.' });
  if (typeof req.body?.name === 'string' && req.body.name.trim()) folder.name = req.body.name.trim().slice(0, 60);
  save();
  res.json({ folder });
});

router.delete('/folders/:folderId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const folder = db().folders.find((f) => f.id === req.params.folderId && f.userId === user.id);
  if (!folder) return res.status(404).json({ error: 'Folder not found.' });
  db().folders = db().folders.filter((f) => f.id !== folder.id);
  for (const asset of db().assets) if (asset.folderId === folder.id) asset.folderId = null;
  save();
  res.json({ ok: true });
});

export default router;
