import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { db, now, save } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { createPairing, publicStatus, isConnected, callTool, notifyClients } from '../lib/studio.mjs';

const router = express.Router();

router.post('/pairing', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const pairing = createPairing(user.id);
  const origin = `${req.protocol}://${req.get('host')}`;
  res.status(201).json({
    code: pairing.code,
    token: pairing.token,
    expiresAt: pairing.expiresAt,
    serverUrl: origin,
    wsUrl: `${origin.replace(/^http/, 'ws')}/bridge`,
  });
});

router.get('/status', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  res.json({ status: publicStatus(user.id), bridge: bridgeManifest() });
});

router.post('/test', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  if (!isConnected(user.id)) {
    return res.status(409).json({ error: 'No RoForge Bridge is connected yet. Run the bridge and pair it with a code first.' });
  }
  const status = publicStatus(user.id);
  try {
    const probe = await callTool(user.id, 'studio_ping', {});
    res.json({ ok: true, status, probe });
  } catch (err) {
    res.json({
      ok: false,
      status,
      error: `The bridge is connected but Studio did not answer the test call: ${err?.message || err}`,
    });
  }
});

router.post('/disconnect', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  notifyClients(user.id, { type: 'studio_disconnect' });
  const record = (db().pairings || []).find((p) => p.userId === user.id && p.claimedAt);
  if (record) record.revokedAt = now();
  save();
  res.json({ ok: true, status: publicStatus(user.id) });
});

function bridgeManifest() {
  const dir = path.join(process.cwd(), 'bridge');
  const files = [];
  try {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      if (stat.isFile() && stat.size < 400000) {
        files.push({ name, size: stat.size });
      }
    }
  } catch {
    /* bridge folder missing */
  }
  return { files };
}

router.get('/bridge/:name', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const name = String(req.params.name);
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return res.status(400).json({ error: 'Invalid file name.' });
  const full = path.join(process.cwd(), 'bridge', name);
  if (!full.startsWith(path.join(process.cwd(), 'bridge'))) return res.status(400).json({ error: 'Invalid path.' });
  if (!fs.existsSync(full)) return res.status(404).json({ error: 'Bridge file not found.' });
  res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send(fs.readFileSync(full));
});

export default router;
