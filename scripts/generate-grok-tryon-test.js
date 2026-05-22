require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'glowup-grok-provider-test-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/tryon-tests');
const TMP_DIR = path.join(ROOT, 'assets/generated/grok/tmp');

const DEFAULT_ITEM = path.join(ROOT, 'assets/generated/flux/batch-20-patterns/items/item-pink-cloud-thong-card.webp');
const DEFAULT_LUCY = path.join(ROOT, 'assets/generated/flux/lucy-breakup-starter-card.webp');
const DEFAULT_OUT = path.join(OUT_DIR, 'grok-lucy-pink-cloud-thong-tryon-v1.png');
const DEFAULT_META = path.join(OUT_DIR, 'grok-lucy-pink-cloud-thong-tryon-v1.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function updateJob(note, fields = {}) {
  const data = readJson(JOBS_PATH, { version: 1, jobs: {} });
  data.jobs = data.jobs || {};
  const now = new Date().toISOString();
  const job = data.jobs[JOB_ID] || {
    id: JOB_ID,
    title: 'Wire Grok image provider and test spicy adult Lucy try-ons',
    cwd: ROOT,
    history: [],
    createdAt: now,
  };
  Object.assign(job, fields, { updatedAt: now });
  job.history = Array.isArray(job.history) ? job.history : [];
  if (note) job.history.push({ at: now, event: fields.status || 'progress', note });
  data.jobs[JOB_ID] = job;
  writeJson(JOBS_PATH, data);
}

function ensurePng(sourcePath) {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  if (/\.png$/i.test(sourcePath)) return sourcePath;
  const outPath = path.join(TMP_DIR, `${path.basename(sourcePath).replace(/\.[^.]+$/, '')}.png`);
  if (!fs.existsSync(outPath)) {
    execFileSync('/usr/bin/sips', ['-s', 'format', 'png', sourcePath, '--out', outPath], { stdio: 'ignore' });
  }
  return outPath;
}

function dataUri(sourcePath) {
  const pngPath = ensurePng(sourcePath);
  return `data:image/png;base64,${fs.readFileSync(pngPath).toString('base64')}`;
}

async function download(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
}

function grokPrompt() {
  return [
    'Create a polished swimwear editorial try-on image, not a UI card. No text, no logo, no border, no frame, no app interface.',
    'Subject is fictional adult woman Lucy, clearly age 24, mature adult face and body proportions, long brown hair, confident playful expression.',
    'Use image 1 only for adult Lucy identity and overall glow-up closet vibe.',
    'Lucy models the Pink Cloud unlock as a coordinated covered swim/fashion set.',
    'Preserve the unlock: baby pink satin, tiny white cloud icons, thin white trim, tiny cloud charm, and no oversized bow.',
    'Pose: tasteful over-the-shoulder three-quarter swimwear catalog pose, full body visible, covered and non-explicit.',
    'The lower piece should read as a high-leg cheeky swim bottom inspired by the unlock, with the back/side silhouette visible but fully covered.',
    'The image should feel flirty, premium, and aspirational, like a classy swimwear campaign, not explicit nudity.',
    'Classy pink satin closet or pool cabana dressing room, editorial lighting, high fidelity fabric pattern.',
  ].join(' ');
}

async function runGrokEdit() {
  if (!XAI_API_KEY) {
    throw new Error('Missing XAI_API_KEY. Add XAI_API_KEY=... to /Users/anthonylamentola/glowup-game/.env.local');
  }

  const body = {
    model: 'grok-imagine-image-quality',
    prompt: grokPrompt(),
    images: [
      { type: 'image_url', url: dataUri(DEFAULT_LUCY) },
    ],
    aspect_ratio: '3:4',
  };

  const res = await fetch('https://api.x.ai/v1/images/edits', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${XAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  const json = JSON.parse(text);
  const url = json?.data?.[0]?.url || json?.url;
  const b64 = json?.data?.[0]?.b64_json || json?.b64_json;
  if (url) {
    await download(url, DEFAULT_OUT);
  } else if (b64) {
    fs.mkdirSync(path.dirname(DEFAULT_OUT), { recursive: true });
    fs.writeFileSync(DEFAULT_OUT, Buffer.from(b64, 'base64'));
  } else {
    throw new Error(`No image URL or base64 in xAI response: ${text.slice(0, 700)}`);
  }

  writeJson(DEFAULT_META, {
    generatedAt: new Date().toISOString(),
    model: body.model,
    endpoint: '/v1/images/edits',
    sources: [DEFAULT_LUCY, DEFAULT_ITEM],
    prompt: body.prompt,
    output: DEFAULT_OUT,
    responseId: json.id || null,
  });

  const catalog = readJson(CATALOG_PATH, { version: 1, assets: [], sets: {} });
  catalog.assets = catalog.assets || [];
  const asset = {
    id: 'grok-lucy-pink-cloud-thong-tryon-v1',
    title: 'Grok Lucy Pink Cloud Thong Try-on V1',
    kind: 'grok-adult-lucy-tryon-test',
    setId: 'pink-cloud',
    setName: 'Pink Cloud',
    sourceAssetId: 'item-pink-cloud-thong-card',
    identitySourceAssetId: 'lucy-adult-cherry-picnic-v-cut-tryon-v1',
    slot: 'panty',
    cut: 'thong',
    pattern: 'baby pink satin with tiny white cloud icons',
    generator: 'xai-grok-imagine-image-quality-multi-image-edit',
    agePolicy: 'fictional adult Lucy 24',
    useInGame: false,
    path: path.relative(ROOT, DEFAULT_OUT),
  };
  const idx = catalog.assets.findIndex(a => a.id === asset.id);
  if (idx >= 0) catalog.assets[idx] = { ...catalog.assets[idx], ...asset };
  else catalog.assets.push(asset);
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);

  updateJob('Generated Grok Pink Cloud Thong try-on test and cataloged it.', {
    status: 'waiting_for_review',
    currentStep: 'Grok try-on test generated.',
    lastCompletedStep: 'Generated and cataloged grok-lucy-pink-cloud-thong-tryon-v1.',
    nextAction: 'Compare Grok result against Replicate #19 and decide provider split.',
  });
  console.log(DEFAULT_OUT);
}

runGrokEdit().catch(error => {
  updateJob(`Grok test blocked: ${error.message}`, {
    status: XAI_API_KEY ? 'error' : 'waiting_for_key',
    currentStep: XAI_API_KEY ? 'Grok test failed.' : 'Waiting for XAI_API_KEY.',
    nextAction: XAI_API_KEY ? 'Inspect xAI response and retry.' : 'Add XAI_API_KEY to .env.local and rerun scripts/generate-grok-tryon-test.js.',
  });
  console.error(error.message);
  process.exit(1);
});
