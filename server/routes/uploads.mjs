import express from 'express';
import { db, id, now, save, writeBinary, readBinary, extForMime } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';

const router = express.Router();

const MAX_BYTES = 64 * 1024 * 1024;

router.post('/uploads', express.raw({ type: () => true, limit: MAX_BYTES }), (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const buffer = Buffer.isBuffer(req.body) ? req.body : null;
  if (!buffer || !buffer.length) return res.status(400).json({ error: 'No file data was received.' });
  if (buffer.length > MAX_BYTES) return res.status(413).json({ error: 'That file is larger than 64 MB.' });
  const rawName = String(req.headers['x-file-name'] || 'upload');
  const name = decodeURIComponent(rawName).slice(0, 160).replace(/[\r\n"]/g, '');
  const mime = String(req.headers['x-file-mime'] || 'application/octet-stream').slice(0, 120);
  const ext = (name.split('.').pop() || extForMime(mime)).toLowerCase().slice(0, 8) || extForMime(mime);
  const fileId = writeBinary(buffer, ext);
  const file = {
    id: id('upl'),
    userId: user.id,
    fileId,
    name,
    mime,
    size: buffer.length,
    createdAt: now(),
  };
  db().uploads.push(file);
  save();
  res.status(201).json({ upload: { fileId, name, mime, size: buffer.length } });
});

router.get('/files/:fileId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const fileId = String(req.params.fileId);
  const upload = db().uploads.find((u) => u.fileId === fileId && u.userId === user.id);
  const asset = db().assets.find((a) => a.fileId === fileId && a.userId === user.id);
  if (!upload && !asset) return res.status(404).json({ error: 'File not found.' });
  const stored = readBinary(fileId);
  if (!stored) return res.status(404).json({ error: 'File contents are missing.' });
  const mime = upload?.mime || asset?.mime || 'application/octet-stream';
  const name = upload?.name || `${asset?.title || 'roforge'}.${stored.ext || 'bin'}`;
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(name)}"`);
  res.send(stored.buffer);
});

export default router;
