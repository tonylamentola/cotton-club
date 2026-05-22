require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = '/Users/anthonylamentola/glowup-game';
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-catalog-expansion-xai-cards-2026-05-10';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_ROOT = path.join(ROOT, 'assets/generated/grok/item-cards/catalog-expansion-2026-05-10');
const META_DIR = path.join(OUT_ROOT, 'meta');
const DATA_MARKER = 'codex-catalog-expansion-2026-05-10';
const ART_MARKER = 'codex-catalog-expansion-2026-05-10-art';
const MODEL = 'grok-imagine-image-quality';
const XAI_API_KEY = process.env.XAI_API_KEY || process.env.EXPO_PUBLIC_XAI_API_KEY;

const LIMIT_ARG = process.argv.find(arg => arg.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? Number(LIMIT_ARG.split('=')[1]) : Infinity;
const ONLY_MISSING = process.argv.includes('--missing');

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
    title: 'Replace local catalog expansion cards with xAI-style generated item cards',
    cwd: ROOT,
    history: [],
    createdAt: now,
  };
  Object.assign(job, fields, { updatedAt: now });
  job.history = Array.isArray(job.history) ? job.history : [];
  if (note) job.history.push({ at: now, event: fields.status || job.status || 'progress', note });
  data.jobs[JOB_ID] = job;
  writeJson(JOBS_PATH, data);
}

function groupFor(spec) {
  if (spec.collection === 'Boudoir Angel Era') return 'boudoir';
  if (spec.collection === 'Sock Drawer Patterns') return 'socks';
  if (spec.collection === 'Halloween Costume Rack') return 'halloween';
  if (spec.slot === 'pants') return 'mall-bottoms';
  if (spec.slot === 'shoes') return 'mall-shoes';
  return 'mall-clothes';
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

function collectionMood(spec) {
  if (spec.collection === 'Boudoir Angel Era') {
    return 'deep intimate-velvet boutique world, dark plum silk, champagne highlights, runway-lingerie fantasy, early-2000s angel runway energy without copying any brand, luxurious boudoir product styling';
  }
  if (spec.collection === 'Halloween Costume Rack') {
    return 'premium Halloween boutique rack, deep plum theatre curtains, orange candle glow, cute spooky polish, costume-store glamour but still classy';
  }
  if (spec.collection === 'Sock Drawer Patterns') {
    return 'Cotton Club sock drawer, pink-and-white boutique styling, lace trim, folded cotton, playful pattern-forward product table';
  }
  return 'Cotton Club everyday mall closet, pink-and-white boutique fitting-room styling, soft catalog lighting, trendy accessible basics like a polished mall retailer';
}

function itemNoun(spec) {
  if (spec.slot === 'bra') return 'adult bra product';
  if (spec.slot === 'panty') return 'adult panty product';
  if (spec.slot === 'hosiery') return 'sock / hosiery / tights product';
  if (spec.slot === 'pants') return 'women bottoms product';
  if (spec.slot === 'shoes') return 'women footwear product';
  if (spec.slot === 'accessory') return 'women fashion accessory product';
  if (spec.tags.includes('full-attire')) return 'complete costume or lingerie kit product';
  return 'women fashion top or outfit product';
}

function promptFor(spec, safe = false) {
  const promptText = spec.addPrompt.join(' ');
  const noPerson = spec.slot === 'bra' || spec.slot === 'panty'
    ? 'No person, no model, no mannequin, no body, no skin, no torso, no legs, no crotch, no butt, no cleavage.'
    : 'No person, no model, no body, no face, no skin. Use a hanger, premium flat lay, boutique display form, or product-display styling only.';
  return [
    'Generate a premium mobile game unlock item card image in the same style as the existing Cotton Club clothing cards.',
    `Subject: item-only ${itemNoun(spec)} for "${spec.title}".`,
    `Exact design: ${promptText}.`,
    `Tags to preserve visually: ${spec.tags.join(', ')}.`,
    noPerson,
    safe ? 'Extra safe product-only presentation, conservative coverage, product catalog flat lay, no sensual body context.' : 'Tasteful boutique product styling, classy and expensive, no explicit framing.',
    `Visual world: ${collectionMood(spec)}.`,
    'The garment or item must fill the center clearly with full silhouette visible, realistic fabric texture, accurate cut, accurate pattern, accurate color, crisp details, generous padding.',
    'Use the existing Cotton Club item-card feeling: beautiful silk or drawer background, subtle lace, pearls, ribbons, premium collectible closet-card composition.',
    'Vertical 3:4 image, no text, no logo, no watermark, no UI chrome, no numbers, no labels.',
  ].join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY / EXPO_PUBLIC_XAI_API_KEY in .env.local');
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
      await new Promise(resolve => setTimeout(resolve, 1800 * attempt));
      continue;
    }
    throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  }
  throw new Error(`xAI failed after retries: ${lastText.slice(0, 1000)}`);
}

async function writeResult(result, outPath) {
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
    kind: `xai-catalog-expansion-${group}`,
    setId: spec.collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    setName: spec.collection,
    slot: spec.slot,
    tags: spec.tags,
    signatureDetails: spec.addPrompt,
    generator: `xai-${MODEL}`,
    useInGame: true,
    path: relPath,
  };
  if (ONLY_MISSING && fs.existsSync(outPath)) return { asset, skipped: true };

  let safeRetry = false;
  let prompt = promptFor(spec);
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|moderation|content|blocked|invalid request/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = promptFor(spec, true);
    result = await callXai(prompt);
  }
  await writeResult(result, outPath);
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
  const lines = assets.map(asset => {
    const rel = './' + asset.path.replace(/\\/g, '/');
    return `  ${JSON.stringify(asset.id)}: require(${JSON.stringify(rel)}) as ImageSourcePropType,`;
  }).join('\n');
  const start = `  // <${ART_MARKER}>`;
  const end = `  // </${ART_MARKER}>`;
  let text = fs.readFileSync(APP_PATH, 'utf8');
  const re = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  if (!re.test(text)) throw new Error(`Missing ${ART_MARKER} block in App.tsx`);
  text = text.replace(re, `${start}\n${lines}\n${end}`);
  fs.writeFileSync(APP_PATH, text);
}

function catalogAssets(assets) {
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
  fs.mkdirSync(OUT_ROOT, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const specs = parseSpecs();
  const assets = [];
  const startedAt = Date.now();
  updateJob(`Starting xAI generation for ${specs.length} catalog expansion item cards.`, {
    status: 'in_progress',
    currentStep: `Generating 0/${specs.length} xAI item cards`,
    nextAction: 'Generate product-card images and rewire App.tsx to generated card art.',
  });

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i];
    updateJob(`Generating xAI item card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/${specs.length}: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/${specs.length}.` : 'Write manifest and rewire cards.',
    });
    const { asset, skipped } = await generateOne(spec, i, specs.length);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`${skipped ? 'Skipped existing' : 'Generated'} xAI item card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      lastCompletedStep: `${skipped ? 'Existing card kept for' : 'Generated and cataloged'} ${spec.title}.`,
    });
  }

  replaceArtBlock(assets);
  catalogAssets(assets);
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xAI',
    model: MODEL,
    count: assets.length,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    assets,
  };
  writeJson(path.join(META_DIR, 'manifest.json'), manifest);
  updateJob(`Generated ${assets.length} xAI catalog expansion item cards and rewired App.tsx.`, {
    status: 'generated_assets',
    currentStep: 'Generated xAI item cards and rewired App.tsx.',
    lastCompletedStep: `Generated ${assets.length} xAI item cards.`,
    nextAction: 'Run typecheck and preview cards.',
  });
  console.log(JSON.stringify({ count: assets.length, outRoot: OUT_ROOT, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`xAI catalog expansion card generation failed: ${error.message}`, {
    status: 'error',
    currentStep: 'xAI item-card generation failed.',
    nextAction: 'Inspect provider error and rerun with --missing after fixing.',
  });
  console.error(error);
  process.exit(1);
});
