/**
 * RoForge provider layer.
 *
 * Every AI capability is routed through a small, replaceable module so a
 * different vendor can be swapped in through environment variables without
 * touching the frontend. Keys are only ever read on the server.
 */

const DEFAULT_BASE = 'https://api.openai.com/v1';
// Hugging Face Inference API (router) — FLUX.1-schnell is the default image model.
const HF_IMAGE_BASE = 'https://router.huggingface.co/hf-inference/models';
const HF_IMAGE_MODEL = 'black-forest-labs/FLUX.1-schnell';
// Pollinations.ai renders without an API key or credits, which keeps Roblox art
// generation available even when no paid inference account is configured.
const POLLINATIONS_BASE = 'https://image.pollinations.ai/prompt';
const POLLINATIONS_MODEL = 'flux';

export class ProviderError extends Error {
  constructor(message, { code = 'provider_error', status = 502, detail = '' } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export function providerConfig() {
  const chatKey =
    process.env.OPENAI_API_KEY ||
    process.env.AI_API_KEY ||
    process.env.ROFORGE_AI_KEY ||
    '';
  const chatBase = (process.env.AI_BASE_URL || process.env.OPENAI_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');
  const chatModel = process.env.AI_MODEL || process.env.OPENAI_MODEL || 'gpt-4.1-mini';
  const visionModel = process.env.AI_VISION_MODEL || chatModel;

  const imageBaseEnv = (process.env.IMAGE_BASE_URL || '').trim().replace(/\/+$/, '');
  const imageModelEnv = (process.env.IMAGE_MODEL || '').trim();
  const imageKeyEnv = (
    process.env.IMAGE_API_KEY ||
    process.env.HUGGINGFACE_API_KEY ||
    process.env.HF_TOKEN ||
    ''
  ).trim();

  // Image work defaults to keyless Pollinations.ai so Roblox art renders without
  // a paid provider account. IMAGE_PROVIDER=huggingface or =openai opts back into
  // a keyed endpoint, and leftover IMAGE_BASE_URL / IMAGE_MODEL values from an
  // earlier setup cannot silently redirect generation.
  const imageProviderEnv = (process.env.IMAGE_PROVIDER || '').trim().toLowerCase();
  const imageProvider =
    imageProviderEnv === 'openai' ? 'openai' : imageProviderEnv === 'huggingface' ? 'huggingface' : 'pollinations';
  const keyless = imageProvider === 'pollinations';
  const huggingFace = imageProvider === 'huggingface';
  const hfBase = /huggingface\.co/i.test(imageBaseEnv) ? imageBaseEnv : HF_IMAGE_BASE;
  const hfModel = imageModelEnv.includes('/') ? imageModelEnv : HF_IMAGE_MODEL;
  const imageKey = huggingFace ? imageKeyEnv : imageKeyEnv || chatKey;
  const imageBase = keyless ? POLLINATIONS_BASE : huggingFace ? hfBase : imageBaseEnv || chatBase;
  const imageModel = keyless ? POLLINATIONS_MODEL : huggingFace ? hfModel : imageModelEnv || 'gpt-image-1';

  return {
    chatKey,
    chatBase,
    chatModel,
    visionModel,
    imageProvider,
    imageKey,
    imageBase,
    imageModel,
    imageKeyless: keyless,
    chatConfigured: Boolean(chatKey),
    // Pollinations needs no credential, so image generation is always available.
    imageConfigured: keyless || Boolean(imageKey),
  };
}

export function providerStatus() {
  const cfg = providerConfig();
  return {
    chat: {
      configured: cfg.chatConfigured,
      model: cfg.chatModel,
      endpoint: cfg.chatBase,
      visionModel: cfg.visionModel,
    },
    image: {
      configured: cfg.imageConfigured,
      keyless: cfg.imageKeyless,
      provider: cfg.imageProvider,
      model: cfg.imageModel,
      endpoint: cfg.imageBase,
      exactPresetSizes: true,
    },
    requiredEnvironment: cfg.imageProvider === 'pollinations' ? ['OPENAI_API_KEY'] : cfg.imageConfigured ? ['OPENAI_API_KEY'] : ['OPENAI_API_KEY', 'IMAGE_API_KEY'],
    optionalEnvironment: ['AI_BASE_URL', 'AI_MODEL', 'AI_VISION_MODEL', 'IMAGE_API_KEY', 'IMAGE_PROVIDER', 'IMAGE_MODEL', 'IMAGE_BASE_URL'],
  };
}

function friendlyStatus(status, bodyText = '') {
  if (status === 401 || status === 403) {
    return { code: 'provider_auth_failed', message: 'The AI provider rejected the server API key. Check the key in Settings → Environment variables.' };
  }
  if (status === 429) {
    return { code: 'provider_rate_limited', message: 'The AI provider is rate limiting or out of credits. Wait a moment, then retry or switch provider.' };
  }
  if (status === 404) {
    return { code: 'provider_model_missing', message: 'The configured model is not available on this provider account. Set AI_MODEL to a model your key can use.' };
  }
  if (status >= 500) {
    return { code: 'provider_unavailable', message: 'The AI provider returned a server error. Retry in a moment.' };
  }
  return { code: 'provider_error', message: `The AI provider rejected the request (HTTP ${status}). ${String(bodyText).slice(0, 300)}`.trim() };
}

async function providerFetch(url, { apiKey, body, signal, timeoutMs = 120000, accept }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('provider timeout')), timeoutMs);
  const onAbort = () => controller.abort(new Error('aborted'));
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
        accept: accept || 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const info = friendlyStatus(res.status, text);
      throw new ProviderError(info.message, { ...info, status: res.status, detail: text.slice(0, 800) });
    }
    return res;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (controller.signal.aborted) {
      throw new ProviderError('The generation was stopped or timed out.', { code: 'aborted', status: 499 });
    }
    throw new ProviderError(`Could not reach the AI provider: ${err?.message || err}`, { code: 'provider_unreachable', status: 502 });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export function assertChatConfigured() {
  const cfg = providerConfig();
  if (!cfg.chatConfigured) {
    throw new ProviderError(
      'No AI provider is configured on this server. Add OPENAI_API_KEY (and optionally AI_MODEL / AI_BASE_URL) in Settings → Environment variables, then reload.',
      { code: 'provider_not_configured', status: 503 },
    );
  }
  return cfg;
}

export function assertImageConfigured() {
  const cfg = providerConfig();
  if (!cfg.imageConfigured) {
    throw new ProviderError(
      'No image generation provider is configured on this server. Add IMAGE_API_KEY in Settings → Environment variables, or leave the default keyless Pollinations.ai provider in place, then reload.',
      { code: 'provider_not_configured', status: 503 },
    );
  }
  return cfg;
}

/** Streaming chat completion. Yields {type:'delta'|'done', text}. */
export async function* streamChat({ messages, signal, model, temperature = 0.7, maxTokens = 4096 }) {
  const cfg = assertChatConfigured();
  const res = await providerFetch(`${cfg.chatBase}/chat/completions`, {
    apiKey: cfg.chatKey,
    signal,
    accept: 'text/event-stream',
    body: {
      model: model || cfg.chatModel,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
    },
  });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let parsed;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue;
      }
      const delta = parsed?.choices?.[0]?.delta?.content;
      if (typeof delta === 'string' && delta.length) {
        full += delta;
        yield { type: 'delta', text: delta };
      }
      const finish = parsed?.choices?.[0]?.finish_reason;
      if (finish) {
        yield { type: 'done', text: full, finish };
      }
    }
  }
  return full;
}

/** Non-streaming completion, optionally with tool definitions. */
export async function completeChat({ messages, tools, signal, model, temperature = 0.4, maxTokens = 4096 }) {
  const cfg = assertChatConfigured();
  const body = {
    model: model || cfg.chatModel,
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (tools?.length) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }
  const res = await providerFetch(`${cfg.chatBase}/chat/completions`, { apiKey: cfg.chatKey, signal, body });
  const json = await res.json();
  const choice = json?.choices?.[0];
  const message = choice?.message || {};
  return {
    content: typeof message.content === 'string' ? message.content : '',
    toolCalls: Array.isArray(message.tool_calls) ? message.tool_calls : [],
    raw: message,
    finish: choice?.finish_reason,
  };
}

function parseJsonLoose(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new ProviderError('The AI returned an empty response.', { code: 'empty_response' });
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch { /* fall through */ }
    }
    throw new ProviderError('The AI response was not valid JSON. Try again, or describe the result more concretely.', {
      code: 'invalid_json',
      status: 502,
      detail: raw.slice(0, 500),
    });
  }
}

/** Ask the model for a JSON document matching a described shape. */
export async function completeJSON({ system, prompt, signal, model, temperature = 0.5, maxTokens = 6000 }) {
  const cfg = assertChatConfigured();
  const res = await providerFetch(`${cfg.chatBase}/chat/completions`, {
    apiKey: cfg.chatKey,
    signal,
    body: {
      model: model || cfg.chatModel,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      temperature,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    },
  });
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || '';
  return parseJsonLoose(text);
}

const IMAGE_SIZE_FOR_RATIO = {
  '16:9': '1536x1024',
  '9:16': '1024x1536',
  '1:1': '1024x1024',
  '4:3': '1024x1024',
  '3:2': '1536x1024',
};

export function providerSizeFor(aspect = '1:1') {
  return IMAGE_SIZE_FOR_RATIO[aspect] || '1024x1024';
}

function dimsForAspect(aspect = '1:1') {
  switch (aspect) {
    case '16:9': return { width: 1024, height: 576 };
    case '9:16': return { width: 576, height: 1024 };
    case '4:3': return { width: 1024, height: 768 };
    case '3:2': return { width: 1024, height: 683 };
    default: return { width: 1024, height: 1024 };
  }
}

/**
 * FLUX.1-schnell renders best on a 1024px long edge with dimensions in
 * multiples of 16, so presets are generated at that size and then resampled
 * onto the exact Roblox canvas the user picked.
 */
export function generationSizeFor(width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const scale = 1024 / Math.max(w, h);
  const snap = (value) => Math.min(1024, Math.max(64, Math.round((value * scale) / 16) * 16));
  return { width: snap(w), height: snap(h) };
}

/** Resample generated art onto the exact preset canvas (150x150 gamepass, 512x512 icon, 1920x1080 thumbnail). */
export async function fitImageToSize(buffer, { width, height, format = 'png' } = {}) {
  const target = {
    width: Math.max(1, Math.round(Number(width) || 1)),
    height: Math.max(1, Math.round(Number(height) || 1)),
  };
  const wantJpeg = ['jpg', 'jpeg'].includes(String(format).toLowerCase());
  try {
    const { default: sharp } = await import('sharp');
    const pipeline = sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize(target.width, target.height, { fit: 'cover', position: 'attention' });
    const out = wantJpeg
      ? await pipeline.jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer()
      : await pipeline.png({ compressionLevel: 9 }).toBuffer();
    return { buffer: out, mime: wantJpeg ? 'image/jpeg' : 'image/png', width: target.width, height: target.height };
  } catch (err) {
    throw new ProviderError(
      `The image was generated but could not be resized to ${target.width}x${target.height}: ${err?.message || err}`,
      { code: 'image_resize_failed', status: 500 },
    );
  }
}

/**
 * Hugging Face retired black-forest-labs/FLUX.1-schnell from the shared
 * hf-inference provider (HTTP 410), while the model is still served by the
 * router's partner providers. Try each endpoint in order and use the first
 * one that actually returns an image.
 */
function hfImageCandidates(cfg, model = cfg.imageModel) {
  const urls = [
    `https://router.huggingface.co/hf-inference/models/${model}`,
    `https://router.huggingface.co/fal-ai/models/${model}`,
    `https://router.huggingface.co/wavespeed/models/${model}`,
  ];
  // Only the FLUX.1-schnell default gets the cross-provider FLUX.1-dev fallback;
  // an explicitly configured IMAGE_MODEL is respected as written.
  if (/FLUX\.1-schnell/i.test(model)) {
    urls.push('https://router.huggingface.co/fal-ai/models/black-forest-labs/FLUX.1-dev');
  }
  if (cfg.imageBase && !cfg.imageBase.includes('router.huggingface.co')) urls.unshift(`${cfg.imageBase}/${model}`);
  return [...new Set(urls)];
}

/**
 * hf-inference still hosts Stable Diffusion 3 Medium even though it dropped
 * FLUX.1-schnell, so generation can still succeed when a key is refused the
 * FLUX models. The model that actually rendered is recorded on the asset.
 */
const FALLBACK_IMAGE_MODELS = ['stabilityai/stable-diffusion-3-medium-diffusers'];

/**
 * Hugging Face's OpenAI-compatible image endpoint lets the router pick whichever
 * provider is currently serving the model, which survives providers retiring a
 * model from their dedicated path.
 */
async function huggingFaceRouterImages({ cfg, prompt, width, height, signal }) {
  const url = 'https://router.huggingface.co/v1/images/generations';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('provider timeout')), 120000);
  const onAbort = () => controller.abort(new Error('aborted'));
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${cfg.imageKey}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        model: cfg.imageModel,
        prompt,
        n: 1,
        size: `${width}x${height}`,
        response_format: 'b64_json',
      }),
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    let payload = null;
    try { payload = JSON.parse(text); } catch { /* plain text body */ }
    if (!res.ok) {
      const info = friendlyStatus(res.status, payload?.error?.message || payload?.error || text);
      throw new ProviderError(info.message, { ...info, status: res.status, detail: text.slice(0, 800) });
    }
    const item = Array.isArray(payload?.data) ? payload.data[0] : null;
    if (item?.b64_json) {
      return { buffer: Buffer.from(item.b64_json, 'base64'), mime: 'image/png' };
    }
    if (item?.url) {
      const img = await fetch(item.url);
      if (!img.ok) {
        throw new ProviderError('The provider returned an image link that could not be downloaded.', { code: 'no_images' });
      }
      const type = (img.headers.get('content-type') || 'image/png').toLowerCase();
      return { buffer: Buffer.from(await img.arrayBuffer()), mime: type.includes('jpeg') ? 'image/jpeg' : 'image/png' };
    }
    throw new ProviderError('The image provider returned no image. Try again.', { code: 'no_images' });
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (controller.signal.aborted) {
      throw new ProviderError('The generation was stopped or timed out.', { code: 'aborted', status: 499 });
    }
    throw new ProviderError(`Could not reach the image provider: ${err?.message || err}`, { code: 'provider_unreachable', status: 502 });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/** One Hugging Face render, walking models and serving providers until one works. */
async function huggingFaceImage({ cfg, prompt, width, height, signal }) {
  const deadline = Date.now() + 170000;
  const rejected = [];
  const models = [cfg.imageModel, ...FALLBACK_IMAGE_MODELS.filter((m) => m !== cfg.imageModel)];
  for (const model of models) {
    const modelCfg = { ...cfg, imageModel: model };
    const attempts = [
      ['router auto-select', () => huggingFaceRouterImages({ cfg: modelCfg, prompt, width, height, signal })],
      ...hfImageCandidates(modelCfg, model).map((url) => [
        url.replace('https://router.huggingface.co/', ''),
        () => huggingFaceRender({ url, cfg: modelCfg, prompt, width, height, signal, deadline }),
      ]),
    ];
    for (const [label, run] of attempts) {
      try {
        const out = await run();
        return { ...out, model };
      } catch (err) {
        // 400/404/410: this provider does not serve the model. 401/403: the token is
        // not enabled for this provider. Either way, try the next endpoint.
        const status = err instanceof ProviderError ? err.status : 0;
        if ([400, 401, 403, 404, 410].includes(status)) {
          rejected.push(`${model} via ${label} (HTTP ${status}: ${String(err.message).slice(0, 90)})`);
          continue;
        }
        throw err;
      }
    }
  }
  throw new ProviderError(
    'Hugging Face did not grant this API key access to the image model. Open huggingface.co → Settings → Inference Providers, enable a provider for your account, then retry. You can also point IMAGE_MODEL at a model your key can use.',
    {
      code: 'image_model_unavailable',
      status: 503,
      detail: `Model ${cfg.imageModel} was refused by every provider: ${rejected.join(' | ')}`,
    },
  );
}

async function huggingFaceRender({ url, cfg, prompt, width, height, signal, deadline }) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const budget = Math.max(30000, Math.min(120000, deadline - Date.now()));
    const timer = setTimeout(() => controller.abort(new Error('provider timeout')), budget);
    const onAbort = () => controller.abort(new Error('aborted'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${cfg.imageKey}`,
          'content-type': 'application/json',
          accept: 'image/png',
        },
        body: JSON.stringify({
          inputs: prompt,
          // FLUX-schnell runs at 4 steps with no guidance; SD3 needs a normal sampler.
          parameters: /flux/i.test(cfg.imageModel)
            ? { width, height, num_inference_steps: 4, guidance_scale: 0 }
            : { width, height, num_inference_steps: 28, guidance_scale: 3.5 },
        }),
        signal: controller.signal,
      });
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && type.startsWith('image/')) {
        const ab = await res.arrayBuffer();
        if (!ab.byteLength) {
          throw new ProviderError('The image provider returned an empty image. Try again.', { code: 'no_images' });
        }
        return { buffer: Buffer.from(ab), mime: type.includes('jpeg') ? 'image/jpeg' : 'image/png' };
      }
      const text = await res.text().catch(() => '');
      let payload = null;
      try { payload = JSON.parse(text); } catch { /* body may be plain text */ }
      // Cold start: Hugging Face answers 503 with an estimated loading time.
      if ((res.status === 503 || res.status === 429) && attempt < 3) {
        const estimate = Number(payload?.estimated_time);
        const wait = Number.isFinite(estimate) ? Math.min(25000, Math.max(3000, estimate * 1000)) : 6000;
        if (Date.now() + wait < deadline) {
          await new Promise((resolve) => setTimeout(resolve, wait));
          continue;
        }
      }
      const info = friendlyStatus(res.status, payload?.error || text);
      throw new ProviderError(info.message, { ...info, status: res.status, detail: text.slice(0, 800) });
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (controller.signal.aborted) {
        throw new ProviderError('The generation was stopped or timed out.', { code: 'aborted', status: 499 });
      }
      throw new ProviderError(`Could not reach the image provider: ${err?.message || err}`, { code: 'provider_unreachable', status: 502 });
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
  throw new ProviderError('The image model is still starting up. Wait a few seconds, then retry.', { code: 'provider_unavailable', status: 503 });
}

/**
 * Pollinations renders on a 512px canvas, so presets are requested at that size
 * and then resampled onto the exact Roblox canvas (150x150 gamepass, 512x512
 * icon, 1920x1080 thumbnail).
 */
export function pollinationsSizeFor(width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const scale = 512 / Math.max(w, h);
  const snap = (value) => Math.min(512, Math.max(64, Math.round((value * scale) / 16) * 16));
  return { width: snap(w), height: snap(h) };
}

/** One keyless Pollinations.ai render: GET the prompt URL and return the bytes. */
async function pollinationsImage({ prompt, width, height, signal, seed }) {
  const url = new URL(`${POLLINATIONS_BASE}/${encodeURIComponent(prompt)}`);
  url.searchParams.set('width', String(width));
  url.searchParams.set('height', String(height));
  url.searchParams.set('nologo', 'true');
  url.searchParams.set('model', POLLINATIONS_MODEL);
  if (seed != null) url.searchParams.set('seed', String(seed));

  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('provider timeout')), 90000);
    const onAbort = () => controller.abort(new Error('aborted'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    try {
      const res = await fetch(url, { headers: { accept: 'image/*' }, signal: controller.signal });
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && type.startsWith('image/')) {
        const ab = await res.arrayBuffer();
        if (!ab.byteLength) {
          throw new ProviderError('The image service returned an empty image. Try again.', { code: 'no_images' });
        }
        return {
          buffer: Buffer.from(ab),
          mime: type.includes('jpeg') ? 'image/jpeg' : 'image/png',
          model: POLLINATIONS_MODEL,
        };
      }
      const text = await res.text().catch(() => '');
      lastError = new ProviderError(
        `The image service rejected the request (HTTP ${res.status}). ${String(text).slice(0, 200)}`.trim(),
        { code: res.status === 429 ? 'provider_rate_limited' : 'provider_error', status: res.status, detail: String(text).slice(0, 800) },
      );
      // Pollinations throttles bursts and warms up slowly; wait and retry those.
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 4000 * attempt));
        continue;
      }
      throw lastError;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if (controller.signal.aborted) {
        throw new ProviderError('The generation was stopped or timed out.', { code: 'aborted', status: 499 });
      }
      lastError = new ProviderError(`Could not reach the image service: ${err?.message || err}`, { code: 'provider_unreachable', status: 502 });
      if (attempt === 3) throw lastError;
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
  throw lastError || new ProviderError('The image service did not return an image. Try again.', { code: 'provider_unavailable', status: 503 });
}

/**
 * Generate images. Returns raw buffers; when an exact canvas is requested the
 * result is resampled to those pixels so Roblox accepts the asset as-is.
 */
export async function generateImages({ prompt, aspect = '1:1', count = 1, signal, size, width, height, format = 'png' }) {
  const cfg = assertImageConfigured();
  const n = Math.max(1, Math.min(4, Number(count) || 1));
  const target = width && height ? { width: Number(width), height: Number(height) } : null;

  if (cfg.imageProvider === 'pollinations') {
    const canvas = target || dimsForAspect(aspect);
    const gen = pollinationsSizeFor(canvas.width, canvas.height);
    const out = [];
    for (let index = 0; index < n; index += 1) {
      const img = await pollinationsImage({
        prompt,
        width: gen.width,
        height: gen.height,
        signal,
        seed: Math.floor(Math.random() * 1e9),
      });
      if (!target) {
        out.push(img);
        continue;
      }
      const fitted = await fitImageToSize(img.buffer, { width: target.width, height: target.height, format });
      out.push({ ...fitted, model: img.model });
    }
    return out;
  }

  if (cfg.imageProvider === 'huggingface') {
    const canvas = target || dimsForAspect(aspect);
    const gen = generationSizeFor(canvas.width, canvas.height);
    const out = [];
    for (let index = 0; index < n; index += 1) {
      const img = await huggingFaceImage({ cfg, prompt, width: gen.width, height: gen.height, signal });
      if (!target) {
        out.push(img);
        continue;
      }
      const fitted = await fitImageToSize(img.buffer, { width: target.width, height: target.height, format });
      out.push({ ...fitted, model: img.model });
    }
    return out;
  }

  const res = await providerFetch(`${cfg.imageBase}/images/generations`, {
    apiKey: cfg.imageKey,
    signal,
    timeoutMs: 180000,
    body: {
      model: cfg.imageModel,
      prompt,
      n,
      size: size || providerSizeFor(aspect),
    },
  });
  const json = await res.json();
  const items = Array.isArray(json?.data) ? json.data : [];
  const out = [];
  for (const item of items) {
    if (item?.b64_json) {
      out.push({ buffer: Buffer.from(item.b64_json, 'base64'), mime: 'image/png' });
    } else if (item?.url) {
      const img = await fetch(item.url);
      if (!img.ok) continue;
      const ab = await img.arrayBuffer();
      out.push({ buffer: Buffer.from(ab), mime: img.headers.get('content-type') || 'image/png' });
    }
  }
  if (!out.length) {
    throw new ProviderError('The image provider returned no images. Try a shorter prompt or retry.', { code: 'no_images' });
  }
  if (!target) return out;
  const fitted = [];
  for (const img of out) {
    fitted.push(await fitImageToSize(img.buffer, { width: target.width, height: target.height, format }));
  }
  return fitted;
}

/** Video frame extraction via ffmpeg (installed in the runtime image). */
export async function extractVideoFrames(filePath, outDir, count = 6) {
  const { spawn } = await import('node:child_process');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const results = [];
  const frames = Math.max(1, Math.min(10, count));
  for (let i = 0; i < frames; i += 1) {
    const target = path.join(outDir, `frame_${Date.now()}_${i}.jpg`);
    const seek = i * 1.2;
    const ok = await new Promise((resolve) => {
      const proc = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(seek), '-i', filePath, '-frames:v', '1', '-vf', 'scale=768:-1', '-y', target]);
      proc.on('error', () => resolve(false));
      proc.on('close', (code) => resolve(code === 0 && fs.existsSync(target)));
      setTimeout(() => proc.kill('SIGKILL'), 20000);
    });
    if (ok) {
      results.push({ path: target, buffer: fs.readFileSync(target), mime: 'image/jpeg' });
    }
    if (!ok) break;
  }
  return results;
}
