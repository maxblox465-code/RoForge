import {
  normalizeModelSpec,
  modelToOBJ,
  modelToGLB,
  modelToLuau,
  modelTriangles,
  normalizeUITree,
  uiToLuau,
  normalizeAnimationSpec,
  animationToRbxmx,
  animationToLuau,
} from './generators.mjs';
import { db, id, now, save, writeBinary } from './store.mjs';

export const ASSET_KINDS = ['image', 'model', 'ui', 'script', 'animation', 'texture', 'file'];

export function sanitizeName(value, fallback = 'Untitled') {
  const text = String(value || '').replace(/[\r\n\t]+/g, ' ').trim();
  return text.slice(0, 120) || fallback;
}

function slug(value) {
  return sanitizeName(value, 'roforge').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'roforge';
}

export function pushAsset(asset) {
  const record = {
    id: id('asset'),
    folderId: null,
    favorite: false,
    createdAt: now(),
    updatedAt: now(),
    ...asset,
  };
  db().assets.unshift(record);
  save();
  return record;
}

export function createModelAsset({ userId, projectId, spec, prompt, provider = 'ai', title, notes = '' }) {
  const clean = normalizeModelSpec(spec);
  const glb = modelToGLB(clean);
  const file = writeBinary(Buffer.from(glb), 'glb');
  return pushAsset({
    userId,
    projectId: projectId || null,
    kind: 'model',
    tool: 'model',
    title: sanitizeName(title || clean.name, 'Generated model'),
    prompt: prompt || '',
    provider,
    notes,
    spec: clean,
    fileId: file.fileId,
    mime: 'model/gltf-binary',
    meta: {
      parts: clean.parts.length,
      triangles: modelTriangles(clean),
      primaryColor: clean.primaryColor,
      size: modelBounds(clean),
    },
  });
}

function modelBounds(spec) {
  const dims = [0, 0, 0];
  for (const p of spec.parts) {
    dims[0] = Math.max(dims[0], p.size[0] + Math.abs(p.position[0]) * 2);
    dims[1] = Math.max(dims[1], p.size[1] + Math.abs(p.position[1]) * 2);
    dims[2] = Math.max(dims[2], p.size[2] + Math.abs(p.position[2]) * 2);
  }
  return dims.map((v) => Math.round(v * 10) / 10);
}

export function createUIAsset({ userId, projectId, tree, prompt, provider = 'ai', title }) {
  const clean = normalizeUITree(tree);
  const luau = uiToLuau(clean, { scriptName: `${slug(clean.name)}_Build` });
  const file = writeBinary(Buffer.from(luau, 'utf8'), 'lua');
  return pushAsset({
    userId,
    projectId: projectId || null,
    kind: 'ui',
    tool: 'ui',
    title: sanitizeName(title || clean.name, 'Generated UI'),
    prompt: prompt || '',
    provider,
    tree: clean,
    fileId: file.fileId,
    mime: 'text/plain',
    meta: { elements: countTree(clean), scriptName: `${slug(clean.name)}_Build` },
  });
}

function countTree(node) {
  let total = 1;
  for (const child of node.children || []) total += countTree(child);
  return total;
}

export function createAnimationAsset({ userId, projectId, spec, prompt, provider = 'ai', title }) {
  const clean = normalizeAnimationSpec(spec);
  const rbxmx = animationToRbxmx(clean);
  const file = writeBinary(Buffer.from(rbxmx, 'utf8'), 'rbxmx');
  return pushAsset({
    userId,
    projectId: projectId || null,
    kind: 'animation',
    tool: 'animation',
    title: sanitizeName(title || clean.name, 'Generated animation'),
    prompt: prompt || '',
    provider,
    spec: clean,
    fileId: file.fileId,
    mime: 'application/xml',
    meta: {
      rig: clean.rig,
      duration: clean.duration,
      keyframes: clean.keyframes.length,
      priority: clean.priority,
      loop: clean.loop,
    },
  });
}

export function createImageAsset({ userId, projectId, buffer, mime, prompt, provider = 'ai', title, preset, tool = 'thumbnail', meta = {} }) {
  const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
  const file = writeBinary(buffer, ext);
  return pushAsset({
    userId,
    projectId: projectId || null,
    kind: tool === 'texture' ? 'texture' : 'image',
    tool,
    title: sanitizeName(title, 'Generated image'),
    prompt: prompt || '',
    provider,
    fileId: file.fileId,
    mime,
    meta: { preset: preset || null, ...meta, bytes: buffer.length },
  });
}

export function createScriptAsset({ userId, projectId, code, title, language = 'luau', prompt = '', provider = 'ai', meta = {} }) {
  const file = writeBinary(Buffer.from(String(code || ''), 'utf8'), language === 'luau' ? 'lua' : 'txt');
  return pushAsset({
    userId,
    projectId: projectId || null,
    kind: 'script',
    tool: 'script',
    title: sanitizeName(title, 'Script'),
    prompt,
    provider,
    language,
    fileId: file.fileId,
    mime: 'text/plain',
    meta: { lines: String(code || '').split('\n').length, ...meta },
  });
}

export function exportAsset(asset, format) {
  if (!asset) return null;
  const name = slug(asset.title);
  if (asset.kind === 'model') {
    const spec = normalizeModelSpec(asset.spec);
    if (format === 'obj') return { filename: `${name}.obj`, mime: 'text/plain', body: Buffer.from(modelToOBJ(spec), 'utf8') };
    if (format === 'luau') return { filename: `${name}_Build.lua`, mime: 'text/plain', body: Buffer.from(modelToLuau(spec, { scriptName: `${name}_Build` }), 'utf8') };
    if (format === 'json') return { filename: `${name}.json`, mime: 'application/json', body: Buffer.from(JSON.stringify(spec, null, 2), 'utf8') };
    return { filename: `${name}.glb`, mime: 'model/gltf-binary', body: Buffer.from(modelToGLB(spec)) };
  }
  if (asset.kind === 'ui') {
    const tree = normalizeUITree(asset.tree);
    if (format === 'luau' || !format) return { filename: `${name}.lua`, mime: 'text/plain', body: Buffer.from(uiToLuau(tree, { scriptName: `${name}_Build` }), 'utf8') };
    return { filename: `${name}.json`, mime: 'application/json', body: Buffer.from(JSON.stringify(tree, null, 2), 'utf8') };
  }
  if (asset.kind === 'animation') {
    const spec = normalizeAnimationSpec(asset.spec);
    if (format === 'rbxmx') return { filename: `${name}.rbxmx`, mime: 'application/xml', body: Buffer.from(animationToRbxmx(spec), 'utf8') };
    if (format === 'luau') return { filename: `${name}_Play.lua`, mime: 'text/plain', body: Buffer.from(animationToLuau(spec, { animationId: asset.meta?.animationId || '' }), 'utf8') };
    return { filename: `${name}.json`, mime: 'application/json', body: Buffer.from(JSON.stringify(spec, null, 2), 'utf8') };
  }
  return null;
}

export function assetSummary(asset) {
  if (!asset) return null;
  return {
    id: asset.id,
    kind: asset.kind,
    tool: asset.tool,
    title: asset.title,
    prompt: asset.prompt,
    provider: asset.provider,
    projectId: asset.projectId,
    folderId: asset.folderId,
    favorite: Boolean(asset.favorite),
    fileId: asset.fileId,
    mime: asset.mime,
    meta: asset.meta || {},
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

export function findAsset(userId, assetId) {
  return db().assets.find((a) => a.id === assetId && a.userId === userId) || null;
}

export function projectContext(projectId, userId) {
  if (!projectId) return '';
  const project = db().projects.find((p) => p.id === projectId && p.userId === userId);
  if (!project) return '';
  const assets = db().assets.filter((a) => a.projectId === projectId && a.userId === userId).slice(0, 30);
  const lines = [`Active project: ${project.name}${project.description ? ` — ${project.description}` : ''}`];
  if (assets.length) {
    lines.push('Project assets already created:');
    for (const a of assets) lines.push(`- [${a.kind}] ${a.title}${a.prompt ? ` (request: ${String(a.prompt).slice(0, 90)})` : ''}`);
  }
  const convos = db().conversations.filter((c) => c.projectId === projectId && c.userId === userId);
  if (convos.length) lines.push(`Conversations in this project: ${convos.map((c) => c.title).slice(0, 8).join(', ')}`);
  return lines.join('\n');
}
