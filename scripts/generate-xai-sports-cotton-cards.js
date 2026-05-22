require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = '/Users/anthonylamentola/glowup-game';
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-xai-real-card-art-2026-05-11';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_ROOT = path.join(ROOT, 'assets/generated/grok/item-cards/sports-cotton-drop-2026-05-11');
const META_DIR = path.join(OUT_ROOT, 'meta');
const DATA_MARKER = 'codex-sports-cotton-drop-2026-05-11';
const ART_MARKER = 'codex-sports-cotton-drop-2026-05-11-art';
const MODEL = 'grok-imagine-image-quality';
const XAI_API_KEY = process.env.XAI_API_KEY || process.env.EXPO_PUBLIC_XAI_API_KEY;

const LIMIT_ARG = process.argv.find(arg => arg.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? Number(LIMIT_ARG.split('=')[1]) : Infinity;
const FORCE = process.argv.includes('--force');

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

function updateJob(note, fields = {}) {
  const data = readJson(JOBS_PATH, { version: 1, jobs: {} });
  data.jobs = data.jobs || {};
  const now = new Date().toISOString();
  const job = data.jobs[JOB_ID] || {
    id: JOB_ID,
    cwd: ROOT,
    task: 'Replace local placeholder sports/cotton item cards with actual generated boutique item-card art and refresh Expo remote.',
    notes: [],
  };
  Object.assign(job, fields, { updated_at: now });
  job.notes = Array.isArray(job.notes) ? job.notes : [];
  if (note) job.notes.push(note);
  data.jobs[JOB_ID] = job;
  writeJson(JOBS_PATH, data);
}

function parseSpecs() {
  const text = fs.readFileSync(DATA_PATH, 'utf8');
  const start = text.indexOf(`// <${DATA_MARKER}>`);
  const end = text.indexOf(`// </${DATA_MARKER}>`);
  if (start < 0 || end < 0) throw new Error(`Missing ${DATA_MARKER} block in gameContent.ts`);
  const block = text.slice(start, end);
  const specs = [];
  const re = /quickClosetItem\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*(\[[^\n]*?\]),\s*(\[[^\n]*?\]),\s*"([^"]+)",\s*(\{[^\n]*?\})\),/g;
  let match;
  while ((match = re.exec(block))) {
    const [, id, title, slot, collection, tagsRaw, promptRaw, boostLabel, boostsRaw] = match;
    specs.push({
      id,
      title,
      slot,
      collection,
      tags: JSON.parse(tagsRaw),
      addPrompt: JSON.parse(promptRaw),
      boostLabel,
      boosts: JSON.parse(boostsRaw),
    });
  }
  return specs.slice(0, Number.isFinite(LIMIT) ? LIMIT : specs.length);
}

function groupFor(spec) {
  return spec.slot === 'bra' ? 'bras' : 'panties';
}

function worldFor(spec) {
  if (spec.collection === 'Heather Cotton Sport Drop') {
    return 'Cotton Club athletic drawer, pink-and-white boutique table, folded ribbed jersey fabric, clean locker-room polish, soft lace border accents, natural daylight';
  }
  if (spec.collection === 'Strapless Soft Basics') {
    return 'Cotton Club strapless basics drawer, soft silk background, pink polka-dot tissue paper, pearl pins, smooth boutique product lighting';
  }
  return 'Cotton Club cotton thong wall, heather t-shirt jersey fabric swatches, pink-and-white boutique drawer, folded cotton, subtle lace trim, silky background';
}

function promptFor(spec, safe = false) {
  const exact = spec.addPrompt.join(' ');
  const noun = spec.slot === 'bra' ? 'adult bra product card' : 'adult thong underwear product card';
  const subjectRule = spec.slot === 'bra'
    ? 'Show the full bra as a real garment mockup: front-facing flat lay or clean hanger display, both cups, band, straps if present, exact neckline and exact material visible.'
    : 'Show the full thong as a real garment mockup: front-facing flat lay, waistband and narrow back/side cut implied by clean product shaping, exact color and t-shirt cotton texture visible.';
  return [
    'Generate one premium Cotton Club mobile-game unlock item card image.',
    `Subject: item-only ${noun} named "${spec.title}".`,
    `Exact garment description: ${exact}.`,
    `Preserve these visual tags: ${spec.tags.join(', ')}.`,
    subjectRule,
    'No person. No model. No mannequin. No body. No torso. No skin. No legs. No face. No cleavage. No butt. No crotch. Product only.',
    safe ? 'Conservative e-commerce product flat lay, fully product-only, no sensual framing.' : 'Tasteful stylish boutique product photography, classy and clean.',
    `Background/world: ${worldFor(spec)}.`,
    'The garment must be a realistic cloth mockup with fabric weave, heather/jersey texture where specified, accurate cut, accurate color, crisp edges, and a beautiful styled background.',
    'Use the same feel as the generated Cotton Club catalog cards: soft silk, lace, pearl/ribbon details, premium collectible closet-card composition.',
    'Vertical 3:4. No text. No logo. No watermark. No UI frame. No numbers. No labels.',
  ].join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY or EXPO_PUBLIC_XAI_API_KEY in .env.local');
  const body = {
    model: MODEL,
    prompt,
    aspect_ratio: '3:4',
    n: 1,
    response_format: 'b64_json',
  };
  let lastText = '';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const res = await fetch('https://api.x.ai/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${XAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    lastText = text;
    if (res.ok) {
      const json = JSON.parse(text);
      const item = Array.isArray(json?.data) ? json.data[0] : null;
      const b64 = item?.b64_json || json?.b64_json;
      const url = item?.url || json?.url;
      if (!b64 && !url) throw new Error(`No image in xAI response: ${text.slice(0, 700)}`);
      return { body, json, b64, url };
    }
    if (res.status === 429 || res.status >= 500) {
      await new Promise(resolve => setTimeout(resolve, 2500 * attempt));
      continue;
    }
    throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  }
  throw new Error(`xAI failed after retries: ${lastText.slice(0, 1000)}`);
}

async function writeImage(result, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (result.b64) {
    fs.writeFileSync(outPath, Buffer.from(result.b64, 'base64'));
  } else {
    const res = await fetch(result.url);
    if (!res.ok) throw new Error(`Image download ${res.status}`);
    fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
  }
  const tmpPath = `${outPath}.tmp.png`;
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', outPath, '--out', tmpPath], { stdio: 'ignore' });
  fs.renameSync(tmpPath, outPath);
}

async function generateOne(spec, index, total) {
  const group = groupFor(spec);
  const outPath = path.join(OUT_ROOT, group, `${spec.id}.png`);
  const metaPath = path.join(META_DIR, `${spec.id}.json`);
  const relPath = path.relative(ROOT, outPath);
  const asset = {
    id: spec.id,
    title: `${spec.title} Generated Item Card`,
    kind: `xai-sports-cotton-drop-${group}`,
    setId: spec.collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    setName: spec.collection,
    slot: spec.slot,
    tags: spec.tags,
    signatureDetails: spec.addPrompt,
    generator: `xai-${MODEL}`,
    useInGame: true,
    path: relPath,
  };
  if (!FORCE && fs.existsSync(outPath)) return { asset, skipped: true };

  let prompt = promptFor(spec);
  let safeRetry = false;
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|moderation|content|blocked|invalid request/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = promptFor(spec, true);
    result = await callXai(prompt);
  }
  await writeImage(result, outPath);
  writeJson(metaPath, {
    generatedAt: new Date().toISOString(),
    index: index + 1,
    total,
    model: MODEL,
    spec,
    safeRetry,
    request: { ...result.body, prompt },
    responseId: result.json?.id || null,
    output: outPath,
  });
  return { asset, skipped: false };
}

function replaceArtBlock(assets) {
  const lines = assets.map(asset => `  ${JSON.stringify(asset.id)}: require(${JSON.stringify('./' + asset.path.replace(/\\/g, '/'))}) as ImageSourcePropType,`).join('\n');
  const start = `  // <${ART_MARKER}>`;
  const end = `  // </${ART_MARKER}>`;
  let text = fs.readFileSync(APP_PATH, 'utf8');
  const re = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  if (!re.test(text)) throw new Error(`Missing ${ART_MARKER} block in App.tsx`);
  text = text.replace(re, `${start}\n${lines}\n${end}`);
  fs.writeFileSync(APP_PATH, text);
}

function updateCatalog(assets) {
  const catalog = readJson(CATALOG_PATH, { version: 1, assets: [], sets: {} });
  catalog.assets = catalog.assets || [];
  catalog.sets = catalog.sets || {};
  for (const asset of assets) {
    const idx = catalog.assets.findIndex(a => a.id === asset.id);
    if (idx >= 0) catalog.assets[idx] = { ...catalog.assets[idx], ...asset };
    else catalog.assets.push(asset);
    catalog.sets[asset.setId] = catalog.sets[asset.setId] || { id: asset.setId, name: asset.setName, items: [] };
    if (!catalog.sets[asset.setId].items.includes(asset.id)) catalog.sets[asset.setId].items.push(asset.id);
  }
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);
}

async function main() {
  const startedAt = Date.now();
  fs.mkdirSync(OUT_ROOT, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const specs = parseSpecs();
  if (!specs.length) throw new Error('No sports/cotton specs found.');
  updateJob(`Started xAI generated product-card replacement for ${specs.length} sports/cotton items.`, {
    status: 'in_progress',
    currentStep: `Generating ${specs.length} real boutique product cards.`,
    lastCompletedStep: 'Local placeholder card scan completed.',
  });
  const assets = [];
  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i];
    updateJob(`Generating real item card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/${specs.length}: ${spec.title}`,
    });
    const { asset, skipped } = await generateOne(spec, i, specs.length);
    assets.push(asset);
    updateCatalog(assets);
    console.log(`[${i + 1}/${specs.length}] ${skipped ? 'skipped' : 'generated'} ${spec.id}`);
  }
  replaceArtBlock(assets);
  updateCatalog(assets);
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xai',
    model: MODEL,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    count: assets.length,
    assets,
  };
  writeJson(path.join(META_DIR, 'xai-sports-cotton-drop-manifest.json'), manifest);
  updateJob(`Completed xAI generated product-card replacement for ${assets.length} sports/cotton items.`, {
    status: 'generated_assets',
    currentStep: 'Generated cards wired into App.tsx; verification still needed.',
    lastCompletedStep: `Generated/wired ${assets.length} real sports/cotton product cards.`,
  });
  console.log(JSON.stringify({ count: assets.length, outRoot: OUT_ROOT }, null, 2));
}

main().catch(error => {
  console.error(error);
  updateJob(`xAI sports/cotton card batch failed: ${error.message}`, {
    status: 'blocked',
    currentStep: 'xAI card generation failed.',
    nextAction: 'Inspect xAI quota/key/prompt error and retry.',
  });
  process.exit(1);
});
