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
const SHEET_DIR = path.join(OUT_ROOT, '_sheets');
const META_DIR = path.join(OUT_ROOT, 'meta');
const DATA_MARKER = 'codex-catalog-expansion-2026-05-10';
const ART_MARKER = 'codex-catalog-expansion-2026-05-10-art';
const MODEL = 'grok-imagine-image-quality';
const XAI_API_KEY = process.env.XAI_API_KEY || process.env.EXPO_PUBLIC_XAI_API_KEY;
const BATCH_SIZE = 4;

const LIMIT_ARG = process.argv.find(arg => arg.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? Number(LIMIT_ARG.split('=')[1]) : Infinity;
const ONLY_MISSING = process.argv.includes('--missing');
const RECROP_EXISTING = process.argv.includes('--recrop');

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
  if (spec.collection === 'Boudoir Angel Era') return 'boudoir';
  if (spec.collection === 'Sock Drawer Patterns') return 'socks';
  if (spec.collection === 'Halloween Costume Rack') return 'halloween';
  if (spec.slot === 'pants') return 'mall-bottoms';
  if (spec.slot === 'shoes') return 'mall-shoes';
  return 'mall-clothes';
}

function outPathFor(spec) {
  return path.join(OUT_ROOT, groupFor(spec), `${spec.id}.png`);
}

function assetFor(spec) {
  const outPath = outPathFor(spec);
  return {
    id: spec.id,
    title: `${spec.title} Generated Item Card`,
    kind: `xai-catalog-expansion-${groupFor(spec)}`,
    setId: spec.collection.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    setName: spec.collection,
    slot: spec.slot,
    tags: spec.tags,
    signatureDetails: spec.addPrompt,
    generator: `xai-${MODEL}-2x2-batch-crop`,
    useInGame: true,
    path: path.relative(ROOT, outPath),
  };
}

function itemNoun(spec) {
  if (spec.slot === 'bra') return 'adult bra product';
  if (spec.slot === 'panty') return 'adult panty product';
  if (spec.slot === 'hosiery') return 'sock, hosiery, or tights product';
  if (spec.slot === 'pants') return 'women bottoms product';
  if (spec.slot === 'shoes') return 'women footwear product';
  if (spec.slot === 'accessory') return 'women fashion accessory product';
  if (spec.tags.includes('full-attire')) return 'complete costume or lingerie kit product';
  return 'women top or outfit product';
}

function collectionMood(collection) {
  if (collection === 'Boudoir Angel Era') {
    return 'deep Intimate Velvet boutique world, dark plum silk, champagne highlights, pearls, lace, dreamy mid-2000s angel runway energy without copying any brand';
  }
  if (collection === 'Halloween Costume Rack') {
    return 'premium Halloween boutique rack, dark plum theatre curtains, candle-orange glow, cute spooky polish, costume-store glamour';
  }
  if (collection === 'Sock Drawer Patterns') {
    return 'Cotton Club sock drawer, pink-and-white boutique styling, lace trim, folded cotton, playful pattern-forward product table';
  }
  return 'Cotton Club everyday mall closet, pink-and-white boutique fitting-room styling, soft catalog light, trendy accessible basics';
}

function compactDesign(spec) {
  return [
    `${spec.title}`,
    `${itemNoun(spec)}`,
    spec.addPrompt.join(' '),
    `tags: ${spec.tags.join(', ')}`,
  ].join(' — ');
}

function promptForBatch(batch, safe = false) {
  const slots = ['TOP LEFT', 'TOP RIGHT', 'BOTTOM LEFT', 'BOTTOM RIGHT'];
  const lines = slots.map((slot, idx) => {
    const spec = batch[idx];
    if (!spec) {
      return `${slot}: decorative empty boutique silk swatch only, no product, no label.`;
    }
    return `${slot}: ${compactDesign(spec)}.`;
  });
  const moods = Array.from(new Set(batch.filter(Boolean).map(spec => collectionMood(spec.collection)))).join(' | ');
  return [
    'Generate ONE single vertical 3:4 image that is a clean 2x2 sheet of four separate collectible mobile-game product cards.',
    'Each quadrant is its own complete vertical item card. Strict order: top-left item 1, top-right item 2, bottom-left item 3, bottom-right item 4.',
    'Leave a narrow clean gutter between quadrants so each quadrant can be cropped into an individual card.',
    'Use the same high-end xAI generated item-card style as Cotton Club clothing cards: realistic product photography, silk or drawer background, lace/pearl/ribbon details, soft boutique lighting, crisp material texture.',
    'Product-only rule: no person, no model, no mannequin, no human body, no skin, no face, no torso, no legs. Use flat lay, hanger, premium display form, or boutique product staging only.',
    safe ? 'Extra safe conservative product catalog presentation. Avoid sensual context. Product only.' : 'Tasteful classy boutique styling. No explicit framing.',
    `Shared visual worlds: ${moods}.`,
    ...lines,
    'Important: no text, no labels, no numbers, no logos, no watermark, no UI chrome. The products themselves must be visually distinct and accurately match the specified colors, patterns, and cuts.',
  ].join('\n');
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
      await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
      continue;
    }
    throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  }
  throw new Error(`xAI failed after retries: ${lastText.slice(0, 1000)}`);
}

async function writeSheet(result, sheetPath) {
  fs.mkdirSync(path.dirname(sheetPath), { recursive: true });
  if (result.b64) {
    fs.writeFileSync(sheetPath, Buffer.from(result.b64, 'base64'));
    return;
  }
  const res = await fetch(result.url);
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  fs.writeFileSync(sheetPath, Buffer.from(await res.arrayBuffer()));
}

function cropSheet(sheetPath, batch) {
  const info = execFileSync('/usr/bin/sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', sheetPath], { encoding: 'utf8' });
  const width = Number(info.match(/pixelWidth:\s*(\d+)/)?.[1]);
  const height = Number(info.match(/pixelHeight:\s*(\d+)/)?.[1]);
  if (!width || !height) throw new Error(`Could not read image dimensions for ${sheetPath}`);
  const cellW = Math.floor(width / 2);
  const cellH = Math.floor(height / 2);
  const outputs = [];
  for (let i = 0; i < batch.length; i += 1) {
    const spec = batch[i];
    if (!spec) continue;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const offsetY = row === 0 ? -Math.floor(cellH / 2) : Math.floor(cellH / 2);
    const offsetX = col === 0 ? -Math.floor(cellW / 2) : Math.floor(cellW / 2);
    const outPath = outPathFor(spec);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    execFileSync('/usr/bin/sips', [
      '-s', 'format', 'png',
      '-c', String(cellH), String(cellW),
      '--cropOffset', String(offsetY), String(offsetX),
      sheetPath,
      '--out', outPath,
    ], { stdio: 'ignore' });
    outputs.push(outPath);
  }
  return outputs;
}

async function generateBatch(batch, batchIndex, totalBatches) {
  const realBatch = batch.filter(Boolean);
  const assets = realBatch.map(assetFor);
  const sheetPath = path.join(SHEET_DIR, `batch-${String(batchIndex + 1).padStart(2, '0')}.png`);
  const metaPath = path.join(META_DIR, `batch-${String(batchIndex + 1).padStart(2, '0')}.json`);
  if (!RECROP_EXISTING && ONLY_MISSING && realBatch.every(spec => fs.existsSync(outPathFor(spec)))) {
    return { assets, skipped: true };
  }
  if ((ONLY_MISSING || RECROP_EXISTING) && fs.existsSync(sheetPath)) {
    const outputPaths = cropSheet(sheetPath, batch);
    writeJson(metaPath, {
      generatedAt: new Date().toISOString(),
      batchIndex: batchIndex + 1,
      totalBatches,
      reusedExistingSheet: true,
      model: MODEL,
      specs: realBatch,
      sheetPath,
      outputPaths,
    });
    return { assets, skipped: true };
  }
  let safeRetry = false;
  let prompt = promptForBatch(batch);
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|moderation|content|blocked|invalid request/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = promptForBatch(batch, true);
    result = await callXai(prompt);
  }
  await writeSheet(result, sheetPath);
  const outputPaths = cropSheet(sheetPath, batch);
  writeJson(metaPath, {
    generatedAt: new Date().toISOString(),
    batchIndex: batchIndex + 1,
    totalBatches,
    safeRetry,
    model: MODEL,
    specs: realBatch,
    request: { ...result.body, prompt },
    responseId: result.json?.id || null,
    sheetPath,
    outputPaths,
  });
  return { assets, skipped: false };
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
  const specs = parseSpecs();
  const batches = [];
  for (let i = 0; i < specs.length; i += BATCH_SIZE) {
    const batch = specs.slice(i, i + BATCH_SIZE);
    while (batch.length < BATCH_SIZE) batch.push(null);
    batches.push(batch);
  }
  const startedAt = Date.now();
  const allAssets = [];
  updateJob(`Starting ${batches.length} xAI 2x2 sheets for ${specs.length} item cards.`, {
    status: 'in_progress',
    currentStep: `Generating 0/${batches.length} xAI batch sheets`,
    nextAction: 'Generate 2x2 sheets and crop quadrants into individual cards.',
  });

  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i];
    const titles = batch.filter(Boolean).map(spec => spec.title).join(', ');
    updateJob(`Generating xAI sheet ${i + 1}/${batches.length}: ${titles}`, {
      status: 'in_progress',
      currentStep: `Generating sheet ${i + 1}/${batches.length}`,
      nextAction: i + 1 < batches.length ? `Generate sheet ${i + 2}/${batches.length}.` : 'Write manifest and rewire App.tsx.',
    });
    const { assets, skipped } = await generateBatch(batch, i, batches.length);
    allAssets.push(...assets);
    catalogAssets(allAssets);
    updateJob(`${skipped ? 'Skipped existing' : 'Generated and cropped'} xAI sheet ${i + 1}/${batches.length}.`, {
      status: 'in_progress',
      lastCompletedStep: `${skipped ? 'Kept existing cropped cards for' : 'Generated/cropped'} ${titles}.`,
    });
  }

  replaceArtBlock(allAssets);
  catalogAssets(allAssets);
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xAI',
    model: MODEL,
    mode: '2x2-sheet-crop',
    sheets: batches.length,
    count: allAssets.length,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    assets: allAssets,
  };
  writeJson(path.join(META_DIR, 'manifest.json'), manifest);
  updateJob(`Generated ${allAssets.length} cropped xAI item cards from ${batches.length} sheets.`, {
    status: 'generated_assets',
    currentStep: 'Generated cropped xAI item cards and rewired App.tsx.',
    lastCompletedStep: `Generated ${allAssets.length} item cards from ${batches.length} xAI sheets.`,
    nextAction: 'Run typecheck and preview.',
  });
  console.log(JSON.stringify({ sheets: batches.length, count: allAssets.length, outRoot: OUT_ROOT, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`xAI batch-crop item card generation failed: ${error.message}`, {
    status: 'error',
    currentStep: 'xAI batch-crop generation failed.',
    nextAction: 'Inspect provider error and rerun with --missing.',
  });
  console.error(error);
  process.exit(1);
});
