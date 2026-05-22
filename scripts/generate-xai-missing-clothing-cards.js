require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = process.env.CODEX_JOB_ID || 'cotton-club-beauty-sleepwear-gallery-2026-05-10';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/missing-clothing-2026-05-10');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const TARGET_SLOTS = new Set(['outfit', 'pants', 'shoes', 'accessory', 'panty', 'bra', 'swim', 'hosiery', 'makeup', 'nails']);
const argv = new Set(process.argv.slice(2));
const DRY_RUN = argv.has('--dry-run');
const LIMIT_ARG = process.argv.find(arg => arg.startsWith('--limit='));
const LIMIT = LIMIT_ARG ? Number(LIMIT_ARG.split('=')[1]) : Infinity;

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
  const jobs = readJson(JOBS_PATH, { version: 1, jobs: {} });
  const job = jobs.jobs?.[JOB_ID] || {};
  const now = new Date().toISOString();
  jobs.jobs = jobs.jobs || {};
  jobs.jobs[JOB_ID] = {
    ...job,
    ...patch,
    id: JOB_ID,
    cwd: ROOT,
    updatedAt: now,
    history: [...(job.history || []), { at: now, event: patch.status || job.status || 'in_progress', note }],
  };
  writeJson(JOBS_PATH, jobs);
}

function quotedValues(block) {
  return Array.from(block.matchAll(/'([^']*)'/g)).map(match => match[1]);
}

function mappedItemIds() {
  const app = fs.readFileSync(APP_PATH, 'utf8');
  return new Set(Array.from(app.matchAll(/['"]([^'"]+)['"]\s*:\s*require\(/g)).map(match => match[1]));
}

function parseSpecs() {
  const text = fs.readFileSync(DATA_PATH, 'utf8');
  const mapped = mappedItemIds();
  const specs = [];
  for (const line of text.split('\n')) {
    const match = line.match(/quickClosetItem\('([^']+)', '([^']+)', '([^']+)', '([^']+)', \[([^\]]*)\], \[([^\]]*)\], '([^']+)'/);
    if (!match) continue;
    const [, id, title, slot, collection, tagBlock, promptBlock, boostLabel] = match;
    if (!TARGET_SLOTS.has(slot)) continue;
    if (mapped.has(id)) continue;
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
  return specs.slice(0, Number.isFinite(LIMIT) ? LIMIT : specs.length);
}

function groupFor(spec) {
  if (spec.slot === 'makeup') return 'makeup';
  if (spec.slot === 'nails') return 'nails';
  if (spec.slot === 'outfit') return 'clothes';
  if (spec.slot === 'pants') return 'bottoms';
  if (spec.slot === 'accessory') return spec.tags.includes('hat') ? 'hats-accessories' : 'accessories';
  return spec.slot;
}

function categoryPhrase(spec) {
  if (spec.slot === 'pants') return spec.tags.includes('skirt') ? 'women skirt or bottom garment' : 'women pants, shorts, or bottom garment';
  if (spec.slot === 'outfit') return spec.tags.includes('full-attire') ? 'complete women fashion outfit set' : 'women top, dress, jacket, or outfit garment';
  if (spec.slot === 'shoes') return 'women shoes or footwear product';
  if (spec.slot === 'accessory') return 'women fashion accessory product';
  if (spec.slot === 'bra') return 'adult bra or bralette product';
  if (spec.slot === 'panty') return 'adult panty or swim-bottom style product';
  if (spec.slot === 'swim') return 'adult swimwear product';
  return 'women fashion product';
}

function promptFor(spec, safe = false) {
  if (spec.slot === 'makeup') {
    const jadeStyle = /(bronze|silver|plum|smoky|black|club|night|latte)/i.test(`${spec.title} ${spec.tags.join(' ')} ${spec.addPrompt}`);
    const modelCue = jadeStyle
      ? 'Use Jade as the adult reference vibe: beautiful Black / African American woman, rich brown skin, polished facial features, close-up beauty portrait.'
      : 'Use Lucy as the adult reference vibe: beautiful brunette woman with soft fair skin, natural facial features, close-up beauty portrait.';
    return [
      'Premium Cotton Club mobile game beauty unlock item-card art.',
      modelCue,
      `${spec.title} makeup look applied on her face.`,
      `Exact makeup cue: ${spec.addPrompt}.`,
      'Close-up head-and-shoulders portrait, face centered, eyes sharp, lips and cheeks visible, makeup details clear.',
      'Cotton Club pink-and-white vanity background with subtle polka dots, lace trim, compact mirror, soft boutique light.',
      safe ? 'Conservative clean beauty styling, no nudity, no cleavage, no body crop below shoulders.' : 'Elegant tasteful beauty styling, fashionable but not explicit.',
      'Vertical 3:4 collectible beauty card, no app UI, no text, no watermark.',
    ].filter(Boolean).join(' ');
  }
  if (spec.slot === 'nails') {
    return [
      'Premium Cotton Club mobile game nail unlock item-card art.',
      `Close-up manicure and pedicure styling for ${spec.title}.`,
      `Exact nail cue: ${spec.addPrompt}.`,
      'Beautiful adult hands posed over a pink-and-white vanity tray; if toes are visible, show matching pedicure neatly at the bottom edge.',
      'Realistic nail length, polish color, glossy finish, clean cuticle detail, jewelry-light fashion hand pose.',
      'Cotton Club pink silk, tiny polka dots, lace edge, pearl detail, premium collectible mobile-game asset.',
      safe ? 'Conservative product styling, hands only, no body.' : 'Tasteful beauty close-up, hands and nails are the focus.',
      'Vertical 3:4 collectible item asset, no app UI, no text, no watermark.',
    ].filter(Boolean).join(' ');
  }
  const noun = categoryPhrase(spec);
  const conservative = safe ? 'Conservative product styling, extra coverage, no body, no person.' : '';
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only ${noun}. No person, no model, no mannequin, no body, no skin, no torso, no legs, no face.`,
    `${spec.title} collectible for the ${spec.slot} slot.`,
    `Exact design cue: ${spec.addPrompt}.`,
    `Collection mood: ${spec.collection}. Tags: ${spec.tags.join(', ')}.`,
    conservative,
    'Use the Cotton Club / Intimate Velvet visual world: pink-and-white boutique dressing room or dark purple silk where fitting, soft polka dots, lace edging, silky drawer background, cute premium mobile-game collectible energy.',
    'Realistic fabric texture, centered full garment, generous padding, clear silhouette, crisp item detail, beautiful product lighting.',
    'Vertical 3:4 collectible item asset, no app UI, no text, no watermark.',
  ].filter(Boolean).join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY in .env.local');
  const body = { model: MODEL, prompt, aspect_ratio: '3:4', n: 1, response_format: 'b64_json' };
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
      await new Promise(resolve => setTimeout(resolve, 1200 * attempt));
    }
  }
  if (!res) throw lastError || new Error('xAI fetch failed');
  const text = await res.text();
  if (!res.ok) throw new Error(`xAI ${res.status}: ${text.slice(0, 1000)}`);
  const json = JSON.parse(text);
  const item = Array.isArray(json?.data) ? json.data[0] : null;
  const url = item?.url || json?.url;
  const b64 = item?.b64_json || json?.b64_json;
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
    kind: `xai-missing-clothing-${group}-item-card`,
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

function writeMappingSnippet(assets) {
  const lines = assets
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(asset => `  '${asset.id}': require('./${asset.path}') as ImageSourcePropType,`);
  const file = path.join(OUT_DIR, 'item-art-mappings.txt');
  fs.writeFileSync(file, lines.join('\n') + '\n');
  return file;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const specs = parseSpecs();
  console.log(`missing clothing/accessory specs: ${specs.length}`);
  if (DRY_RUN) {
    console.log(specs.map(s => `${s.id}\t${s.slot}\t${s.collection}\t${s.title}`).join('\n'));
    return;
  }
  if (!specs.length) return;
  const assets = [];
  updateJob(`Starting xAI card-art fill for ${specs.length} missing clothing/accessory items.`, {
    status: 'in_progress',
    currentStep: `Generating ${specs.length} missing clothing/accessory item cards.`,
    nextAction: 'Generate item cards in sequence, catalog them, then wire mappings into App.tsx.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating missing card ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/${specs.length}: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/${specs.length}.` : 'Write mapping snippet.',
    });
    const asset = await generateOne(spec, i, specs.length);
    assets.push(asset);
    catalogAssets(assets);
    console.log(`[${i + 1}/${specs.length}] ${spec.id}`);
  }
  const mappingFile = writeMappingSnippet(assets);
  updateJob(`Completed xAI card-art generation for ${assets.length} missing clothing/accessory items. Mapping snippet: ${mappingFile}`, {
    status: 'in_progress',
    lastCompletedStep: `Generated ${assets.length} missing clothing/accessory item cards.`,
    currentStep: 'Generated missing card art; mapping snippet is ready.',
    nextAction: 'Wire mapping snippet into App.tsx and verify.',
  });
  console.log(`mapping snippet: ${mappingFile}`);
}

main().catch(error => {
  updateJob(`Blocked while generating missing clothing cards: ${error.message}`, {
    status: 'blocked',
    currentStep: 'xAI card-art generation failed.',
    nextAction: 'Fix xAI access/quota or rerun the missing card generation script.',
  });
  console.error(error);
  process.exit(1);
});
