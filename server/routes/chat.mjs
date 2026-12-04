import express from 'express';
import { db, id, now, save } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { runAssistant } from '../lib/chat.mjs';
import { assetSummary } from '../lib/spec.mjs';

const router = express.Router();

const ownedConversation = (userId, conversationId) =>
  db().conversations.find((c) => c.id === conversationId && c.userId === userId);

const messagePayload = (m) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  attachments: m.attachments || [],
  assetIds: m.assetIds || [],
  toolEvents: m.toolEvents || [],
  skills: m.skills || [],
  provider: m.provider || '',
  error: m.error || null,
  createdAt: m.createdAt,
  assets: (m.assetIds || []).map((assetId) => assetSummary(db().assets.find((a) => a.id === assetId))).filter(Boolean),
});

router.get('/conversations', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const projectId = req.query.projectId ? String(req.query.projectId) : null;
  let items = db().conversations.filter((c) => c.userId === user.id);
  if (projectId) items = items.filter((c) => c.projectId === projectId);
  items = items
    .map((c) => {
      const messages = db().messages.filter((m) => m.conversationId === c.id);
      const last = messages[messages.length - 1];
      return {
        ...c,
        messageCount: messages.length,
        preview: last ? String(last.content || '').slice(0, 120) : '',
        lastAt: last?.createdAt || c.updatedAt || c.createdAt,
      };
    })
    .sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
  res.json({ conversations: items });
});

router.post('/conversations', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const projectId = req.body?.projectId || null;
  const project = projectId ? db().projects.find((p) => p.id === projectId && p.userId === user.id) : null;
  const conversation = {
    id: id('cnv'),
    userId: user.id,
    projectId: project?.id || null,
    title: String(req.body?.title || 'New conversation').slice(0, 90),
    createdAt: now(),
    updatedAt: now(),
  };
  db().conversations.push(conversation);
  save();
  res.status(201).json({ conversation });
});

router.get('/conversations/:conversationId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const conversation = ownedConversation(user.id, req.params.conversationId);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  const messages = db()
    .messages.filter((m) => m.conversationId === conversation.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(messagePayload);
  res.json({ conversation, messages });
});

router.patch('/conversations/:conversationId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const conversation = ownedConversation(user.id, req.params.conversationId);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  if (typeof req.body?.title === 'string' && req.body.title.trim()) conversation.title = req.body.title.trim().slice(0, 90);
  if ('projectId' in (req.body || {})) {
    const project = req.body.projectId
      ? db().projects.find((p) => p.id === req.body.projectId && p.userId === user.id)
      : null;
    conversation.projectId = project?.id || null;
  }
  conversation.updatedAt = now();
  save();
  res.json({ conversation });
});

router.delete('/conversations/:conversationId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const conversation = ownedConversation(user.id, req.params.conversationId);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  const data = db();
  data.conversations = data.conversations.filter((c) => c.id !== conversation.id);
  data.messages = data.messages.filter((m) => m.conversationId !== conversation.id);
  save();
  res.json({ ok: true });
});

function sseHeaders(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
}

async function streamAssistant({ req, res, user, conversation, userMessage, approvalToken }) {
  sseHeaders(res);
  const controller = new AbortController();
  let finished = false;
  const send = (event) => {
    if (finished) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  req.on('close', () => {
    if (!finished) controller.abort();
  });

  const attachments = Array.isArray(userMessage.attachments) ? userMessage.attachments : [];
  let final = null;
  try {
    for await (const event of runAssistant({
      user,
      conversation,
      userMessage,
      attachments,
      signal: controller.signal,
      approvalToken,
    })) {
      if (event.type === 'done') {
        final = event;
        continue;
      }
      send(event);
    }
  } catch (err) {
    send({ type: 'error', code: 'assistant_failed', message: `The assistant failed: ${err?.message || err}` });
  }

  const content = final?.content ?? '';
  const assistant = {
    id: id('msg'),
    conversationId: conversation.id,
    role: 'assistant',
    content,
    toolEvents: final?.toolEvents || [],
    assetIds: final?.assetIds || [],
    skills: final?.skills || [],
    provider: 'roforge',
    createdAt: now(),
  };
  if (content || assistant.assetIds.length || assistant.toolEvents.length) {
    db().messages.push(assistant);
  }
  conversation.updatedAt = now();
  if (!conversation.title || conversation.title === 'New conversation') {
    const seed = String(userMessage.content || '').trim().replace(/\s+/g, ' ');
    if (seed) conversation.title = seed.slice(0, 70);
  }
  save();
  finished = true;
  send({ type: 'saved', message: messagePayload(assistant) });
  res.write('data: [DONE]\n\n');
  res.end();
}

router.post('/chat/:conversationId', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const conversation = ownedConversation(user.id, req.params.conversationId);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  const content = String(req.body?.content || '');
  const attachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
  if (!content.trim() && !attachments.length) return res.status(400).json({ error: 'Type a message or attach a file.' });

  const userMessage = {
    id: id('msg'),
    conversationId: conversation.id,
    role: 'user',
    content: content.slice(0, 20000),
    attachments: attachments.map((a) => ({
      fileId: a.fileId,
      name: String(a.name || 'file').slice(0, 160),
      mime: String(a.mime || 'application/octet-stream'),
      kind: a.kind || 'file',
      size: Number(a.size || 0),
      frames: Array.isArray(a.frames) ? a.frames.slice(0, 6) : [],
    })),
    createdAt: now(),
  };
  db().messages.push(userMessage);
  save();

  await streamAssistant({
    req,
    res,
    user,
    conversation,
    userMessage,
    approvalToken: req.body?.approvalToken,
  });
});

router.post('/chat/:conversationId/regenerate', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const conversation = ownedConversation(user.id, req.params.conversationId);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  const messages = db()
    .messages.filter((m) => m.conversationId === conversation.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const lastAssistantIndex = [...messages].reverse().findIndex((m) => m.role === 'assistant');
  if (lastAssistantIndex >= 0) {
    const target = messages[messages.length - 1 - lastAssistantIndex];
    db().messages = db().messages.filter((m) => m.id !== target.id);
  }
  const lastUser = [...db().messages]
    .filter((m) => m.conversationId === conversation.id && m.role === 'user')
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .pop();
  if (!lastUser) return res.status(400).json({ error: 'There is no message to regenerate.' });
  save();
  await streamAssistant({ req, res, user, conversation, userMessage: lastUser, approvalToken: req.body?.approvalToken });
});

export default router;
