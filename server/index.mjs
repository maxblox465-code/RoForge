import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import { pruneSessions, saveNow } from './lib/store.mjs';
import { userFromRequest } from './lib/auth.mjs';
import authRoutes from './routes/auth.mjs';
import projectRoutes from './routes/projects.mjs';
import chatRoutes from './routes/chat.mjs';
import uploadRoutes from './routes/uploads.mjs';
import generateRoutes from './routes/generate.mjs';
import assetRoutes from './routes/assets.mjs';
import studioRoutes from './routes/studio.mjs';
import metaRoutes from './routes/meta.mjs';
import {
  bridgeAuth,
  attachBridge,
  detachBridge,
  updateBridge,
  resolveToolResult,
  addLiveClient,
  notifyClients,
  publicStatus,
  isConnected,
} from './lib/studio.mjs';
import { providerStatus } from './lib/providers.mjs';

const PORT = Number(process.env.PORT || 8080);
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api', chatRoutes);
app.use('/api', uploadRoutes);
app.use('/api', generateRoutes);
app.use('/api', assetRoutes);
app.use('/api/studio', studioRoutes);
app.use('/api', metaRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API endpoint.' }));

const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: 'index.html', maxAge: '1h' }));
  app.get(/^(?!\/api|\/ws|\/bridge).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.status(200).type('html').send('<h1>RoForge API is running</h1><p>The client bundle has not been built yet. Run <code>npm run build</code>.</p>');
  });
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err?.status || 500;
  res.status(status).json({ error: err?.message || 'Unexpected server error.' });
});

const server = http.createServer(app);

const bridgeWss = new WebSocketServer({ noServer: true });
const clientWss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    socket.destroy();
    return;
  }
  if (url.pathname === '/bridge') {
    const token = url.searchParams.get('token') || '';
    const pairing = bridgeAuth(token);
    if (!pairing) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    bridgeWss.handleUpgrade(req, socket, head, (ws) => {
      ws.userId = pairing.userId;
      ws.pairingId = pairing.id;
      bridgeWss.emit('connection', ws, req);
    });
    return;
  }
  if (url.pathname === '/ws') {
    const user = userFromRequest(req);
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    clientWss.handleUpgrade(req, socket, head, (ws) => {
      ws.userId = user.id;
      clientWss.emit('connection', ws, req);
    });
    return;
  }
  socket.destroy();
});

bridgeWss.on('connection', (ws, req) => {
  const userId = ws.userId;
  attachBridge(userId, ws);
  ws.send(JSON.stringify({ type: 'welcome', serverTime: new Date().toISOString() }));

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'hello': {
        updateBridge(userId, { info: msg.info || {}, verified: Boolean(msg.verified) });
        notifyClients(userId, { type: 'studio_status', status: publicStatus(userId) });
        break;
      }
      case 'tools': {
        updateBridge(userId, { tools: Array.isArray(msg.tools) ? msg.tools : [] });
        notifyClients(userId, { type: 'studio_status', status: publicStatus(userId) });
        break;
      }
      case 'verified': {
        updateBridge(userId, { info: msg.info || {}, verified: true });
        notifyClients(userId, { type: 'studio_status', status: publicStatus(userId) });
        break;
      }
      case 'status': {
        updateBridge(userId, { info: msg.info || {} });
        notifyClients(userId, { type: 'studio_status', status: publicStatus(userId) });
        break;
      }
      case 'tool_result': {
        resolveToolResult(userId, msg.requestId, msg.result, msg.error);
        break;
      }
      case 'pong': {
        updateBridge(userId, {});
        break;
      }
      default:
        break;
    }
  });

  ws.on('close', () => detachBridge(userId, ws));
  ws.on('error', () => detachBridge(userId, ws));

  const timer = setInterval(() => {
    if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' }));
  }, 25000);
  ws.on('close', () => clearInterval(timer));
});

clientWss.on('connection', (ws) => {
  addLiveClient(ws.userId, ws);
  ws.send(JSON.stringify({ type: 'studio_status', status: publicStatus(ws.userId) }));
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg?.type === 'studio_status_request') {
        ws.send(JSON.stringify({ type: 'studio_status', status: publicStatus(ws.userId) }));
      }
    } catch {
      /* ignore */
    }
  });
  ws.on('error', () => {});
});

setInterval(() => pruneSessions(), 60 * 60 * 1000).unref();
process.on('SIGINT', () => {
  saveNow();
  process.exit(0);
});
process.on('SIGTERM', () => {
  saveNow();
  process.exit(0);
});

server.listen(PORT, '0.0.0.0', () => {
  const providers = providerStatus();
  console.log(`RoForge server listening on 0.0.0.0:${PORT}`);
  console.log(`AI chat provider: ${providers.chat.configured ? providers.chat.model : 'not configured (set OPENAI_API_KEY)'}`);
  console.log(`Image provider: ${providers.image.configured ? `${providers.image.provider} / ${providers.image.model}${providers.image.keyless ? ' (keyless)' : ''}` : 'not configured'}`);
});
