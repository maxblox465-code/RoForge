/**
 * Generator regression checks.
 * Run with: npm run test:generators
 */
import assert from 'node:assert/strict';
import {
  modelToOBJ,
  modelToGLB,
  modelToLuau,
  uiToLuau,
  animationToRbxmx,
  animationToLuau,
  normalizeModelSpec,
  normalizeAnimationSpec,
} from '../server/lib/generators.mjs';
import { ALL_TEMPLATES, TEMPLATE_CATEGORIES, findTemplate, findImagePreset, IMAGE_PRESET_LIST, IMAGE_PRESETS } from '../server/lib/templates.mjs';
import { generationSizeFor, pollinationsSizeFor, fitImageToSize, providerConfig } from '../server/lib/providers.mjs';

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
  }
}

const pistol = findTemplate('tpl_weapon_pistol');
const inventory = findTemplate('tpl_ui_inventory') || ALL_TEMPLATES.find((t) => t.category === 'ui');
const idle = findTemplate('tpl_anim_idle');

check('model spec is normalized and clamped', () => {
  const spec = normalizeModelSpec({ name: 'Test', parts: [{ name: 'a', size: [0, 9999, 3], shape: 'bogus' }] });
  assert.equal(spec.parts.length, 1);
  assert.equal(spec.parts[0].shape, 'box');
  assert.equal(spec.parts[0].size[1], 512);
  assert.ok(spec.parts[0].size[0] >= 0.02);
});

check('OBJ export contains vertices and faces for every part', () => {
  const { text: obj, triangles } = modelToOBJ(pistol.payload);
  assert.ok(triangles > 30, `expected triangles, got ${triangles}`);
  assert.match(obj, /^# RoForge OBJ export/);
  const verts = obj.split('\n').filter((l) => l.startsWith('v ')).length;
  const faces = obj.split('\n').filter((l) => l.startsWith('f ')).length;
  assert.ok(verts > 100, `expected vertices, got ${verts}`);
  assert.ok(faces > 30, `expected faces, got ${faces}`);
  for (const part of pistol.payload.parts) {
    assert.ok(obj.includes(`\no ${part.name.replace(/\s+/g, '_')}\n`), `missing object group for ${part.name}`);
  }
});

check('GLB export is a valid binary glTF container', () => {
  const { buffer } = modelToGLB(pistol.payload);
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  const version = buf.readUInt32LE(4);
  assert.equal(version, 2);
  const declared = buf.readUInt32LE(8);
  assert.equal(declared, buf.length, 'GLB header length must match buffer');
  assert.ok(buf.includes(Buffer.from('POSITION')));
});

check('Luau model script builds parts with materials and colors', () => {
  const code = modelToLuau(pistol.payload);
  assert.match(code, /Instance\.new\("Part"\)/);
  assert.match(code, /ModernPistol/);
  assert.match(code, /Enum\.Material/);
  assert.match(code, /Color3\.fromHex/);
});

check('UI tree exports a Luau ScreenGui script with each element', () => {
  const code = uiToLuau(inventory.payload);
  assert.match(code, /Instance\.new\("ScreenGui"\)/);
  assert.match(code, /Instance\.new\(className\)|Instance\.new\("Frame"\)|Instance\.new\("TextButton"\)/);
  assert.match(code, /StarterPlayer/);
  const count = (code.match(/= make\(/g) || []).length;
  assert.ok(count >= 4, `expected several created elements, got ${count}`);
  for (const node of inventory.payload.children) {
    assert.ok(code.includes(node.name), `missing element ${node.name}`);
  }
});

check('UI export escapes user text safely', () => {
  const code = uiToLuau({
    name: 'EscapeGui',
    children: [{ name: 'Label', type: 'TextLabel', props: { Text: 'Quote " and \\ backslash', BackgroundTransparency: 0.2 } }],
  });
  assert.ok(code.includes('\\"'), 'double quotes must be escaped in generated Luau');
});

check('animation spec normalizes joints and keyframe order', () => {
  const spec = normalizeAnimationSpec(idle.payload);
  assert.equal(spec.rig, 'R15');
  assert.ok(spec.keyframes.length >= 2);
  const times = spec.keyframes.map((k) => k.time);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

check('KeyframeSequence .rbxmx export is well formed', () => {
  const xml = animationToRbxmx(idle.payload);
  assert.match(xml, /<roblox /);
  assert.match(xml, /KeyframeSequence/);
  assert.match(xml, /<Item class="Pose"|<Item class="Keyframe"/);
  assert.match(xml, /<\/roblox>/);
});

check('animation Luau script mentions the real publish requirement', () => {
  const code = animationToLuau(idle.payload);
  assert.match(code, /Animation/);
  assert.match(code, /rbxassetid|AnimationId/);
});

check('template library is populated across categories', () => {
  assert.ok(ALL_TEMPLATES.length >= 25, `only ${ALL_TEMPLATES.length} templates`);
  for (const category of TEMPLATE_CATEGORIES) {
    if (category.id === 'all') continue;
    const items = ALL_TEMPLATES.filter((t) => t.category === category.id || t.category === category.key);
    assert.ok(items.length > 0, `no templates for category ${JSON.stringify(category)}`);
  }
});

check('Roblox image presets carry the official dimensions', () => {
  assert.equal(IMAGE_PRESETS.thumbnail.width, 1920);
  assert.equal(IMAGE_PRESETS.thumbnail.height, 1080);
  assert.equal(IMAGE_PRESETS.icon.width, 512);
  assert.equal(IMAGE_PRESETS.gamepass.width, 150);
});

check('every image preset id resolves for the generation route', () => {
  for (const preset of IMAGE_PRESET_LIST) {
    const resolved = findImagePreset(preset.id);
    assert.equal(resolved.id, preset.id, `preset ${preset.id} did not resolve`);
    assert.ok(resolved.width > 0 && resolved.height > 0, `preset ${preset.id} has no canvas`);
  }
  assert.equal(findImagePreset('gamepass').width, 150);
  assert.equal(findImagePreset('nope').id, 'thumbnail', 'unknown presets should fall back to the thumbnail');
  assert.equal(findImagePreset(undefined).id, 'thumbnail');
});

check('image provider defaults to keyless Pollinations.ai', () => {
  const saved = {
    IMAGE_PROVIDER: process.env.IMAGE_PROVIDER,
    IMAGE_BASE_URL: process.env.IMAGE_BASE_URL,
    IMAGE_MODEL: process.env.IMAGE_MODEL,
    IMAGE_API_KEY: process.env.IMAGE_API_KEY,
    HUGGINGFACE_API_KEY: process.env.HUGGINGFACE_API_KEY,
    HF_TOKEN: process.env.HF_TOKEN,
  };
  delete process.env.IMAGE_PROVIDER;
  delete process.env.IMAGE_BASE_URL;
  delete process.env.IMAGE_MODEL;
  delete process.env.IMAGE_API_KEY;
  delete process.env.HUGGINGFACE_API_KEY;
  delete process.env.HF_TOKEN;
  try {
    // No image credential at all: Roblox art must still be generatable.
    const cfg = providerConfig();
    assert.equal(cfg.imageProvider, 'pollinations');
    assert.equal(cfg.imageModel, 'flux');
    assert.ok(cfg.imageBase.includes('pollinations'), `unexpected endpoint ${cfg.imageBase}`);
    assert.equal(cfg.imageConfigured, true, 'Pollinations must not require IMAGE_API_KEY');
    assert.equal(cfg.imageKeyless, true);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

check('explicit IMAGE_PROVIDER=huggingface still opts into the keyed FLUX path', () => {
  const savedProvider = process.env.IMAGE_PROVIDER;
  const savedKey = process.env.IMAGE_API_KEY;
  process.env.IMAGE_PROVIDER = 'huggingface';
  process.env.IMAGE_API_KEY = 'hf_test_token';
  try {
    const cfg = providerConfig();
    assert.equal(cfg.imageProvider, 'huggingface');
    assert.equal(cfg.imageModel, 'black-forest-labs/FLUX.1-schnell');
    assert.ok(cfg.imageBase.includes('huggingface.co'), `unexpected endpoint ${cfg.imageBase}`);
  } finally {
    if (savedProvider === undefined) delete process.env.IMAGE_PROVIDER;
    else process.env.IMAGE_PROVIDER = savedProvider;
    if (savedKey === undefined) delete process.env.IMAGE_API_KEY;
    else process.env.IMAGE_API_KEY = savedKey;
  }
});

// A gamepass icon is requested at the documented 512px Pollinations canvas and
// then resampled to exactly 150x150.
check('Pollinations requests a 512px canvas that keeps the preset aspect', () => {
  assert.deepEqual(pollinationsSizeFor(150, 150), { width: 512, height: 512 });
  const thumb = pollinationsSizeFor(1920, 1080);
  assert.equal(thumb.width, 512);
  assert.equal(thumb.height, 288);
  for (const [w, h] of [[150, 150], [512, 512], [1920, 1080], [1080, 1920]]) {
    const gen = pollinationsSizeFor(w, h);
    assert.equal(gen.width % 16, 0, `${w}x${h} width ${gen.width} is not a multiple of 16`);
    assert.equal(gen.height % 16, 0, `${w}x${h} height ${gen.height} is not a multiple of 16`);
    assert.ok(gen.width <= 512 && gen.height <= 512, `${w}x${h} exceeded the 512px canvas`);
    assert.ok(Math.abs(gen.width / gen.height - w / h) < 0.08, `${w}x${h} aspect ratio drifted`);
  }
});

check('FLUX generation sizes stay on a 1024px canvas in multiples of 16', () => {
  for (const [w, h] of [[150, 150], [512, 512], [1920, 1080], [1024, 1024], [768, 432]]) {
    const gen = generationSizeFor(w, h);
    assert.equal(gen.width % 16, 0, `${w}x${h} width ${gen.width} is not a multiple of 16`);
    assert.equal(gen.height % 16, 0, `${w}x${h} height ${gen.height} is not a multiple of 16`);
    assert.ok(gen.width <= 1024 && gen.height <= 1024, `${w}x${h} exceeded the 1024px limit`);
    assert.ok(gen.width >= 64 && gen.height >= 64, `${w}x${h} produced a canvas that is too small`);
    assert.ok(Math.abs(gen.width / gen.height - w / h) < 0.08, `${w}x${h} aspect ratio drifted`);
  }
});

// The resize step is what puts a gamepass icon on exactly 150x150 and a
// thumbnail on exactly 1920x1080 instead of a model-native 1024px canvas.
try {
  const { default: sharp } = await import('sharp');
  const source = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#1d4ed8' } })
    .png()
    .toBuffer();
  const gamepass = await fitImageToSize(source, { width: 150, height: 150, format: 'png' });
  const gamepassMeta = await sharp(gamepass.buffer).metadata();
  assert.equal(gamepassMeta.width, 150);
  assert.equal(gamepassMeta.height, 150);
  assert.equal(gamepass.mime, 'image/png');
  const thumb = await fitImageToSize(source, { width: 1920, height: 1080, format: 'jpg' });
  const thumbMeta = await sharp(thumb.buffer).metadata();
  assert.equal(thumbMeta.width, 1920);
  assert.equal(thumbMeta.height, 1080);
  assert.equal(thumbMeta.format, 'jpeg');
  results.push({ name: 'generated art is resampled to exact Roblox preset sizes', ok: true });
} catch (err) {
  results.push({ name: 'generated art is resampled to exact Roblox preset sizes', ok: false, error: err.message });
}

const failed = results.filter((r) => !r.ok);
for (const result of results) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.ok ? '' : ` — ${result.error}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} generator checks passed`);
if (failed.length) process.exit(1);
