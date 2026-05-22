require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-xai-innocent-thong-unlocks-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/innocent-thongs');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const specs = [
  {
    id: 'cloudberry-dream-thong',
    title: 'Cloudberry Dream Thong',
    set: 'Cloudberry Dream',
    pattern: 'powder blue satin with tiny white cloud puffs and tiny strawberry dots',
    detail: 'thin white lace trim, tiny pale blue bow only',
    backdrop: 'cloud-soft blue silk nest with strawberry glass beads and pearl mist',
  },
  {
    id: 'daisy-diary-thong',
    title: 'Daisy Diary Thong',
    set: 'Daisy Diary',
    pattern: 'white cotton-satin with tiny yellow daisies and lavender dot accents',
    detail: 'thin lavender picot edge, tiny yellow bow only',
    backdrop: 'open diary on lavender silk with pressed daisies and ribbon bookmark',
  },
  {
    id: 'duckling-bubble-thong',
    title: 'Duckling Bubble Thong',
    set: 'Duckling Bubble',
    pattern: 'baby yellow satin with tiny white bubble dots and tiny duckling icons',
    detail: 'white elastic trim, tiny duck-yellow bow only',
    backdrop: 'bath boutique shelf with glossy yellow silk, bubbles, and pearl soap dish',
  },
  {
    id: 'butterfly-sticker-thong',
    title: 'Butterfly Sticker Thong',
    set: 'Butterfly Sticker',
    pattern: 'soft pink satin with tiny pastel butterfly sticker icons',
    detail: 'thin mint lace edge, tiny mint bow only',
    backdrop: 'pink silk sticker-book world with pastel butterfly pins and soft glitter',
  },
  {
    id: 'moon-milk-thong',
    title: 'Moon Milk Thong',
    set: 'Moon Milk',
    pattern: 'cream satin with tiny sleepy moons and pale blue star specks',
    detail: 'thin blue satin binding, tiny pearl moon charm',
    backdrop: 'moonlit cream silk with tiny star confetti and a pearl saucer',
  },
  {
    id: 'cherry-soda-thong',
    title: 'Cherry Soda Thong',
    set: 'Cherry Soda',
    pattern: 'white satin with tiny red cherry pairs and pink fizz dots',
    detail: 'thin pink lace trim, tiny red bow only',
    backdrop: 'pink soda-shop silk with cherry glass beads and glossy ribbon swirls',
  },
  {
    id: 'mint-checker-thong',
    title: 'Mint Checker Thong',
    set: 'Mint Checker',
    pattern: 'mint and white micro checkerboard satin',
    detail: 'thin white trim, tiny mint bow only',
    backdrop: 'mint checker vanity cloth with silk folds, enamel charm, and pearl pins',
  },
  {
    id: 'ladybug-luck-thong',
    title: 'Ladybug Luck Thong',
    set: 'Ladybug Luck',
    pattern: 'pale green satin with tiny red ladybug icons and white pin dots',
    detail: 'thin red picot trim, tiny red bow only',
    backdrop: 'garden-boutique silk tray with clover charms and porcelain ladybugs',
  },
  {
    id: 'cotton-candy-ribbon-thong',
    title: 'Cotton Candy Ribbon Thong',
    set: 'Cotton Candy Ribbon',
    pattern: 'cotton candy pink and sky blue soft diagonal ribbon stripes',
    detail: 'thin white lace edge, tiny white bow only',
    backdrop: 'carnival-prize silk cloud with pastel ribbons and pearl sugar sparkle',
  },
  {
    id: 'peach-puppy-thong',
    title: 'Peach Puppy Thong',
    set: 'Peach Puppy',
    pattern: 'peach satin with tiny cream puppy paw prints and heart dots',
    detail: 'thin cream elastic trim, tiny peach bow only',
    backdrop: 'peach silk petal bed with enamel paw charm and satin gift ribbon',
  },
];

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
    title: 'Generate 10 xAI Cotton Club innocent-pattern thong unlock item cards',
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

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function itemPrompt(spec, safe = false) {
  const cutLine = safe
    ? 'Silhouette: tasteful covered string swim-bottom collectible, thong-inspired but conservative, clean front flat-lay product view.'
    : 'Silhouette: cute thong underwear collectible, clear narrow-side thong cut, clean front flat-lay product view.';
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    'Item-only fashion product flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.',
    `${spec.title} panty-slot collectible.`,
    cutLine,
    `Fabric pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}. Bows must be tiny and refined, never oversized.`,
    `Background world: ${spec.backdrop}. The background should feel like a small classy silky fantasy set built around the garment theme.`,
    'Realistic fabric texture, premium boutique lighting, tasteful innocent cute pattern, centered full garment, generous padding.',
    'Vertical 3:4 collectible item asset, no text, no logo, no watermark, no UI frame.',
  ].join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) {
    throw new Error('Missing XAI_API_KEY in /Users/anthonylamentola/glowup-game/.env.local');
  }
  const body = {
    model: MODEL,
    prompt,
    aspect_ratio: '3:4',
  };
  const res = await fetch('https://api.x.ai/v1/images/generations', {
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
      pattern: asset.pattern,
      items: [],
    };
    if (!catalog.sets[asset.setId].items.includes(asset.id)) {
      catalog.sets[asset.setId].items.push(asset.id);
    }
  }
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const startedAt = Date.now();
  const assets = [];

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const n = i + 1;
    const id = `xai-item-${spec.id}-card`;
    const outPath = path.join(OUT_DIR, `${id}.png`);
    const metaPath = path.join(META_DIR, `${id}.json`);

    updateJob(`Generating xAI item ${n}/10: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating xAI item ${n}/10: ${spec.title}`,
      nextAction: 'Continue xAI batch and catalog each completed item.',
    });

    let prompt = itemPrompt(spec);
    let result;
    let safeRetry = false;
    try {
      result = await callXai(prompt);
    } catch (error) {
      if (!/safety|policy|content|blocked|moderation/i.test(error.message)) throw error;
      safeRetry = true;
      prompt = itemPrompt(spec, true);
      result = await callXai(prompt);
    }

    await downloadOrWrite(result, outPath);
    writeJson(metaPath, {
      generatedAt: new Date().toISOString(),
      model: MODEL,
      endpoint: '/v1/images/generations',
      spec,
      safeRetry,
      request: { ...result.body, prompt },
      responseId: result.json.id || null,
      output: outPath,
    });

    const setId = slug(spec.set);
    assets.push({
      id,
      title: `${spec.title} Item Card`,
      kind: 'xai-innocent-thong-item-card',
      setId,
      setName: spec.set,
      slot: 'panty',
      cut: 'thong',
      pattern: spec.pattern,
      signatureDetails: [spec.detail],
      generator: `xai-${MODEL}`,
      useInGame: true,
      path: path.relative(ROOT, outPath),
    });
    catalogAssets(assets);
    updateJob(`Completed xAI item ${n}/10: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Completed xAI item ${n}/10`,
      lastCompletedStep: `Generated and cataloged ${spec.title}`,
      nextAction: n < specs.length ? `Generate xAI item ${n + 1}/10.` : 'Build review contact sheet.',
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xAI',
    model: MODEL,
    endpoint: '/v1/images/generations',
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    count: assets.length,
    assets,
  };
  writeJson(path.join(META_DIR, 'xai-innocent-thongs-manifest.json'), manifest);
  updateJob('Generated all 10 xAI innocent-pattern thong item cards and cataloged them.', {
    status: 'generated_assets',
    currentStep: 'Generated all 10 xAI item cards.',
    lastCompletedStep: 'All 10 xAI cards generated and added to asset catalog.',
    nextAction: 'Create contact sheet for Anthony review.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: path.join(META_DIR, 'xai-innocent-thongs-manifest.json'), elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`xAI item-card batch failed: ${error.message}`, {
    status: 'error',
    currentStep: 'xAI item-card generation failed.',
    nextAction: 'Inspect xAI response and retry failed card or switch provider.',
  });
  console.error(error.message);
  process.exit(1);
});
