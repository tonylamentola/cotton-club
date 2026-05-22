require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-none-pants-tattoos-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/pants-tattoos-drop');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const products = [
  ['broken-in-blue-jeans', 'Broken-In Blue Jeans', 'pants', 'straight-leg jeans', 'medium blue denim with soft fading and whisker marks', 'classic five-pocket jeans, silver button, casual worn-in cotton texture', 'pink closet floor, folded white tank, tiny heart sticker on mirror'],
  ['low-rise-light-wash-jeans', 'Low Rise Light Wash Jeans', 'pants', 'low-rise jeans', 'light wash denim with subtle hip fading', 'low waistband, slim bootcut leg, glossy pink button detail', 'cotton-candy denim drawer with satin hanger and lip gloss'],
  ['black-skinny-jeans', 'Black Skinny Jeans', 'pants', 'skinny jeans', 'matte black stretch denim', 'clean narrow silhouette, black button, tiny silver rivets', 'black-and-pink boutique rack with perfume bottle and folded scarf'],
  ['white-cropped-jeans', 'White Cropped Jeans', 'pants', 'cropped jeans', 'white denim with pink contrast stitching', 'ankle crop, slim leg, tiny pink heart rivet', 'white vanity rug with pink shoe clips and lace trim'],
  ['grey-smile-pajama-pants', 'Grey Smile Pajama Pants', 'pants', 'pajama pants', 'soft heather grey jersey with tiny smile print', 'drawstring waist, relaxed wide leg, cozy lounge texture', 'messy breakup bedroom vibe with ice cream spoon and pink blanket'],
  ['pink-cloud-pajama-pants', 'Pink Cloud Pajama Pants', 'pants', 'pajama pants', 'baby pink cotton with tiny white clouds', 'elastic waist, soft straight leg, satin bow drawstring', 'pink bedtime drawer with plush slippers and moon lamp glow'],
  ['old-grey-pajama-shorts', 'Old Grey Pajama Shorts', 'pants', 'pajama shorts', 'washed grey cotton with faded white smile logo', 'short loose lounge cut, rolled hem, stretched drawstring waist', 'rumpled pink sheets, tissue box, breakup-night comfort styling'],
  ['cherry-satin-lounge-shorts', 'Cherry Satin Lounge Shorts', 'pants', 'lounge shorts', 'cherry red satin with tiny ivory dots', 'short boxer-inspired cut, white piping, glossy soft drape', 'red silk pillow with cherry lip balm and vintage compact'],
  ['black-yoga-pants', 'Black Yoga Pants', 'pants', 'yoga pants', 'black brushed performance fabric', 'high waist, subtle flare leg, smooth matte stretch', 'boutique studio mat with pink water bottle and white sneakers'],
  ['pink-flare-yoga-pants', 'Pink Flare Yoga Pants', 'pants', 'flare yoga pants', 'dusty pink ribbed stretch fabric', 'foldover waist, soft flare leg, tonal seam lines', 'pink studio corner with ballet barre and satin scrunchie'],
  ['cream-knit-lounge-pants', 'Cream Knit Lounge Pants', 'pants', 'lounge pants', 'cream ribbed knit lounge fabric', 'wide-leg drape, ivory drawstring, cozy premium texture', 'cream sweater drawer with pearl hair clip and candle glow'],
  ['leopard-silk-pajama-pants', 'Leopard Silk Pajama Pants', 'pants', 'silk pajama pants', 'champagne silk with black leopard spots', 'wide-leg pajama cut, black piping, glossy dramatic sheen', 'leopard vanity tray with black satin eye mask'],
  ['denim-cutoff-shorts', 'Denim Cutoff Shorts', 'pants', 'denim cutoff shorts', 'light blue frayed denim', 'short cutoff shape, raw hem, tiny cherry patch on back pocket', 'summer pink dressing room with sunglasses and lip oil'],
  ['plaid-sleep-shorts', 'Plaid Sleep Shorts', 'pants', 'sleep shorts', 'pink and white plaid cotton flannel', 'boxer short cut, soft elastic waist, tiny satin bow', 'cozy pajama drawer with pink mug and folded socks'],

  ['tiny-heart-tattoo-sheet', 'Tiny Heart Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'temporary tattoo sheet with tiny red hearts and pink sparkle accents', 'peel-off sheet layout, delicate mini icons, glossy transfer-paper finish', 'pink vanity tray with cotton pads and rosewater bottle'],
  ['butterfly-hip-tattoo-sheet', 'Butterfly Hip Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'temporary tattoo sheet with lavender butterflies and tiny starbursts', 'dainty hip-style motifs, soft purple ink, glossy backing paper', 'lavender silk drawer with pearl tweezers and body shimmer'],
  ['ankle-star-tattoo-sheet', 'Ankle Star Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'silver star and moon temporary tattoo sheet', 'tiny ankle-chain motifs, metallic ink look, delicate constellation details', 'moonlit vanity with silver anklet and satin pouch'],
  ['rose-vine-tattoo-sheet', 'Rose Vine Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'soft black rose-vine temporary tattoo strip', 'thin linework, red rosebud accents, long curve for ribs or hip styling', 'rose silk tray with compact mirror and lace gloves'],
  ['cherry-stamp-tattoo-sheet', 'Cherry Stamp Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'tiny cherry stamp temporary tattoo sheet', 'red cherry icons, little lip prints, playful glossy transfer sheet', 'cherry soda vanity with red ribbon and lip gloss'],
  ['angel-number-tattoo-sheet', 'Angel Number Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'minimal angel number temporary tattoos in black ink', '111, 222, 777 inspired micro marks, clean fine-line transfer sheet', 'white vanity paper with gold pen and pearl clips'],
  ['lower-back-bow-tattoo-sheet', 'Lower Back Bow Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'small black bow and ribbon temporary tattoo sheet', 'symmetrical lower-back style motif, fine linework, tiny sparkle marks', 'black lace vanity tray with pink powder puff'],
  ['lipstick-kiss-tattoo-sheet', 'Lipstick Kiss Tattoo Sheet', 'accessory', 'temporary tattoo sheet', 'pink and red lipstick kiss temporary tattoos', 'glossy kiss marks, tiny hearts, playful transfer paper', 'makeup vanity with lipstick tube and heart sunglasses'],
  ['whale-tail-jeans-accessory', 'Whale Tail Styling Kit', 'accessory', 'styling accessory', 'folded low-rise denim waistband with a pink satin thong waistband peeking above it', 'item-only styling kit, no body, clean flat lay, cheeky early-2000s fashion joke', 'pink Y2K closet tray with rhinestone phone charm and lip gloss'],
  ['rhinestone-belt-chain', 'Rhinestone Belt Chain', 'accessory', 'belt chain', 'silver rhinestone hip chain with tiny heart charms', 'clips onto jeans or pajama shorts, bright crystal shine, delicate drape', 'white denim drawer with rhinestone compact and pink silk ribbon'],
];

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

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function specFrom(row) {
  const [slug, title, slot, cut, pattern, detail, backdrop] = row;
  const group = slot === 'pants' ? 'pants' : 'accessories';
  return { slug, title, slot, group, cut, pattern, detail, backdrop };
}

const specs = products.map(specFrom);

function itemPrompt(spec, safe = false) {
  const noun = spec.slot === 'pants' ? 'pants / bottoms product' : 'fashion accessory product';
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only ${noun} flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.`,
    `${spec.title} ${spec.slot}-slot collectible.`,
    safe ? `Tasteful conservative ${spec.cut} product view.` : `Silhouette/type: ${spec.cut}, clean full product flat-lay view.`,
    `Material/pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}.`,
    `Background world: ${spec.backdrop}.`,
    'Keep the Cotton Club pink-and-white boutique look: soft polka dots, lace edge, silky drawer styling, premium girly mobile game asset.',
    'Realistic texture, centered full item, generous padding, boutique lighting.',
    'Vertical 3:4 collectible item asset, no readable text, no logo, no watermark, no UI frame.',
  ].join(' ');
}

async function callXai(prompt) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY in .env.local');
  const body = { model: MODEL, prompt, aspect_ratio: '3:4' };
  const res = await fetch('https://api.x.ai/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${XAI_API_KEY}`, 'Content-Type': 'application/json' },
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
    if (!catalog.sets[asset.setId].items.includes(asset.id)) catalog.sets[asset.setId].items.push(asset.id);
  }
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);
}

async function generateOne(spec, index) {
  const id = `xai-pants-tattoos-${spec.slug}-card`;
  const outPath = path.join(OUT_DIR, spec.group, `${id}.png`);
  const metaPath = path.join(META_DIR, `${id}.json`);
  const asset = {
    id,
    title: `${spec.title} Item Card`,
    kind: `xai-pants-tattoos-${spec.group}-item-card`,
    setId: slugify(spec.title),
    setName: spec.title,
    slot: spec.slot,
    cut: spec.cut,
    pattern: spec.pattern,
    signatureDetails: [spec.detail],
    backgroundWorld: spec.backdrop,
    generator: `xai-${MODEL}`,
    useInGame: true,
    path: path.relative(ROOT, outPath),
  };
  if (fs.existsSync(outPath)) return asset;
  let prompt = itemPrompt(spec);
  let safeRetry = false;
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|content|blocked|moderation|invalid argument/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = itemPrompt(spec, true);
    result = await callXai(prompt);
  }
  await downloadOrWrite(result, outPath);
  writeJson(metaPath, {
    generatedAt: new Date().toISOString(),
    index: index + 1,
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
  const assets = [];
  updateJob('Starting pants/tattoos/accessories card drop.', {
    status: 'in_progress',
    currentStep: 'Generating 24 pants/tattoo/accessory product cards.',
    nextAction: 'Generate pants, temporary tattoos, and styling accessories in sequence.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating item ${i + 1}/24: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/24: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/24.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed item ${i + 1}/24: ${spec.title}`, {
      status: 'in_progress',
      lastCompletedStep: `Generated and cataloged ${spec.title}.`,
    });
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xai',
    model: MODEL,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    count: assets.length,
    assets,
  };
  const manifestPath = path.join(META_DIR, 'xai-pants-tattoos-drop-manifest.json');
  writeJson(manifestPath, manifest);
  updateJob('Completed pants/tattoos/accessories card generation.', {
    status: 'generated_assets',
    currentStep: 'Generated all 24 pants/tattoo/accessory product cards.',
    lastCompletedStep: 'All 24 cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx and data/gameContent.ts.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: manifestPath, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`Pants/tattoos card drop failed: ${error.message}`, {
    status: 'failed',
    currentStep: 'Pants/tattoos generation failed.',
    nextAction: 'Inspect script output and retry after fixing prompt or API issue.',
  });
  console.error(error);
  process.exit(1);
});
