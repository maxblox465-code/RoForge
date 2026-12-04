import { db, id, now, save, readBinary, readTextFile } from './store.mjs';
import { selectSkills, skillsPrompt, BASE_PERSONA } from './skills.mjs';
import { streamChat, completeChat, ProviderError, providerConfig, assertChatConfigured, extractVideoFrames, generateImages } from './providers.mjs';
import {
  projectContext,
  createModelAsset,
  createUIAsset,
  createAnimationAsset,
  createImageAsset,
  createScriptAsset,
} from './spec.mjs';
import { studioToolsForModel, callTool, isConnected, publicStatus, requiresApproval } from './studio.mjs';

const HISTORY_LIMIT = 30;
const MAX_TEXT_ATTACHMENT = 48000;

const BLOCK_PROTOCOL = `
## RoForge asset blocks
When the user asks you to create a thumbnail, icon, 3D model, UI, animation or a script file, do the work and then emit a fenced block so RoForge can build the real asset. Only emit a block when you actually produced the content in it.

\`\`\`roforge:image
{"prompt":"full image generation prompt","preset":"thumbnail|icon|gamepass|custom","style":"cinematic|vibrant-3d|stylized|iconic|dark-neon","count":1,"aspect":"16:9"}
\`\`\`

\`\`\`roforge:model
{"name":"ModelName","primaryColor":"#3b82f6","description":"what it is","parts":[{"name":"Part","shape":"box|cylinder|sphere|wedge","size":[1,1,1],"position":[0,1,0],"rotation":[0,0,0],"color":"#hex","material":"SmoothPlastic"}]}
\`\`\`

\`\`\`roforge:ui
{"name":"GuiName","children":[{"name":"Frame","type":"Frame|TextLabel|TextButton|ImageLabel|ImageButton|ScrollingFrame|TextBox|Frame","props":{"Size":"0.5,0,0.5,0","Position":"0.5,0,0.5,0","BackgroundColor3":"#hex"},"children":[{"name":"Corner","type":"UICorner","props":{"CornerRadius":8}}]}]}
\`\`\`

\`\`\`roforge:animation
{"name":"AnimName","rig":"R15","loop":true,"priority":"Idle|Movement|Action|Core","duration":2,"keyframes":[{"time":0,"label":"Start","pose":{"RightUpperArm":[0,0,10]}}]}
\`\`\`

\`\`\`roforge:script
{"title":"ZombieAI","language":"luau","code":"-- full script here"}
\`\`\`

Rules for blocks: keep the JSON valid, one block per asset, and still write a short human explanation around it. Never invent a Roblox animation ID or an uploaded asset URL.
`;

function attachmentBlocks(attachments = []) {
  const parts = [];
  const notes = [];
  for (const att of attachments) {
    const kind = att.kind || (String(att.mime || '').startsWith('image/') ? 'image' : String(att.mime || '').startsWith('video/') ? 'video' : 'file');
    if (kind === 'image') {
      const file = readBinary(att.fileId);
      if (file) {
        const mime = att.mime || 'image/png';
        parts.push({ type: 'text', text: `Image attachment: ${att.name || 'image'} (${mime})` });
        parts.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${file.buffer.toString('base64')}` } });
      }
      continue;
    }
    if (kind === 'video') {
      const frames = Array.isArray(att.frames) ? att.frames : [];
      notes.push(`Video attachment: ${att.name || 'video'} (${att.mime || 'video'})${frames.length ? ` — ${frames.length} frames captured in the user's browser are attached below, in order.` : ''}`);
      let used = 0;
      for (const frame of frames.slice(0, 5)) {
        const file = readBinary(frame.fileId);
        if (!file) continue;
        parts.push({ type: 'text', text: `Frame ${used + 1} of video "${att.name || 'video'}" at ~${Number(frame.time || 0).toFixed(1)}s` });
        parts.push({ type: 'image_url', image_url: { url: `data:${frame.mime || 'image/jpeg'};base64,${file.buffer.toString('base64')}` } });
        used += 1;
      }
      if (!used) {
        const file = readBinary(att.fileId);
        if (file) {
          try {
            const os = await import('node:os');
            const path = await import('node:path');
            const fs = await import('node:fs');
            const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roforge-video-'));
            const src = path.join(tmp, `input.${file.ext || 'mp4'}`);
            fs.writeFileSync(src, file.buffer);
            const extracted = await extractVideoFrames(src, tmp, 5);
            for (const [index, frame] of extracted.entries()) {
              parts.push({ type: 'text', text: `Frame ${index + 1} extracted server-side from "${att.name || 'video'}"` });
              parts.push({ type: 'image_url', image_url: { url: `data:${frame.mime};base64,${frame.buffer.toString('base64')}` } });
              used += 1;
            }
            fs.rmSync(tmp, { recursive: true, force: true });
          } catch {
            /* fall through to the note */
          }
        }
        if (!used) notes.push('No frames could be extracted from this video, so only its metadata is available. Ask the user to describe the action or upload screenshots.');
      }
      continue;
    }
    if (kind === 'audio') {
      notes.push(`Audio attachment: ${att.name || 'audio'} — audio is stored in the project but this server has no transcription provider configured, so its content is not analysed.`);
      continue;
    }
    const text = att.fileId ? readTextFile(att.fileId, MAX_TEXT_ATTACHMENT) : '';
    if (text) {
      notes.push(`File attachment: ${att.name || 'file'} (${att.mime || 'text'}). Contents:`);
      parts.push({ type: 'text', text: `--- ${att.name || 'file'} ---\n${text}\n--- end ${att.name || 'file'} ---` });
    } else {
      notes.push(`Binary attachment: ${att.name || 'file'} (${att.mime || 'unknown'}, ${att.size || 0} bytes). Its binary content cannot be read as text.`);
    }
  }
  if (notes.length) parts.unshift({ type: 'text', text: notes.join('\n') });
  return parts;
}

function historyMessages(conversationId, excludeMessageId) {
  const all = db().messages.filter((m) => m.conversationId === conversationId && m.id !== excludeMessageId && m.role !== 'system');
  const recent = all.slice(-HISTORY_LIMIT);
  const out = [];
  for (const m of recent) {
    if (m.error && !m.content) continue;
    const text = String(m.content || '').slice(0, 8000);
    if (m.role === 'assistant') {
      const tools = (m.toolEvents || [])
        .filter((t) => t.status === 'ok')
        .map((t) => `- ${t.name}: ${String(t.summary || 'completed').slice(0, 200)}`);
      const suffix = tools.length ? `\n\n[Studio tools run: ${tools.join(' | ')}]` : '';
      out.push({ role: 'assistant', content: `${text}${suffix}` });
    } else {
      const atts = (m.attachments || []).map((a) => `[attached ${a.kind || 'file'}: ${a.name || 'file'}]`).join(' ');
      out.push({ role: 'user', content: `${text}${atts ? `\n${atts}` : ''}` });
    }
  }
  return out;
}

export function systemPromptFor({ user, conversation, projectId, promptText, customSkills }) {
  const matched = selectSkills(`${promptText} ${conversation?.title || ''}`, customSkills);
  const sections = [BASE_PERSONA, BLOCK_PROTOCOL, skillsPrompt(matched)];
  const context = projectContext(projectId, user.id);
  if (context) sections.push(`## Project context\n${context}`);
  const studio = publicStatus(user.id);
  if (studio.connected) {
    sections.push(
      `## Roblox Studio connection\nA RoForge Bridge is connected to "${studio.studioName}"${studio.projectName ? ` (project: ${studio.projectName}${studio.placeId ? `, place ${studio.placeId}` : ''})` : ''}.\nYou can call the Studio tools directly. Inspect the Explorer or read the relevant scripts before changing them. Report exactly what you created or changed, and where. If a tool errors, say what failed instead of pretending it worked.`,
    );
  } else {
    sections.push('## Roblox Studio connection\nNo Studio connection is active, so you cannot read or modify the user\'s place. Never imply you did. If the task needs Studio, give the code/steps and tell them to open Roblox Studio → connect the RoForge Bridge.');
  }
  if (!providerConfig().chatConfigured) {
    sections.push('## Note\nThis server has no AI provider key configured, so generation requests will fail with an honest error until the operator adds one.');
  }
  return { system: sections.join('\n\n'), skills: matched.map((s) => s.id) };
}

function parseAssetBlocks(text) {
  const blocks = [];
  const pattern = /```roforge:(image|model|ui|animation|script)\s*([\s\S]*?)```/gi;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    blocks.push({ kind: match[1].toLowerCase(), raw: match[2].trim(), index: match.index, full: match[0] });
  }
  return blocks;
}

async function materialiseBlocks({ blocks, user, projectId, emit, promptText }) {
  const assetIds = [];
  let cleaned = promptText === undefined ? '' : '';
  for (const block of blocks) {
    let payload;
    try {
      payload = JSON.parse(block.raw);
    } catch {
      emit({ type: 'notice', message: `The ${block.kind} block was not valid JSON, so no asset was created for it.` });
      continue;
    }
    try {
      let asset = null;
      if (block.kind === 'model') {
        asset = createModelAsset({ userId: user.id, projectId, spec: payload, prompt: payload.description || '', provider: 'ai', title: payload.name });
      } else if (block.kind === 'ui') {
        asset = createUIAsset({ userId: user.id, projectId, tree: payload, prompt: payload.name || '', provider: 'ai' });
      } else if (block.kind === 'animation') {
        asset = createAnimationAsset({ userId: user.id, projectId, spec: payload, prompt: payload.name || '', provider: 'ai' });
      } else if (block.kind === 'script') {
        asset = createScriptAsset({ userId: user.id, projectId, code: payload.code, title: payload.title, language: payload.language || 'luau', prompt: payload.title || '', provider: 'ai' });
      } else if (block.kind === 'image') {
        if (!providerConfig().imageConfigured) {
          emit({ type: 'notice', message: 'The assistant wrote an image prompt, but no image provider is configured on this server, so no image was generated. Add OPENAI_API_KEY or IMAGE_API_KEY, then retry.' });
          continue;
        }
        const preset = payload.preset || 'thumbnail';
        const images = await generateImages({ prompt: payload.prompt || '', aspect: payload.aspect || '16:9', count: Math.min(2, payload.count || 1) });
        for (const [index, img] of images.entries()) {
          const created = createImageAsset({
            userId: user.id,
            projectId,
            buffer: img.buffer,
            mime: img.mime,
            prompt: payload.prompt || '',
            provider: 'ai',
            title: `${payload.preset || 'image'} ${index + 1}`,
            preset,
            tool: preset === 'gamepass' ? 'gamepass' : preset === 'icon' ? 'icon' : 'thumbnail',
            meta: { style: payload.style || '' },
          });
          assetIds.push(created.id);
          emit({ type: 'asset', asset: { id: created.id, kind: created.kind, title: created.title, fileId: created.fileId, mime: created.mime, tool: created.tool, meta: created.meta } });
        }
        continue;
      }
      if (asset) {
        assetIds.push(asset.id);
        emit({ type: 'asset', asset: { id: asset.id, kind: asset.kind, title: asset.title, fileId: asset.fileId, mime: asset.mime, tool: asset.tool, meta: asset.meta } });
      }
    } catch (err) {
      emit({ type: 'notice', message: `Could not create the ${block.kind} asset: ${err?.message || err}` });
    }
  }
  return assetIds;
}

function stripBlocks(text) {
  return String(text || '')
    .replace(/```roforge:(image|model|ui|animation|script)\s*[\s\S]*?```/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function summariseToolResult(result) {
  if (result == null) return 'completed';
  if (typeof result === 'string') return result.slice(0, 300);
  try {
    const text = JSON.stringify(result);
    return text.length > 300 ? `${text.slice(0, 300)}…` : text;
  } catch {
    return 'completed';
  }
}

/**
 * Runs the assistant for one user turn, yielding stream events.
 * events: delta | tool | asset | notice | error | done
 */
export async function* runAssistant({ user, conversation, userMessage, attachments = [], signal, approvalToken }) {
  const cfg = providerConfig();
  if (!cfg.chatConfigured) {
    yield {
      type: 'error',
      code: 'provider_not_configured',
      message:
        'No AI provider is configured on this server yet, so RoForge AI cannot answer. Add OPENAI_API_KEY (and optionally AI_MODEL / AI_BASE_URL) in Settings → Environment variables, then reload this page.',
    };
    return;
  }

  const customSkills = db().skills.filter((s) => s.userId === user.id && (!s.projectId || s.projectId === conversation.projectId));
  const { system, skills } = systemPromptFor({
    user,
    conversation,
    projectId: conversation.projectId,
    promptText: userMessage.content || '',
    customSkills,
  });

  const messages = [{ role: 'system', content: system }, ...historyMessages(conversation.id, userMessage.id)];
  const contentParts = attachmentBlocks(attachments);
  const userText = String(userMessage.content || '').trim() || '(no text — see attachments)';
  if (contentParts.length) {
    messages.push({ role: 'user', content: [{ type: 'text', text: userText }, ...contentParts] });
  } else {
    messages.push({ role: 'user', content: userText });
  }

  const tools = studioToolsForModel(user.id);
  let full = '';
  const toolEvents = [];

  try {
    if (tools.length) {
      // Studio tools need a non-streaming round trip so tool calls stay reliable.
      let round = 0;
      let finalText = '';
      const working = [...messages];
      while (round < 5) {
        round += 1;
        const response = await completeChat({ messages: working, tools, signal, temperature: 0.5, maxTokens: 4096 });
        if (response.toolCalls?.length) {
          working.push({
            role: 'assistant',
            content: response.content || '',
            tool_calls: response.toolCalls,
          });
          for (const call of response.toolCalls) {
            const name = call.function?.name || 'unknown_tool';
            let args = {};
            try {
              args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
            } catch {
              args = {};
            }
            const event = { name, args, status: 'running', at: now() };
            yield { type: 'tool', name, args, status: 'running' };
            if (requiresApproval(name) && approvalToken !== 'approved') {
              event.status = 'blocked';
              event.summary = 'Destructive tool call was not approved by the user.';
              toolEvents.push(event);
              working.push({
                role: 'tool',
                tool_call_id: call.id,
                content: JSON.stringify({ error: 'The user did not approve this destructive operation. Ask before retrying.' }),
              });
              yield { type: 'tool', name, status: 'blocked', message: 'Destructive operation needs your approval in the Studio panel.' };
              continue;
            }
            try {
              const result = await callTool(user.id, name, args);
              event.status = 'ok';
              event.summary = summariseToolResult(result);
              toolEvents.push(event);
              working.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result).slice(0, 12000) });
              yield { type: 'tool', name, status: 'ok', summary: event.summary };
            } catch (err) {
              event.status = 'error';
              event.summary = String(err?.message || err).slice(0, 300);
              toolEvents.push(event);
              working.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify({ error: event.summary }) });
              yield { type: 'tool', name, status: 'error', message: event.summary };
            }
          }
          continue;
        }
        finalText = response.content || '';
        break;
      }
      if (!finalText) {
        finalText = 'The Studio tools finished running. Here is what happened:\n' + toolEvents.map((t) => `- ${t.name}: ${t.status} — ${t.summary || ''}`).join('\n');
      }
      for (const chunk of chunkText(finalText)) {
        full += chunk;
        yield { type: 'delta', text: chunk };
      }
    } else {
      for await (const event of streamChat({ messages, signal, temperature: 0.7, maxTokens: 4096 })) {
        if (event.type === 'delta') {
          full += event.text;
          yield { type: 'delta', text: event.text };
        }
      }
    }
  } catch (err) {
    if (err instanceof ProviderError) {
      yield { type: 'error', code: err.code, message: err.message };
      if (full) {
        yield { type: 'done', content: stripBlocks(full), toolEvents, skills, partial: true };
      }
      return;
    }
    if (err?.name === 'AbortError' || /aborted/i.test(String(err?.message))) {
      yield { type: 'done', content: stripBlocks(full), toolEvents, skills, partial: true };
      return;
    }
    yield { type: 'error', code: 'assistant_failed', message: `The assistant failed: ${err?.message || err}` };
    if (full) yield { type: 'done', content: stripBlocks(full), toolEvents, skills, partial: true };
    return;
  }

  const blocks = parseAssetBlocks(full);
  let assetIds = [];
  if (blocks.length) {
    assetIds = await materialiseBlocks({
      blocks,
      user,
      projectId: conversation.projectId,
      emit: (event) => events.push(event),
      promptText: userMessage.content || '',
    });
  }
  const pending = events.splice(0, events.length);
  for (const event of pending) yield event;
  yield { type: 'done', content: stripBlocks(full), toolEvents, skills, assetIds };
}

function* chunkText(text, size = 26) {
  const value = String(text || '');
  for (let i = 0; i < value.length; i += size) {
    yield value.slice(i, i + size);
  }
}

export { stripBlocks, parseAssetBlocks };
