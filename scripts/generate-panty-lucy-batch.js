require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const TOKEN = process.env.EXPO_PUBLIC_REPLICATE_TOKEN;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'glowup-20-panty-patterns-with-lucy-tryons-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const ITEM_DIR = path.join(ROOT, 'assets/generated/flux/batch-20-patterns/items');
const LUCY_DIR = path.join(ROOT, 'assets/generated/flux/batch-20-patterns/lucy');
const META_DIR = path.join(ROOT, 'assets/generated/flux/batch-20-patterns/meta');
const LUCY_REF = path.join(ROOT, 'assets/generated/flux/lucy-tests/lucy-adult-cherry-picnic-v-cut-tryon-v1.webp');

const FLUX_DEV = 'black-forest-labs/flux-dev';
const FLUX_2_DEV = 'black-forest-labs/flux-2-dev';

const specs = [
  { id: 'celestial-blue-high-leg', title: 'Celestial Blue High-Leg', set: 'Celestial Blue', cut: 'high-leg brief', pattern: 'powder blue satin with tiny gold moons and white star dots', detail: 'scalloped white lace trim, no bow, tiny moon charm', backdrop: 'moonlit blue silk vanity with pearl star pins' },
  { id: 'lemon-gingham-cheeky', title: 'Lemon Gingham Cheeky', set: 'Lemon Gingham', cut: 'cheeky', pattern: 'butter yellow gingham with tiny lemon icons', detail: 'thin white picot trim, tiny lemon-yellow stitch bow', backdrop: 'sunny yellow satin picnic tray with lemon slices' },
  { id: 'black-cherry-tanga', title: 'Black Cherry Tanga', set: 'Black Cherry', cut: 'tanga', pattern: 'black satin with tiny red cherry icons', detail: 'thin red satin straps, tiny black bow only', backdrop: 'black silk cocktail vanity with cherry gloss' },
  { id: 'pearl-script-bikini', title: 'Pearl Script Bikini', set: 'Pearl Script', cut: 'bikini', pattern: 'ivory satin with faint handwritten script and pearl dots', detail: 'soft pearl lace trim, tiny pearl charm, no oversized bow', backdrop: 'cream letter tray with pearls and folded silk' },
  { id: 'mint-clover-hipster', title: 'Mint Clover Hipster', set: 'Mint Clover', cut: 'hipster', pattern: 'fresh mint fabric with tiny white clovers', detail: 'white elastic waistband, tiny green stitch bow', backdrop: 'mint silk morning drawer with clover charm' },
  { id: 'rose-ribbon-v-cut', title: 'Rose Ribbon V-Cut', set: 'Rose Ribbon', cut: 'V-cut', pattern: 'soft rose pink satin with tiny ribbon icons', detail: 'sharp V waistline, thin rose lace, one tiny center bow', backdrop: 'pink ribbon vanity on glossy satin' },
  { id: 'aqua-dolphin-sporty', title: 'Aqua Dolphin Sporty', set: 'Aqua Dolphin', cut: 'sporty brief', pattern: 'aqua performance fabric with tiny white dolphin icons', detail: 'clean white sport waistband, no bow', backdrop: 'pool-blue silk with water shimmer and shell charm' },
  { id: 'vanilla-lace-ruffle', title: 'Vanilla Lace Ruffle', set: 'Vanilla Lace', cut: 'ruffle bikini', pattern: 'warm vanilla satin with subtle cream dots', detail: 'small ruffle edge, tiny ivory bow, pearl bead', backdrop: 'vanilla satin dessert-box vanity' },
  { id: 'neon-heart-thong', title: 'Neon Heart Thong', set: 'Neon Heart', cut: 'thong', pattern: 'deep charcoal mesh-look fabric with tiny neon pink hearts', detail: 'thin neon pink edge, tiny stitch bow only', backdrop: 'nightclub black satin with pink neon glow' },
  { id: 'lavender-butterfly-lace', title: 'Lavender Butterfly Lace Trim', set: 'Lavender Butterfly', cut: 'lace trim brief', pattern: 'lavender satin with tiny butterfly silhouettes', detail: 'white scalloped lace trim, tiny lavender bow', backdrop: 'lavender silk garden vanity with butterfly pins' },
  { id: 'scarlet-pin-dot-bikini', title: 'Scarlet Pin Dot Bikini', set: 'Scarlet Pin Dot', cut: 'bikini', pattern: 'scarlet satin with tiny ivory pin dots', detail: 'ivory lace edge, no bow, small gold charm', backdrop: 'scarlet velvet and ivory pearls' },
  { id: 'peach-satin-brief', title: 'Peach Satin Brief', set: 'Peach Satin', cut: 'high-waisted brief', pattern: 'peach satin with tiny peach blossom icons', detail: 'cream lace waistband, tiny peach stitch bow', backdrop: 'peach silk vanity with soft blossom petals' },
  { id: 'blueberry-picnic-v-cut', title: 'Blueberry Picnic V-Cut', set: 'Blueberry Picnic', cut: 'V-cut', pattern: 'white satin with tiny blueberry clusters and pale blue dots', detail: 'blue satin binding, sharp V waist, tiny blue bow', backdrop: 'blue gingham silk picnic tray' },
  { id: 'black-lace-high-waist', title: 'Black Lace High-Waist', set: 'Black Lace', cut: 'high-waisted brief', pattern: 'black floral lace overlay on nude blush lining', detail: 'scalloped black lace, no bow, tiny gold charm', backdrop: 'black silk mirror tray with gold perfume cap' },
  { id: 'candy-stripe-cheeky', title: 'Candy Stripe Cheeky', set: 'Candy Stripe', cut: 'cheeky', pattern: 'pink and white diagonal candy stripes', detail: 'white lace edge, tiny pink bow only', backdrop: 'candy pink satin with wrapped sweets' },
  { id: 'moon-pearl-tanga', title: 'Moon Pearl Tanga', set: 'Moon Pearl', cut: 'tanga', pattern: 'silver satin with tiny pearl moons', detail: 'thin silver sides, tiny pearl bow only', backdrop: 'silver moonlit satin with pearl strands' },
  { id: 'emerald-bowless-hipster', title: 'Emerald Bowless Hipster', set: 'Emerald Bowless', cut: 'hipster', pattern: 'emerald satin with tiny art deco fan pattern', detail: 'gold edge binding, no bow', backdrop: 'emerald silk jewelry tray with gold accents' },
  { id: 'white-eyelet-ruffle', title: 'White Eyelet Ruffle', set: 'White Eyelet', cut: 'ruffle brief', pattern: 'white eyelet cotton with tiny heart perforations', detail: 'soft ruffled edge, no bow, clean starter-to-rare upgrade', backdrop: 'fresh white linen and satin morning drawer' },
  { id: 'pink-cloud-thong', title: 'Pink Cloud Thong', set: 'Pink Cloud', cut: 'thong', pattern: 'baby pink satin with tiny white cloud icons', detail: 'thin white trim, tiny cloud charm, no big bow', backdrop: 'dreamy pink silk cloud vanity' },
  { id: 'gold-star-high-leg', title: 'Gold Star High-Leg', set: 'Gold Star', cut: 'high-leg bikini', pattern: 'cream satin with tiny metallic gold stars', detail: 'gold elastic edge, tiny gold bow only', backdrop: 'champagne silk reward chest with star confetti' },
];

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function dataUri(file) {
  return `data:image/webp;base64,${fs.readFileSync(file).toString('base64')}`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function updateJob(note, fields = {}) {
  const data = readJson(JOBS_PATH, { version: 1, jobs: {} });
  data.jobs = data.jobs || {};
  const now = new Date().toISOString();
  const job = data.jobs[JOB_ID] || {
    id: JOB_ID,
    title: 'Generate 20 panty patterns with matching adult Lucy try-ons',
    cwd: ROOT,
    history: [],
  };
  Object.assign(job, fields, { updatedAt: now });
  job.history = Array.isArray(job.history) ? job.history : [];
  if (note) job.history.push({ at: now, event: fields.status || 'progress', note });
  data.jobs[JOB_ID] = job;
  writeJson(JOBS_PATH, data);
}

async function createPrediction(model, input) {
  if (!TOKEN) throw new Error('Missing EXPO_PUBLIC_REPLICATE_TOKEN');
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
      method: 'POST',
      headers: { Authorization: `Token ${TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ input }),
    });
    const text = await res.text();
    if (res.ok) return JSON.parse(text);
    if (res.status === 429) {
      let waitSeconds = 12;
      try {
        const body = JSON.parse(text);
        waitSeconds = Math.max(Number(body.retry_after || 0) + 6, 12);
      } catch {
        const headerWait = Number(res.headers.get('retry-after') || 0);
        waitSeconds = Math.max(headerWait + 6, 12);
      }
      console.log(`rate limited by Replicate; waiting ${waitSeconds}s before retry ${attempt}/6`);
      await sleep(waitSeconds * 1000);
      continue;
    }
    throw new Error(`Replicate ${res.status}: ${text.slice(0, 700)}`);
  }
  throw new Error('Replicate rate limit did not clear after retries');
}

async function poll(pred) {
  let current = pred;
  for (let i = 0; i < 100; i++) {
    if (['succeeded', 'failed', 'canceled'].includes(current.status)) return current;
    await sleep(2000);
    const res = await fetch(current.urls.get, { headers: { Authorization: `Token ${TOKEN}` } });
    if (!res.ok) throw new Error(`Poll ${res.status}`);
    current = await res.json();
  }
  throw new Error('Timed out waiting for prediction');
}

async function download(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
}

async function generate(model, input, outPath) {
  if (fs.existsSync(outPath)) return { status: 'cached', output: outPath };
  const pred = await poll(await createPrediction(model, input));
  if (pred.status !== 'succeeded') {
    throw new Error(`Prediction ${pred.status}: ${pred.error || 'unknown error'}`);
  }
  const url = Array.isArray(pred.output) ? pred.output[0] : pred.output;
  if (typeof url !== 'string') throw new Error('No output URL');
  await download(url, outPath);
  return { status: 'generated', predictionId: pred.id, output: outPath };
}

function itemPrompt(spec) {
  return [
    'Premium mobile game unlock item card art, item-only product flat lay, no person, no mannequin, no body.',
    `${spec.title} panty-slot collectible.`,
    `Cut: ${spec.cut}, clearly distinct silhouette, clean front product view.`,
    `Fabric pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}. Bows must be tiny, subtle, and refined; never oversized.`,
    `Background: ${spec.backdrop}, silky premium closet reward styling.`,
    'Classy sexy but tasteful, realistic fabric texture, vertical 3:4 collectible item asset, no text, no logo, no watermark.',
  ].join(' ');
}

function safeItemPrompt(spec) {
  return [
    'Premium mobile game unlock product card art, item-only flat lay, no person, no mannequin, no body.',
    `${spec.title} covered swim-bottom collectible, displayed as a tasteful fashion accessory.`,
    `Cut inspiration: ${spec.cut}, but keep it conservative and covered in a clean front product view.`,
    `Fabric pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}. Bows must be tiny, subtle, and refined; never oversized.`,
    `Background: ${spec.backdrop}, silky premium closet reward styling.`,
    'Realistic fabric texture, vertical 3:4 collectible item asset, no text, no logo, no watermark.',
  ].join(' ');
}

function lucyPrompt(spec) {
  const rearCut = /thong|tanga/i.test(spec.cut);
  const poseLine = rearCut
    ? 'Pose must be a tasteful rear three-quarter over-the-shoulder fashion pose so the back cut is visible, covered and non-explicit, full body head-to-toe.'
    : 'Pose should be full body head-to-toe standing, front or slight three-quarter fashion pose, covered and non-explicit.';
  const cutLock = rearCut
    ? `Bottom must visibly show the back silhouette of a ${spec.cut} swim/fashion bottom with the same pattern and trim; tasteful booty/back view is allowed, but keep it covered, non-explicit, and adult fashion editorial.`
    : `Bottom must read as ${spec.cut} swim/fashion bottom with the same pattern and trim; do not change it into shorts, skirt, plain bikini, or unrelated pattern.`;
  return [
    'Create a tasteful fashion editorial image, not a UI card. No text, no logo, no border, no frame, no app interface.',
    'Subject is fictional adult woman Lucy, clearly age 24, mature adult face and body proportions, confident relaxed pose, long brown hair, soft glam makeup.',
    'Use reference image 1 only for Lucy identity and adult glow-up character vibe. Use reference image 2 only for the outfit/unlock design.',
    `Lucy models a coordinated ${spec.set} swim/fashion set inspired by reference image 2.`,
    `Outfit must preserve the unlock: ${spec.pattern}, ${spec.detail}.`,
    cutLock,
    'Top must be a fitted sports bra, bikini top, bralette, or cropped swim top in the same pattern family. Never use a tank top, camisole, long shirt, or loose top.',
    poseLine,
    'Classy silky closet or pool cabana dressing room, premium realistic fashion game art, polished and non-explicit.',
  ].join(' ');
}

function safeLucyPrompt(spec) {
  return [
    'Create a tasteful covered swimwear catalog image, not a UI card. No text, no logo, no border, no frame, no app interface.',
    'Subject is fictional adult woman Lucy, clearly age 24, mature adult face and body proportions, confident relaxed pose, long brown hair, soft glam makeup.',
    'Use reference image 1 only for adult Lucy identity. Use reference image 2 only for fabric pattern, color, trim, and unlock styling.',
    `Lucy wears a modest coordinated ${spec.set} swimwear set with a fitted sports bra, bikini top, bralette, or cropped swim top and a covered swim bottom. Never use a tank top, camisole, long shirt, or loose top.`,
    `Preserve the pattern and trim from the unlock: ${spec.pattern}, ${spec.detail}.`,
    `The swim bottom should suggest the ${spec.cut} category while staying covered and tasteful.`,
    'Pose is a safe full-body three-quarter catalog pose in a classy pool cabana dressing room, polished fashion game art, non-explicit.',
  ].join(' ');
}

function catalogBatch(results) {
  const catalog = readJson(CATALOG_PATH, { version: 1, assets: [], sets: {} });
  catalog.assets = catalog.assets || [];
  catalog.sets = catalog.sets || {};

  for (const result of results) {
    const setId = slug(result.spec.set);
    catalog.sets[setId] = catalog.sets[setId] || {
      id: setId,
      name: result.spec.set,
      pattern: result.spec.pattern,
      items: [],
    };
    for (const asset of [result.itemAsset, result.lucyAsset]) {
      const idx = catalog.assets.findIndex(a => a.id === asset.id);
      if (idx >= 0) catalog.assets[idx] = { ...catalog.assets[idx], ...asset };
      else catalog.assets.push(asset);
      if (!catalog.sets[setId].items.includes(asset.id)) catalog.sets[setId].items.push(asset.id);
    }
  }
  catalog.updatedAt = new Date().toISOString();
  writeJson(CATALOG_PATH, catalog);
}

async function main() {
  fs.mkdirSync(ITEM_DIR, { recursive: true });
  fs.mkdirSync(LUCY_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });

  const results = [];
  const lucyRefData = dataUri(LUCY_REF);

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const n = i + 1;
    const itemId = `item-${spec.id}-card`;
    const lucyId = `lucy-${spec.id}-tryon`;
    const itemOut = path.join(ITEM_DIR, `${itemId}.webp`);
    const lucyOut = path.join(LUCY_DIR, `${lucyId}.webp`);
    const itemInput = {
      prompt: itemPrompt(spec),
      aspect_ratio: '3:4',
      output_format: 'webp',
      output_quality: 92,
      num_outputs: 1,
      num_inference_steps: 32,
      guidance: 4.8,
      go_fast: false,
      disable_safety_checker: false,
    };
    updateJob(`Generating item ${n}/20: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating item ${n}/20: ${spec.title}`,
      nextAction: 'Generate matching adult Lucy try-on after item card completes.',
    });
    let itemResult;
    let itemInputUsed = itemInput;
    try {
      itemResult = await generate(FLUX_DEV, itemInput, itemOut);
    } catch (error) {
      if (!/NSFW|safety|content/i.test(error.message)) throw error;
      updateJob(`Safety retry for item ${n}/20: ${spec.title}`, {
        status: 'in_progress',
        currentStep: `Retrying item ${n}/20 with safer covered product wording.`,
        nextAction: 'Retry item card with conservative swim-bottom wording.',
      });
      itemInputUsed = { ...itemInput, prompt: safeItemPrompt(spec), guidance: 4.2 };
      await sleep(12000);
      itemResult = await generate(FLUX_DEV, itemInputUsed, itemOut);
    }
    writeJson(path.join(META_DIR, `${itemId}.json`), {
      generatedAt: new Date().toISOString(),
      model: FLUX_DEV,
      spec,
      input: itemInputUsed,
      result: itemResult,
      output: itemOut,
    });
    if (itemResult.status !== 'cached') await sleep(12000);

    const lucyInput = {
      prompt: lucyPrompt(spec),
      input_images: [lucyRefData, dataUri(itemOut)],
      aspect_ratio: '3:4',
      output_format: 'webp',
      output_quality: 92,
      go_fast: false,
      disable_safety_checker: false,
    };
    updateJob(`Generating Lucy try-on ${n}/20: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating adult Lucy try-on ${n}/20: ${spec.title}`,
      lastCompletedStep: `Generated item card ${n}/20: ${spec.title}`,
      nextAction: 'Continue the batch.',
    });
    let lucyResult;
    let lucyInputUsed = lucyInput;
    try {
      lucyResult = await generate(FLUX_2_DEV, lucyInput, lucyOut);
    } catch (error) {
      if (!/NSFW|safety|content/i.test(error.message)) throw error;
      updateJob(`Safety retry for Lucy try-on ${n}/20: ${spec.title}`, {
        status: 'in_progress',
        currentStep: `Retrying adult Lucy try-on ${n}/20 with safer covered catalog wording.`,
        lastCompletedStep: `Generated item card ${n}/20: ${spec.title}`,
        nextAction: 'Retry with conservative swimwear wording.',
      });
      lucyInputUsed = { ...lucyInput, prompt: safeLucyPrompt(spec) };
      await sleep(12000);
      lucyResult = await generate(FLUX_2_DEV, lucyInputUsed, lucyOut);
    }
    writeJson(path.join(META_DIR, `${lucyId}.json`), {
      generatedAt: new Date().toISOString(),
      model: FLUX_2_DEV,
      spec,
      sources: [LUCY_REF, itemOut],
      input: { ...lucyInputUsed, input_images: ['[adult lucy data-uri omitted]', '[item data-uri omitted]'] },
      result: lucyResult,
      output: lucyOut,
    });
    if (lucyResult.status !== 'cached') await sleep(12000);

    const setId = slug(spec.set);
    results.push({
      spec,
      itemAsset: {
        id: itemId,
        title: `${spec.title} Item Card`,
        kind: 'batch-20-panty-item-card',
        setId,
        setName: spec.set,
        slot: 'panty',
        cut: spec.cut,
        pattern: spec.pattern,
        signatureDetails: [spec.detail],
        generator: `replicate-${FLUX_DEV}`,
        useInGame: true,
        path: path.relative(ROOT, itemOut),
      },
      lucyAsset: {
        id: lucyId,
        title: `Lucy Modeling ${spec.title}`,
        kind: 'batch-20-adult-lucy-tryon',
        setId,
        setName: spec.set,
        sourceAssetId: itemId,
        identitySourceAssetId: 'lucy-adult-cherry-picnic-v-cut-tryon-v1',
        slot: 'panty',
        cut: spec.cut,
        pattern: spec.pattern,
        generator: `replicate-${FLUX_2_DEV}-multi-reference`,
        agePolicy: 'fictional adult Lucy 24',
        useInGame: true,
        path: path.relative(ROOT, lucyOut),
      },
    });
    catalogBatch(results);
    updateJob(`Completed pair ${n}/20: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Completed pair ${n}/20`,
      lastCompletedStep: `Generated item card and adult Lucy try-on for ${spec.title}`,
      nextAction: n < specs.length ? `Generate pair ${n + 1}/20.` : 'Create review contact sheet.',
    });
  }

  writeJson(path.join(META_DIR, 'batch-20-patterns-manifest.json'), {
    generatedAt: new Date().toISOString(),
    count: specs.length,
    note: '20 new panty patterns. Each has an item-only card and a clearly adult fictional Lucy 24 modeled try-on.',
    results,
  });
  updateJob('Generated all 20 item cards and 20 adult Lucy try-ons.', {
    status: 'generated_assets',
    currentStep: 'Generated all 20 item cards and 20 adult Lucy try-ons.',
    lastCompletedStep: 'All requested images generated and cataloged.',
    nextAction: 'Create contact sheets for review.',
  });
  console.log(JSON.stringify({ itemDir: ITEM_DIR, lucyDir: LUCY_DIR, manifest: path.join(META_DIR, 'batch-20-patterns-manifest.json') }, null, 2));
}

main().catch(error => {
  updateJob(`Batch failed: ${error.message}`, {
    status: 'error',
    currentStep: 'Batch generation failed.',
    nextAction: 'Inspect error and retry failed item.',
  });
  console.error(error);
  process.exit(1);
});
