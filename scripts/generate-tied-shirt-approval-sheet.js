require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const REPLICATE_TOKEN = process.env.REPLICATE_TOKEN || process.env.EXPO_PUBLIC_REPLICATE_TOKEN;
const REPLICATE_KONTEXT_URL = 'https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions';
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-fitted-tied-shirt-approval-sheet-2026-05-20';
const OUT_DIR = path.join(ROOT, 'tmp/studio-tied-shirt-approval');
const LUCY_REF = path.join(ROOT, 'assets/studio/fitted/body-01/pose-01/combos/flannel-shorts-boots.png');

const ITEMS = [
  {
    id: 'fit-rose-floral-tie-top',
    name: 'Rose Floral Tie Top',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/fit-rose-floral-tie-top.png'),
    prompt: 'soft blush pink tied long-sleeve shirt with rose floral print, collar, cuffs, and front waist knot',
  },
  {
    id: 'fit-washed-denim-tie-top',
    name: 'Washed Denim Tie Top',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/fit-washed-denim-tie-top.png'),
    prompt: 'light washed denim tied long-sleeve western shirt with collar, chest pockets, seams, white buttons, and front waist knot',
  },
  {
    id: 'variant-black-satin-tied-shirt',
    name: 'Black Satin Tied Shirt',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/variant-black-satin-tied-shirt.png'),
    prompt: 'glossy black satin cropped tied long-sleeve shirt with collar, cuffs, reflected highlights, and a visible fabric front waist knot; not a belt, not a tunic, not tucked in',
  },
  {
    id: 'fit-cream-pearl-snap-tie-top',
    name: 'Cream Pearl Snap Tie Top',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/fit-cream-pearl-snap-tie-top.png'),
    prompt: 'cream pearl-snap western tied long-sleeve shirt with collar, snaps, cuffs, and front waist knot',
  },
  {
    id: 'fit-rhinestone-white-tie-top',
    name: 'Rhinestone White Tie Top',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/fit-rhinestone-white-tie-top.png'),
    prompt: 'white rhinestone tied long-sleeve western shirt with collar, cuffs, tiny sparkle studs, and front waist knot',
  },
  {
    id: 'fit-turquoise-tie-top',
    name: 'Turquoise Tie Top',
    card: path.join(ROOT, 'assets/studio/product-cutouts/photo-tiles/fit-turquoise-tie-top.png'),
    prompt: 'turquoise western tied long-sleeve shirt with collar, cuffs, soft cotton texture, and front waist knot',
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
    title: 'Build tied-shirt fitted approval sheet',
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

function dataUri(file) {
  const ext = path.extname(file).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

async function buildReferencePanel(item) {
  const out = path.join(OUT_DIR, 'references', `${item.id}-reference.png`);
  if (fs.existsSync(out)) return out;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const width = 1500;
  const height = 1732;
  const lucy = await sharp(LUCY_REF)
    .resize({ width: 700, height: 1680, fit: 'contain', background: '#f8ead2' })
    .png()
    .toBuffer();
  const card = await sharp(item.card)
    .resize({ width: 650, height: 520, fit: 'contain', background: '#21130d' })
    .png()
    .toBuffer();
  const chrome = Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#f8ead2"/>
      <rect x="20" y="20" width="710" height="1692" rx="32" fill="#fff4e4" stroke="#2b160c" stroke-width="4"/>
      <rect x="770" y="64" width="700" height="760" rx="32" fill="#21130d" stroke="#f4d66f" stroke-width="4"/>
      <text x="805" y="900" fill="#2b160c" font-family="Arial, sans-serif" font-size="38" font-weight="800">${item.name}</text>
      <text x="805" y="960" fill="#5a3424" font-family="Arial, sans-serif" font-size="28">Reference garment only</text>
    </svg>
  `);
  await sharp(chrome)
    .composite([
      { input: lucy, left: 25, top: 30 },
      { input: card, left: 795, top: 160 },
    ])
    .png()
    .toFile(out);
  return out;
}

async function download(url, outPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed ${response.status}`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(await response.arrayBuffer()));
}

async function createReplicatePrediction(prompt, referencePath) {
  const response = await fetch(REPLICATE_KONTEXT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=5',
    },
    body: JSON.stringify({
      input: {
        prompt,
        input_image: dataUri(referencePath),
        aspect_ratio: '9:16',
        output_format: 'png',
        safety_tolerance: 2,
        prompt_upsampling: false,
      },
    }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Replicate ${response.status}: ${text.slice(0, 1000)}`);
  return JSON.parse(text);
}

async function pollReplicate(prediction) {
  let current = prediction;
  for (let i = 0; i < 90; i += 1) {
    if (current?.status === 'succeeded') {
      const output = Array.isArray(current.output) ? current.output[0] : current.output;
      if (!output) throw new Error('Replicate returned no output image');
      return output;
    }
    if (current?.status === 'failed' || current?.status === 'canceled') {
      throw new Error(`Replicate ${current.status}: ${JSON.stringify(current.error || {})}`);
    }
    if (!current?.urls?.get) throw new Error('Replicate did not return a polling URL');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const response = await fetch(current.urls.get, {
      headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Replicate poll ${response.status}: ${text.slice(0, 1000)}`);
    current = JSON.parse(text);
  }
  throw new Error('Replicate generation timed out');
}

function promptFor(item) {
  return [
    'Create a full-body fashion try-on image for Cotton Club approval, not a product card and not a UI screen.',
    'Image 1 is the identity, body shape, camera angle, exact standing front pose, shorts, and boots reference for fictional adult Lucy, age 24.',
    'Image 2 is only the garment design reference.',
    'Preserve Lucy identity, face, hair silhouette, body proportions, leg stance, arm position, denim shorts, boots, and full-body framing from image 1 as closely as possible.',
    `Replace only the shirt from image 1 with this top: ${item.prompt}.`,
    'Full body must be visible from hair to both boots, with the same approximate scale as image 1.',
    'The shirt must be truly worn on her body: sleeves wrap around both arms, shoulder seams align with shoulders, collar sits at neck, front panels cover the bust naturally, and the knot lands just below the ribcage.',
    'No floating garment, no half-erased fabric, no missing sleeves, no cropped shirt, no transparent holes, no checkerboard, no product-card background.',
    'Keep the denim shorts and boots from image 1 unchanged; the top fit is the only thing being judged.',
    'Simple warm boutique studio background, premium realistic stylized fashion art, crisp fabric texture.',
    'No text, no logo, no watermark, no border.',
  ].join(' ');
}

async function generateWithXai(item, out) {
  if (!XAI_API_KEY) throw new Error('Missing XAI_API_KEY');
  const body = {
    model: 'grok-imagine-image-quality',
    prompt: promptFor(item),
    images: [
      { type: 'image_url', url: dataUri(LUCY_REF) },
      { type: 'image_url', url: dataUri(item.card) },
    ],
    aspect_ratio: '9:16',
  };
  const response = await fetch('https://api.x.ai/v1/images/edits', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${XAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`xAI ${response.status}: ${text.slice(0, 1000)}`);
  const json = JSON.parse(text);
  const url = json?.data?.[0]?.url || json?.url;
  const b64 = json?.data?.[0]?.b64_json || json?.b64_json;
  if (url) await download(url, out);
  else if (b64) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  } else {
    throw new Error('xAI returned no image');
  }
  return { provider: 'xai', body, responseId: json.id || null };
}

async function generateWithReplicate(item, out) {
  if (!REPLICATE_TOKEN) throw new Error('Missing REPLICATE_TOKEN');
  const referencePath = await buildReferencePanel(item);
  const prompt = [
    promptFor(item),
    'The input reference is a split panel: LEFT is Lucy identity/body/pose/framing, RIGHT is the garment design.',
    'Output only the final full-body try-on image of Lucy wearing the garment. Do not include the split panel, labels, product-card border, or reference layout.',
  ].join(' ');
  const prediction = await createReplicatePrediction(prompt, referencePath);
  const url = await pollReplicate(prediction);
  await download(url, out);
  return { provider: 'replicate-kontext', prompt, referencePath, predictionId: prediction.id || null };
}

async function generateOne(item) {
  const out = path.join(OUT_DIR, `${item.id}-tryon.png`);
  const meta = path.join(OUT_DIR, `${item.id}-tryon.json`);
  if (fs.existsSync(out) && process.env.FORCE_TIED_SHIRT_APPROVAL !== '1') {
    return out;
  }
  let generation;
  try {
    generation = await generateWithXai(item, out);
  } catch (error) {
    if (!REPLICATE_TOKEN) throw new Error(`${item.id}: ${error.message}`);
    console.log(`${item.id}: xAI unavailable (${error.message}); trying Replicate Kontext`);
    generation = await generateWithReplicate(item, out);
  }
  writeJson(meta, {
    generatedAt: new Date().toISOString(),
    item,
    generation,
    sources: [LUCY_REF, item.card],
    output: out,
  });
  return out;
}

function labelSvg(width, height, text) {
  const escaped = text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
  const fontSize = text.length > 25 ? 22 : text.length > 20 ? 24 : 28;
  return Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" rx="24" fill="#160f0b"/>
      <text x="22" y="50" fill="#f4d66f" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700">${escaped}</text>
    </svg>
  `);
}

async function buildSheet(paths) {
  const tileW = 360;
  const imgH = 640;
  const labelH = 78;
  const gap = 20;
  const sheetW = tileW * 3 + gap * 4;
  const sheetH = (imgH + labelH) * 2 + gap * 3;
  const composites = [];
  for (let i = 0; i < paths.length; i += 1) {
    const item = ITEMS[i];
    const x = gap + (i % 3) * (tileW + gap);
    const y = gap + Math.floor(i / 3) * (imgH + labelH + gap);
    const image = await sharp(paths[i]).resize(tileW, imgH, { fit: 'cover', position: 'top' }).png().toBuffer();
    composites.push({ input: image, left: x, top: y });
    composites.push({ input: labelSvg(tileW, labelH, item.name), left: x, top: y + imgH });
  }
  const out = path.join(OUT_DIR, 'tied-shirt-approval-sheet.png');
  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: '#2a1710',
    },
  })
    .composite(composites)
    .png()
    .toFile(out);
  return out;
}

async function main() {
  if (!XAI_API_KEY && !REPLICATE_TOKEN) throw new Error('Missing XAI_API_KEY or REPLICATE_TOKEN in .env.local');
  for (const item of ITEMS) {
    if (!fs.existsSync(item.card)) throw new Error(`Missing card reference: ${item.card}`);
  }
  updateJob('Generating six tied-shirt full-body approval try-ons.', {
    status: 'in_progress',
    currentStep: 'Generating six tied-shirt full-body approval try-ons.',
  });
  const outputs = [];
  for (const item of ITEMS) {
    console.log(`generate ${item.id}`);
    outputs.push(await generateOne(item));
  }
  const sheet = await buildSheet(outputs);
  writeJson(path.join(OUT_DIR, 'approval-sheet.json'), {
    generatedAt: new Date().toISOString(),
    lucyReference: LUCY_REF,
    items: ITEMS.map((item, index) => ({ ...item, tryon: outputs[index] })),
    sheet,
  });
  updateJob('Tied-shirt approval sheet generated; waiting for visual review before any live wiring.', {
    status: 'waiting_for_review',
    currentStep: 'Waiting for review of tied-shirt approval sheet.',
    lastCompletedStep: 'Generated six full-body tied-shirt try-ons and contact sheet.',
    nextAction: 'Approve or revise the sheet before extracting/wiring fitted garment layers.',
  });
  console.log(sheet);
}

main().catch(error => {
  updateJob(`Blocked while generating tied-shirt approval sheet: ${error.message}`, {
    status: 'blocked',
    currentStep: 'Generation failed before approval sheet could be completed.',
    nextAction: 'Inspect generator response and retry with adjusted prompt/provider.',
  });
  console.error(error);
  process.exit(1);
});
