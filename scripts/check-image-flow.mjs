/**
 * End-to-end image flow check (keyless Pollinations.ai).
 *
 * Exercises the real user path against a locally started server:
 *   register -> POST /api/generate/image -> poll the job -> GET /api/files/:fileId
 * and asserts the delivered file is a real PNG at the exact Roblox canvas.
 *
 * Run with: npm run check:image
 */
const BASE = process.env.CHECK_BASE || 'http://127.0.0.1:3000';

let cookie = '';

const call = async (path, opts = {}) => {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
      ...(opts.headers || {}),
    },
  });
  const set = res.headers.getSetCookie?.() || [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
};

const fail = (message) => {
  console.log(`FAIL  ${message}`);
  process.exit(1);
};

const register = await call('/api/auth/register', {
  method: 'POST',
  body: JSON.stringify({ email: `img.flow.${Date.now()}@example.com`, password: 'forge-test-1234', name: 'Image Flow' }),
});
if (register.status !== 201) fail(`register returned ${register.status}: ${register.text.slice(0, 300)}`);

const providers = await call('/api/providers');
const image = providers.json?.providers?.image || providers.json?.image;
if (image?.provider !== 'pollinations') fail(`expected keyless pollinations provider, got ${JSON.stringify(image)}`);
if (image?.configured !== true) fail('image provider should be usable without IMAGE_API_KEY');

const submit = await call('/api/generate/image', {
  method: 'POST',
  body: JSON.stringify({
    prompt: 'Roblox gamepass icon of a golden dragon pet, bold readable silhouette, deep blue background, glossy rim light',
    preset: 'gamepass',
    count: 1,
  }),
});
if (submit.status !== 202) fail(`generate returned ${submit.status}: ${submit.text.slice(0, 300)}`);
const jobId = submit.json.job.id;

const started = Date.now();
let job = null;
while (Date.now() - started < 200000) {
  await new Promise((r) => setTimeout(r, 3000));
  const poll = await call(`/api/generate/image/jobs/${jobId}`);
  job = poll.json?.job;
  if (job?.status === 'done' || job?.status === 'error') break;
}
if (!job) fail('job never returned a terminal status');
if (job.status !== 'done') fail(`job failed: ${job.code} ${job.error}`);

const asset = job.assets?.[0];
if (!asset) fail('job finished without an asset');
if (asset.meta?.width !== 150 || asset.meta?.height !== 150) {
  fail(`asset meta is ${asset.meta?.width}x${asset.meta?.height}, expected 150x150`);
}
if (asset.meta?.provider !== 'pollinations') fail(`asset recorded provider ${asset.meta?.provider}`);

const file = await fetch(`${BASE}/api/files/${asset.fileId}`, { headers: cookie ? { cookie } : {} });
if (!file.ok) {
  const body = await file.text().catch(() => '');
  fail(`file fetch returned ${file.status}: ${body.slice(0, 300)}`);
}
const buffer = Buffer.from(await file.arrayBuffer());
const isPng = buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
if (!isPng) fail('delivered file is not a PNG');
const width = buffer.readUInt32BE(16);
const height = buffer.readUInt32BE(20);
if (width !== 150 || height !== 150) fail(`delivered PNG is ${width}x${height}, expected 150x150`);
if (buffer.length < 2000) fail(`delivered PNG is suspiciously small (${buffer.length} bytes)`);

console.log(`PASS  keyless Pollinations gamepass icon: ${width}x${height}, ${buffer.length} bytes, asset ${asset.id}`);
