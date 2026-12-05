import express from 'express';
import { db, save, now, readBinary, id } from '../lib/store.mjs';
import { requireUser } from '../lib/auth.mjs';
import { completeJSON, completeChat, generateImages, providerConfig, providerStatus, ProviderError, assertImageConfigured, assertChatConfigured } from '../lib/providers.mjs';
import {
  createModelAsset,
  createUIAsset,
  createAnimationAsset,
  createImageAsset,
  createScriptAsset,
  findAsset,
  assetSummary,
  sanitizeName,
} from '../lib/spec.mjs';
import { findTemplate, findImagePreset, IMAGE_PRESETS } from '../lib/templates.mjs';
import { normalizeModelSpec, normalizeUITree, normalizeAnimationSpec } from '../lib/generators.mjs';

const router = express.Router();

function fail(res, err) {
  if (err instanceof ProviderError) {
    const status = err.code === 'provider_not_configured' ? 503 : err.code === 'provider_auth' ? 502 : 502;
    return res.status(status).json({ error: err.message, code: err.code });
  }
  return res.status(500).json({ error: err?.message || 'Generation failed.' });
}

const MODEL_SYSTEM = `You are RoForge's 3D model planner for Roblox. You output a JSON object describing a Roblox-ready model built from parts.
Rules: units are Roblox studs (1 part stud). Keep models centred near the origin, resting on y=0 unless it is a handheld tool (then centre around y=1). Use 6-40 parts. Only these shapes: box, cylinder, sphere, wedge. Material must be one of Plastic, SmoothPlastic, Neon, Glass, Metal, Wood, WoodPlanks, Concrete, Brick, Cobblestone, Marble, Granite, Slate, Fabric, Grass, Sand, Rock, Basalt, Ice, DiamondPlate, Foil, CorrodedMetal, Pebble.
Return JSON: {"name":"PascalCaseName","description":"one sentence","primaryColor":"#rrggbb","parts":[{"name":"PascalCasePartName","shape":"box","size":[x,y,z],"position":[x,y,z],"rotation":[rx,ry,rz],"color":"#rrggbb","material":"Metal"}]}`;

const UI_SYSTEM = `You are RoForge's Roblox UI architect. You output a JSON ScreenGui tree.
Node shape: {"name":"Name","type":"ScreenGui|Frame|TextLabel|TextButton|ImageLabel|ImageButton|ScrollingFrame|TextBox|UICorner|UIStroke|UIGradient|UIPadding|UIGridLayout|UIListLayout|UIAspectRatioConstraint","props":{...},"children":[...]}
Allowed props: Size, Position, AnchorPoint (strings like "0.5,0,0.5,0"), BackgroundColor3 ("#rrggbb"), BackgroundTransparency, Text, TextColor3, TextScaled, TextSize, Font, CornerRadius (UICorner), Thickness/Color (UIStroke), Rotation, ZIndex, LayoutOrder, PaddingLeft.., FillDirection, CellSize, CellPadding, ClipsDescendants, AutomaticSize, Visible.
Design for 1280x720 desktop with mobile-safe sizes (elements scale with UDim2). Always include UICorner and UIStroke where a card is used. Use the RoForge blue accent #3b82f6, dark navy #0b1220 panels and white text.
Return JSON: {"name":"GuiName","children":[...]}`;

const ANIM_SYSTEM = `You are RoForge's animation director for Roblox R6/R15 rigs. Output JSON only.
Return JSON: {"name":"AnimName","rig":"R15","loop":true,"priority":"Idle|Movement|Action|Core","duration":2.4,"keyframes":[{"time":0,"label":"Start","pose":{"RightUpperArm":[0,0,10],"LeftUpperArm":[0,0,-10]}}]}
Pose keys are joint names in degrees [x,y,z]. R15 joints: Root, Waist, Neck, LeftShoulder, LeftElbow, LeftWrist, RightShoulder, RightElbow, RightWrist, LeftHip, LeftKnee, LeftAnkle, RightHip, RightKnee, RightAnkle. R6 joints: Torso, Head, LeftArm, RightArm, LeftLeg, RightLeg. First keyframe at time 0 and last at duration. Use 3-8 keyframes.`;

function parseJsonBlock(text) {
  if (!text) return null;
  const trimmed = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function projectIdFor(user, value) {
  if (!value) return null;
  const project = db().projects.find((p) => p.id === value && p.userId === user.id);
  return project?.id || null;
}

router.get('/providers', (req, res) => {
  res.json({ providers: providerStatus(), imagePresets: IMAGE_PRESETS });
});

// Image renders take 5-30s, longer than the hosting edge keeps a single request open,
// so generation runs as a job the client polls instead of one long-held HTTP request.
const imageJobs = new Map();
const IMAGE_JOB_TTL = 20 * 60 * 1000;

function pruneImageJobs() {
  const cutoff = Date.now() - IMAGE_JOB_TTL;
  for (const [jobId, job] of imageJobs) {
    if (job.createdAt < cutoff) imageJobs.delete(jobId);
  }
}

async function runImageJob(job, params) {
  const { user, prompt, presetDef, preset, style, projectId, tool, count, format } = params;
  try {
    const styledPrompt = [
      prompt,
      style ? `Visual style: ${style}.` : '',
      `Composition for ${presetDef.label} (${presetDef.width}x${presetDef.height}, ${presetDef.aspect}): ${presetDef.composition}`,
      presetDef.guidance,
      'Roblox promotional art quality, clean readable focal point, no watermark, no text artifacts unless requested.',
    ]
      .filter(Boolean)
      .join('\n');
    const images = await generateImages({
      prompt: styledPrompt,
      aspect: presetDef.aspect,
      count,
      width: presetDef.width,
      height: presetDef.height,
      format,
    });
    const imageStatus = providerStatus().image;
    const created = images.map((img, index) =>
      createImageAsset({
        userId: user.id,
        projectId,
        buffer: img.buffer,
        mime: img.mime,
        prompt,
        provider: img.model || imageStatus.model,
        title: `${sanitizeName(prompt.split(/[.\n]/)[0]).slice(0, 40)} ${index + 1}`,
        preset,
        tool,
        meta: {
          style,
          preset: presetDef.label,
          width: presetDef.width,
          height: presetDef.height,
          format,
          provider: imageStatus.provider,
          model: img.model || imageStatus.model,
          revisedPrompt: img.revisedPrompt || '',
        },
      }),
    );
    job.assets = created.map(assetSummary);
    job.status = 'done';
  } catch (err) {
    job.status = 'error';
    job.error = err?.message || 'Image generation failed.';
    job.code = err?.code || 'image_failed';
    console.error('[image-job]', job.id, job.code, job.error);
  } finally {
    job.finishedAt = Date.now();
  }
}

router.post('/generate/image', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  try {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) return res.status(400).json({ error: 'Describe the image you want to generate.' });
    const preset = String(req.body?.preset || 'thumbnail');
    const presetDef = findImagePreset(preset);
    const count = Math.max(1, Math.min(4, Number(req.body?.count) || 1));
    const style = String(req.body?.style || '');
    const projectId = projectIdFor(user, req.body?.projectId);
    const tool = String(req.body?.tool || 'thumbnail');
    const format = ['jpg', 'jpeg'].includes(String(req.body?.format || '').toLowerCase()) ? 'jpg' : 'png';
    assertImageConfigured();
    pruneImageJobs();
    const job = {
      id: id('imgjob'),
      userId: user.id,
      status: 'pending',
      assets: [],
      error: null,
      code: null,
      createdAt: Date.now(),
    };
    imageJobs.set(job.id, job);
    res.status(202).json({ job: { id: job.id, status: job.status } });
    void runImageJob(job, { user, prompt, presetDef, preset, style, projectId, tool, count, format });
  } catch (err) {
    if (res.headersSent) {
      console.error('[image-job] dispatch failed', err);
      return;
    }
    fail(res, err);
  }
});

router.get('/generate/image/jobs/:jobId', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const job = imageJobs.get(String(req.params.jobId || ''));
  if (!job || job.userId !== user.id) {
    return res.status(404).json({ error: 'That generation job is no longer available.', code: 'job_not_found' });
  }
  res.json({
    job: { id: job.id, status: job.status, assets: job.assets, error: job.error, code: job.code },
  });
});

router.post('/generate/model', async (req, res) => {
  const user = requireUser(res.req, res);
  if (!user) return;
  const projectId = projectIdFor(user, req.body?.projectId);
  const templateId = req.body?.templateId;
  const prompt = String(req.body?.prompt || '').trim();
  if (templateId && !prompt) {
    const template = findTemplate(templateId);
    if (!template) return res.status(404).json({ error: 'Template not found.' });
    const spec = normalizeModelSpec(template.payload);
    const asset = createModelAsset({
      userId: user.id,
      projectId,
      spec,
      prompt: template.description,
      provider: 'template',
      title: template.name,
      notes: `Built from the "${template.name}" template.`,
    });
    return res.status(201).json({ asset: assetSummary(asset), template: { id: template.id, name: template.name } });
  }
  if (!prompt) return res.status(400).json({ error: 'Describe the model you want.' });
  try {
    assertChatConfigured();
    const color = /^#[0-9a-f]{6}$/i.test(req.body?.color || '') ? req.body.color : '#3b82f6';
    const raw = await completeJSON({
      system: MODEL_SYSTEM,
      prompt: `Build this Roblox model: ${prompt}\nPrimary colour: ${color}. Category hint: ${req.body?.category || 'general'}.`,
      temperature: 0.6,
      maxTokens: 6000,
    });
    const parsed = parseJsonBlock(raw);
    if (!parsed) throw new ProviderError('The model planner returned unreadable data. Try again or rephrase the request.', { code: 'bad_model_json' });
    const spec = normalizeModelSpec(parsed);
    const asset = createModelAsset({
      userId: user.id,
      projectId,
      spec,
      prompt,
      provider: providerConfig().chatModel,
      title: spec.name,
    });
    res.status(201).json({ asset: assetSummary(asset) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/generate/ui', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const projectId = projectIdFor(user, req.body?.projectId);
  const templateId = req.body?.templateId;
  const prompt = String(req.body?.prompt || '').trim();
  if (templateId && !prompt) {
    const template = findTemplate(templateId);
    if (!template) return res.status(404).json({ error: 'Template not found.' });
    const tree = normalizeUITree(template.payload);
    const asset = createUIAsset({ userId: user.id, projectId, tree, prompt: template.description, provider: 'template', title: template.name });
    return res.status(201).json({ asset: assetSummary(asset) });
  }
  if (!prompt) return res.status(400).json({ error: 'Describe the interface you want.' });
  try {
    assertChatConfigured();
    const raw = await completeJSON({
      system: UI_SYSTEM,
      prompt: `Design this Roblox interface: ${prompt}`,
      temperature: 0.5,
      maxTokens: 7000,
    });
    const parsed = parseJsonBlock(raw);
    if (!parsed) throw new ProviderError('The UI planner returned unreadable data. Try again.', { code: 'bad_ui_json' });
    const tree = normalizeUITree(parsed);
    const asset = createUIAsset({ userId: user.id, projectId, tree, prompt, provider: providerConfig().chatModel, title: tree.name });
    res.status(201).json({ asset: assetSummary(asset) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/generate/animation', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const projectId = projectIdFor(user, req.body?.projectId);
  const templateId = req.body?.templateId;
  const prompt = String(req.body?.prompt || '').trim();
  if (templateId && !prompt) {
    const template = findTemplate(templateId);
    if (!template) return res.status(404).json({ error: 'Template not found.' });
    const spec = normalizeAnimationSpec(template.payload);
    const asset = createAnimationAsset({ userId: user.id, projectId, spec, prompt: template.description, provider: 'template', title: template.name });
    return res.status(201).json({ asset: assetSummary(asset) });
  }
  if (!prompt) return res.status(400).json({ error: 'Describe the animation you want.' });
  try {
    assertChatConfigured();
    const rig = String(req.body?.rig || 'R15').toUpperCase() === 'R6' ? 'R6' : 'R15';
    const raw = await completeJSON({
      system: ANIM_SYSTEM,
      prompt: `Create a ${rig} animation: ${prompt}`,
      temperature: 0.6,
      maxTokens: 5000,
    });
    const parsed = parseJsonBlock(raw);
    if (!parsed) throw new ProviderError('The animation planner returned unreadable data. Try again.', { code: 'bad_animation_json' });
    parsed.rig = rig;
    const spec = normalizeAnimationSpec(parsed);
    const asset = createAnimationAsset({ userId: user.id, projectId, spec, prompt, provider: providerConfig().chatModel, title: spec.name });
    res.status(201).json({ asset: assetSummary(asset) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/generate/script', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Describe the script you want.' });
  const projectId = projectIdFor(user, req.body?.projectId);
  try {
    assertChatConfigured();
    const raw = await completeChat({
      messages: [
        {
          role: 'system',
          content:
            'You are RoForge Script Studio. Return only the complete Luau script in a single ```lua fenced block, no prose before or after. Use modern Luau, strict typing where it helps, server-authoritative patterns, and comments for each section. If a server and client script are both needed, return both blocks separated by a line reading --- FILE: Name.server.lua and --- FILE: Name.client.lua.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      maxTokens: 6000,
    });
    const text = raw.content || '';
    const blocks = [...text.matchAll(/```(?:lua|luau)?\s*([\s\S]*?)```/gi)].map((m) => m[1].trim());
    const code = blocks.length ? blocks.join('\n\n') : text.trim();
    const asset = createScriptAsset({
      userId: user.id,
      projectId,
      code,
      title: sanitizeName(prompt.split(/[.\n]/)[0]).slice(0, 40) || 'GeneratedScript',
      language: 'luau',
      prompt,
      provider: providerConfig().chatModel,
      meta: { blocks: Math.max(1, blocks.length) },
    });
    res.status(201).json({ asset: assetSummary(asset) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/assets/:assetId/edit', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const asset = findAsset(user.id, req.params.assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found.' });
  const instruction = String(req.body?.instruction || '').trim();
  if (!instruction) return res.status(400).json({ error: 'Describe the change you want.' });
  try {
    assertChatConfigured();
    if (asset.kind === 'model') {
      const raw = await completeJSON({
        system: MODEL_SYSTEM,
        prompt: `Current model JSON:\n${JSON.stringify(asset.spec)}\n\nApply this change and keep everything else identical where possible: ${instruction}`,
        temperature: 0.4,
        maxTokens: 6000,
      });
      const parsed = parseJsonBlock(raw);
      if (!parsed) throw new ProviderError('The model editor returned unreadable data.', { code: 'bad_model_json' });
      asset.spec = normalizeModelSpec(parsed);
      asset.updatedAt = now();
      save();
      return res.json({ asset: assetSummary(asset) });
    }
    if (asset.kind === 'ui') {
      const raw = await completeJSON({
        system: UI_SYSTEM,
        prompt: `Current ScreenGui JSON:\n${JSON.stringify(asset.tree)}\n\nApply this change, preserving the rest of the structure: ${instruction}`,
        temperature: 0.4,
        maxTokens: 7000,
      });
      const parsed = parseJsonBlock(raw);
      if (!parsed) throw new ProviderError('The UI editor returned unreadable data.', { code: 'bad_ui_json' });
      asset.tree = normalizeUITree(parsed);
      asset.updatedAt = now();
      save();
      return res.json({ asset: assetSummary(asset) });
    }
    if (asset.kind === 'animation') {
      const raw = await completeJSON({
        system: ANIM_SYSTEM,
        prompt: `Current animation JSON:\n${JSON.stringify(asset.spec)}\n\nApply this change: ${instruction}`,
        temperature: 0.4,
        maxTokens: 5000,
      });
      const parsed = parseJsonBlock(raw);
      if (!parsed) throw new ProviderError('The animation editor returned unreadable data.', { code: 'bad_animation_json' });
      parsed.rig = asset.spec?.rig || 'R15';
      asset.spec = normalizeAnimationSpec(parsed);
      asset.updatedAt = now();
      save();
      return res.json({ asset: assetSummary(asset) });
    }
    if (asset.kind === 'script') {
      const raw = await completeChat({
        messages: [
          {
            role: 'system',
            content:
              'You are RoForge Script Studio editing an existing Luau script. Read the whole script, identify the real cause of any bug, and change only what is necessary. Return the complete revised script in one ```lua block, then a short list of the exact changes and where the script belongs in Studio.',
          },
          { role: 'user', content: `Script:\n\`\`\`lua\n${asset.meta?.code || ''}\n\`\`\`\n\nRequested change: ${instruction}` },
        ],
        temperature: 0.3,
        maxTokens: 7000,
      });
      const text = raw.content || '';
      const match = text.match(/```(?:lua|luau)?\s*([\s\S]*?)```/i);
      if (match) asset.meta = { ...asset.meta, code: match[1].trim() };
      asset.updatedAt = now();
      save();
      return res.json({ asset: assetSummary(asset), notes: text.replace(/```[\s\S]*?```/g, '').trim() });
    }
    if (asset.kind === 'image') {
      assertImageConfigured();
      const images = await generateImages({
        prompt: `${asset.prompt}\n\nRevision: ${instruction}`,
        aspect: asset.meta?.preset?.includes('512') || asset.meta?.preset?.includes('150') ? '1:1' : '16:9',
        count: 1,
      });
      const created = createImageAsset({
        userId: user.id,
        projectId: asset.projectId,
        buffer: images[0].buffer,
        mime: images[0].mime,
        prompt: `${asset.prompt} — ${instruction}`,
        provider: providerConfig().imageModel,
        title: `${asset.title} (rev)`,
        preset: asset.meta?.presetId || 'thumbnail',
        tool: asset.tool,
        meta: { ...asset.meta, editedFrom: asset.id },
      });
      return res.status(201).json({ asset: assetSummary(created) });
    }
    res.status(400).json({ error: 'This asset type cannot be edited with AI.' });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/analyze', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const fileId = String(req.body?.fileId || '');
  const prompt = String(req.body?.prompt || 'Describe this image in detail: layout, colours, components, proportions and style.');
  const stored = readBinary(fileId);
  if (!stored) return res.status(404).json({ error: 'Upload the image first.' });
  try {
    assertChatConfigured();
    const mime = String(req.body?.mime || 'image/png');
    const result = await completeChat({
      messages: [
        {
          role: 'system',
          content:
            'You are RoForge\'s visual analyst for Roblox development. Describe what you actually see: layout regions, components, colours with hex values, spacing and proportions, text content, iconography and art style. Be concrete and structured, then state how a Roblox developer would rebuild it (ScreenGui hierarchy or thumbnail composition).',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:${mime};base64,${stored.buffer.toString('base64')}` } },
          ],
        },
      ],
      temperature: 0.3,
      maxTokens: 2500,
    });
    res.json({ analysis: result.content || '' });
  } catch (err) {
    fail(res, err);
  }
});

export default router;
