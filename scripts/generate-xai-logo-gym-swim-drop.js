require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-generate-proper-card-art-2026-05-09';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/logo-gym-swim-drop');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const TARGET_COLLECTIONS = new Set(['Doll Studio Swim', 'Logo Tee Drop', 'Gym Gear Drop']);

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

function updateJob(note, patch = {}) {
  const jobs = readJson(JOBS_PATH, { jobs: {} });
  const job = jobs.jobs?.[JOB_ID] || {};
  const now = new Date().toISOString();
  jobs.jobs = jobs.jobs || {};
  jobs.jobs[JOB_ID] = {
    ...job,
    ...patch,
    id: JOB_ID,
    cwd: ROOT,
    updatedAt: now,
    history: [...(job.history || []), { at: now, status: patch.status || job.status || 'in_progress', note }],
  };
  writeJson(JOBS_PATH, jobs);
}

function quotedValues(block) {
  return Array.from(block.matchAll(/'([^']*)'/g)).map(match => match[1]);
}

function parseSpecs() {
  const text = fs.readFileSync(DATA_PATH, 'utf8');
  const specs = [];
  for (const line of text.split('\n')) {
    const match = line.match(/quickClosetItem\('([^']+)', '([^']+)', '([^']+)', '([^']+)', \[([^\]]*)\], \[([^\]]*)\], '([^']+)'/);
    if (!match) continue;
    const [, id, title, slot, collection, tagBlock, promptBlock, boostLabel] = match;
    if (!TARGET_COLLECTIONS.has(collection)) continue;
    specs.push({
      id,
      title,
      slot,
      collection,
      tags: quotedValues(tagBlock),
      addPrompt: quotedValues(promptBlock).join(' '),
      boostLabel,
    });
  }
  return specs;
}

function groupFor(spec) {
  if (spec.slot === 'swim') return 'swim';
  if (spec.collection === 'Gym Gear Drop') return 'gym';
  return 'logo-tees';
}

function promptFor(spec, safe = false) {
  const isSwim = spec.slot === 'swim';
  const isGym = spec.collection === 'Gym Gear Drop';
  const noun = isSwim
    ? 'adult swimwear product'
    : isGym
      ? 'women fitness / gym apparel product'
      : 'women fashion logo tee / crop tee product';
  const safeLine = safe
    ? `Tasteful conservative ${noun} product view.`
    : `Clean full ${noun} flat-lay or hanger product view.`;
  const logoLine = spec.collection === 'Logo Tee Drop'
    ? 'Logo treatment should look fashion-forward: boutique monogram, abstract wordmark, graphic emblem, rhinestone mark, or varsity-style branding. Avoid ugly random text.'
    : '';
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only ${noun}. No person, no model, no mannequin, no body, no skin, no torso, no legs, no face.`,
    `${spec.title} ${spec.slot}-slot collectible.`,
    safeLine,
    `Exact design cue: ${spec.addPrompt}.`,
    `Tags to honor: ${spec.tags.join(', ')}.`,
    logoLine,
    'Use the Cotton Club boutique visual world: pink and white dressing-room styling, soft polka dots, lace edging, silky drawer background, cute premium mobile game collectible energy.',
    'Realistic fabric texture, centered full garment, generous padding, clear silhouette, crisp item detail, boutique product lighting.',
    'Vertical 3:4 collectible item asset, no app UI frame, no watermark.',
  ].filter(Boolean).join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY in .env.local');
  const body = { model: MODEL, prompt, aspect_ratio: '3:4' };
  let res;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      res = await fetch('https://api.x.ai/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${XAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      break;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
    }
  }
  if (!res) throw lastError || new Error('xAI fetch failed');
  const text = await res.text();
  if (!res.ok) throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  const json = JSON.parse(text);
  const url = json?.data?.[0]?.url || json?.url;
  const b64 = json?.data?.[0]?.b64_json || json?.b64_json;
  if (!url && !b64) throw new Error(`No image URL or base64 in xAI response: ${text.slice(0, 700)}`);
  return { body, json, url, b64 };
}

async function downloadOrWrite(result, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (result.url) {
    const res = await fetch(result.url);
    if (!res.ok) throw new Error(`Image download ${res.status}`);
    fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
  } else {
    fs.writeFileSync(outPath, Buffer.from(result.b64, 'base64'));
  }
}

function catalogAssets(assets) {
  const catalog = readJson(CATALOG_PATH, { version: 1, assets: [], sets: {} });
  catalog.assets = catalog.assets || [];
  catalog.sets = catalog.sets || {};
  for (const asset of assets) {
    const idx = catalog.assets.findIndex(a => a.id === asset.id);
    if (idx >= 0) catalog.assets[idx] = { ...catalog.assets[idx], ...asset };
    else catalog.assets.push(asset);
    catalog.sets[asset.setId] = catalog.sets[asset.setId] || {
      id: asset.setId,
      name: asset.setName,
      items: [],
    };
    if (!catalog.sets[asset.setId].items.includes(asset.id)) catalog.sets[asset.setId].items.push(asset.id);
  }
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);
}

async function generateOne(spec, index, total) {
  const group = groupFor(spec);
  const outPath = path.join(OUT_DIR, group, `${spec.id}.png`);
  const metaPath = path.join(META_DIR, `${spec.id}.json`);
  const asset = {
    id: spec.id,
    title: `${spec.title} Item Card`,
    kind: `xai-logo-gym-swim-${group}-item-card`,
    setId: spec.collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    setName: spec.collection,
    slot: spec.slot,
    tags: spec.tags,
    signatureDetails: [spec.addPrompt],
    generator: `xai-${MODEL}`,
    useInGame: true,
    path: path.relative(ROOT, outPath),
  };
  if (fs.existsSync(outPath)) return asset;

  let prompt = promptFor(spec);
  let safeRetry = false;
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|content|blocked|moderation|invalid argument/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = promptFor(spec, true);
    result = await callXai(prompt);
  }
  await downloadOrWrite(result, outPath);
  writeJson(metaPath, {
    generatedAt: new Date().toISOString(),
    index: index + 1,
    total,
    model: MODEL,
    endpoint: '/v1/images/generations',
    spec,
    safeRetry,
    request: { ...result.body, prompt },
    responseId: result.json.id || null,
    output: outPath,
  });
  return asset;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const startedAt = Date.now();
  const specs = parseSpecs();
  if (!specs.length) throw new Error('No target specs found in gameContent.ts');
  const assets = [];
  updateJob(`Starting proper xAI card art batch for ${specs.length} logo/gym/swim items.`, {
    status: 'in_progress',
    currentStep: `Generating ${specs.length} proper item cards.`,
    nextAction: 'Generate cards in sequence and catalog each output.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/${specs.length}: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/${specs.length}.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i, specs.length);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      lastCompletedStep: `Generated and cataloged ${spec.title}.`,
    });
    console.log(`[${i + 1}/${specs.length}] ${spec.id}`);
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xai',
    model: MODEL,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    count: assets.length,
    assets,
  };
  const manifestPath = path.join(META_DIR, 'xai-logo-gym-swim-drop-manifest.json');
  writeJson(manifestPath, manifest);
  updateJob(`Generated all ${assets.length} xAI logo/gym/swim item cards and cataloged them.`, {
    status: 'generated_assets',
    currentStep: `Generated all ${assets.length} proper item-card pictures.`,
    lastCompletedStep: 'All logo/gym/swim cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx ITEM_ART.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: manifestPath, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`Proper card art batch failed: ${error.message}`, {
    status: 'failed',
    currentStep: 'Logo/gym/swim card generation failed.',
    nextAction: 'Inspect script output and retry after fixing prompt or API issue.',
  });
  console.error(error);
  process.exit(1);
});
