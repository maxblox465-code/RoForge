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
import { ALL_TEMPLATES, TEMPLATE_CATEGORIES, findTemplate, IMAGE_PRESETS } from '../server/lib/templates.mjs';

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

const failed = results.filter((r) => !r.ok);
for (const result of results) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.ok ? '' : ` — ${result.error}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} generator checks passed`);
if (failed.length) process.exit(1);
