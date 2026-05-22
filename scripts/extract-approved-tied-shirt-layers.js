require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = '/Users/anthonylamentola/glowup-game';
const REPLICATE_TOKEN = process.env.REPLICATE_TOKEN || process.env.EXPO_PUBLIC_REPLICATE_TOKEN;
const REPLICATE_KONTEXT_URL = 'https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions';
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-fitted-tied-shirt-approval-sheet-2026-05-20';
const TRYON_DIR = path.join(ROOT, 'tmp/studio-tied-shirt-approval');
const RAW_DIR = path.join(ROOT, 'tmp/studio-tied-shirt-extraction/raw');
const OUT_DIR = path.join(ROOT, 'assets/studio/fitted-layers/body-01/pose-01/approved/tied-shirts');
const QA_DIR = path.join(ROOT, 'tmp/studio-tied-shirt-extraction');
const LUCY_BASE = path.join(ROOT, 'assets/studio/mannequins/lucy-pose-01-realistic-retouch-v1.png');

const ITEMS = [
  ['fit-rose-floral-tie-top', 'Rose Floral Tie Top'],
  ['fit-washed-denim-tie-top', 'Washed Denim Tie Top'],
  ['variant-black-satin-tied-shirt', 'Black Satin Tied Shirt'],
  ['fit-cream-pearl-snap-tie-top', 'Cream Pearl Snap Tie Top'],
  ['fit-rhinestone-white-tie-top', 'Rhinestone White Tie Top'],
  ['fit-turquoise-tie-top', 'Turquoise Tie Top'],
].map(([id, name]) => ({
  id,
  name,
  tryon: path.join(TRYON_DIR, `${id}-tryon.png`),
  raw: path.join(RAW_DIR, `${id}-raw.png`),
  layer: path.join(OUT_DIR, `${id}.png`),
}));

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function updateJob(note, fields = {}) {
  const data = readJson(JOBS_PATH, { version: 1, jobs: {} });
  const now = new Date().toISOString();
  const job = data.jobs[JOB_ID] || { id: JOB_ID, cwd: ROOT, history: [], createdAt: now };
  Object.assign(job, fields, { updatedAt: now });
  job.history = Array.isArray(job.history) ? job.history : [];
  if (note) job.history.push({ at: now, event: fields.status || 'progress', note });
  data.jobs[JOB_ID] = job;
  writeJson(JOBS_PATH, data);
}

function dataUri(file) {
  return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
}

async function download(url, outPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed ${response.status}`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(await response.arrayBuffer()));
}

async function createPrediction(item) {
  const prompt = [
    `Create a production transparent-game-layer source for ${item.name}.`,
    'Input image is an approved full-body try-on of Lucy wearing the shirt.',
    'Output ONLY the shirt garment from the input image. Remove Lucy completely: no face, no hair, no skin, no hands, no shorts, no boots, no jewelry, no background.',
    'Keep the shirt at the exact same size, body location, sleeve angle, shoulder angle, collar position, and knot position as in the input image.',
    'Do not flatten it into a product photo. Do not center it as a catalog garment. It must stay positioned as a wearable layer on a full-body 9:16 canvas.',
    'The garment must be complete and opaque: both sleeves, both cuffs, collar, front panels, fabric knot, buttons, trim, print, shine, and seams intact.',
    'No missing halves, no erased areas, no checkerboard, no shadows, no labels, no text, no body parts.',
    'Background must be perfectly flat solid #00ff00 chroma-key green only, one uniform color.',
  ].join(' ');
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
        input_image: dataUri(item.tryon),
        aspect_ratio: '9:16',
        output_format: 'png',
        safety_tolerance: 2,
        prompt_upsampling: false,
      },
    }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${item.id}: Replicate ${response.status}: ${text.slice(0, 1000)}`);
  return { prediction: JSON.parse(text), prompt };
}

async function poll(prediction) {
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
    if (!current?.urls?.get) throw new Error('Replicate did not return polling URL');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const response = await fetch(current.urls.get, { headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` } });
    const text = await response.text();
    if (!response.ok) throw new Error(`Replicate poll ${response.status}: ${text.slice(0, 1000)}`);
    current = JSON.parse(text);
  }
  throw new Error('Replicate timed out');
}

async function removeGreen(input, output) {
  const width = 908;
  const height = 1732;
  const { data, info } = await sharp(input)
    .resize(width, height, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const greenScore = g - Math.max(r, b);
    if (greenScore > 45 && g > 120) data[i + 3] = 0;
    else if (greenScore > 15 && g > 100) data[i + 3] = Math.min(data[i + 3], Math.max(0, 255 - greenScore * 5));
    else data[i + 3] = 255;
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await sharp(data, { raw: info }).png().toFile(output);
}

async function generateLayer(item) {
  if (fs.existsSync(item.layer) && process.env.FORCE_TIED_SHIRT_EXTRACT !== '1') return item;
  const { prediction, prompt } = await createPrediction(item);
  const url = await poll(prediction);
  await download(url, item.raw);
  await removeGreen(item.raw, item.layer);
  writeJson(path.join(QA_DIR, `${item.id}.json`), {
    generatedAt: new Date().toISOString(),
    item,
    prompt,
    predictionId: prediction.id || null,
  });
  return item;
}

function labelSvg(width, height, text) {
  const safe = text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
  const fontSize = text.length > 25 ? 21 : 24;
  return Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" rx="18" fill="#160f0b"/>
      <text x="18" y="43" fill="#f4d66f" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700">${safe}</text>
    </svg>
  `);
}

async function buildQaSheet(items) {
  const tileW = 320;
  const imgH = 610;
  const labelH = 64;
  const gap = 18;
  const sheetW = tileW * 3 + gap * 4;
  const sheetH = (imgH + labelH) * 2 + gap * 3;
  const base = await sharp(LUCY_BASE).resize(tileW, imgH, { fit: 'contain', background: '#f7dfbd' }).png().toBuffer();
  const composites = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const x = gap + (i % 3) * (tileW + gap);
    const y = gap + Math.floor(i / 3) * (imgH + labelH + gap);
    const layer = await sharp(item.layer).resize(tileW, imgH, { fit: 'contain' }).png().toBuffer();
    composites.push({ input: base, left: x, top: y });
    composites.push({ input: layer, left: x, top: y });
    composites.push({ input: labelSvg(tileW, labelH, item.name), left: x, top: y + imgH });
  }
  const out = path.join(QA_DIR, 'tied-shirt-layer-overlay-qa.png');
  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: '#2a1710',
    },
  }).composite(composites).png().toFile(out);
  return out;
}

async function main() {
  if (!REPLICATE_TOKEN) throw new Error('Missing REPLICATE_TOKEN in .env.local');
  for (const item of ITEMS) {
    if (!fs.existsSync(item.tryon)) throw new Error(`Missing approved try-on: ${item.tryon}`);
  }
  updateJob('Extracting transparent tied-shirt layers from approved try-ons.', {
    status: 'in_progress',
    currentStep: 'Extracting transparent tied-shirt layers from approved try-ons.',
  });
  const done = [];
  for (const item of ITEMS) {
    console.log(`extract ${item.id}`);
    done.push(await generateLayer(item));
  }
  const sheet = await buildQaSheet(done);
  updateJob('Transparent tied-shirt extraction sheet generated; waiting for overlay QA before live wiring.', {
    status: 'waiting_for_review',
    currentStep: 'Waiting for review of extracted tied-shirt overlay QA sheet.',
    lastCompletedStep: 'Generated extracted transparent tied-shirt layers and overlay QA sheet.',
    nextAction: 'Approve overlay QA, then wire approved layers into App.tsx.',
  });
  console.log(sheet);
}

main().catch(error => {
  updateJob(`Tied-shirt layer extraction blocked: ${error.message}`, {
    status: 'blocked',
    currentStep: 'Extraction failed before overlay QA could be completed.',
    nextAction: 'Adjust extraction prompt/provider or use manual masking from approved try-ons.',
  });
  console.error(error);
  process.exit(1);
});
