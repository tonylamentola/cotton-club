import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const appFile = path.join(root, 'App.tsx');
const modelPath = path.join(root, 'assets/studio/mannequins/lucy-pose-01-realistic-retouch-v1.png');
const cardDirs = [
  path.join(root, 'assets/studio/product-cutouts/photo-tiles'),
  path.join(root, 'assets/studio/product-cutouts/rebuilt'),
  path.join(root, 'assets/studio/product-cutouts/generated'),
];
const outDir = path.join(root, 'assets/studio/fitted-layers/body-01/pose-01/regenerated');
const tmpDir = path.join(root, 'tmp/studio-fitted-regeneration');
const replicateToken = process.env.REPLICATE_TOKEN || process.env.EXPO_PUBLIC_REPLICATE_TOKEN || readEnv('.env.local').REPLICATE_TOKEN || readEnv('.env.local').EXPO_PUBLIC_REPLICATE_TOKEN;
const kontextUrl = 'https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions';
const concurrency = Number(process.env.FITTED_LAYER_CONCURRENCY || 1);
const force = process.env.FORCE_FITTED_LAYERS === '1';
const reprocessExisting = process.env.REPROCESS_EXISTING_FITTED_LAYERS === '1';
const targetIds = new Set((process.env.FITTED_LAYER_IDS || '').split(',').map(id => id.trim()).filter(Boolean));
const limit = Number(process.env.FITTED_LAYER_LIMIT || 0);

function readEnv(fileName) {
  const file = path.join(root, fileName);
  if (!fsSync.existsSync(file)) return {};
  return Object.fromEntries(
    fsSync.readFileSync(file, 'utf8')
      .split(/\n/)
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#') && line.includes('='))
      .map(line => {
        const i = line.indexOf('=');
        return [line.slice(0, i), line.slice(i + 1)];
      }),
  );
}

function cutFor(id, name) {
  const text = `${id} ${name}`.toLowerCase();
  if (/pants|jeans|bootcut/.test(text)) return 'bootcut pants';
  if (/boot/.test(text)) return 'cowboy boots';
  if (/hat/.test(text)) return 'cowboy hat';
  if (/vest|jacket|moto|fringe/.test(text)) return 'outerwear vest or jacket';
  if (/tie|tied|snap|shirt|cami/.test(text)) return 'tied long-sleeve shirt';
  if (/sport bra/.test(text)) return 'sport bikini top';
  if (/lace bra|balconette|bra/.test(text)) return 'lace bikini top';
  if (/string|panty|boyshort|bikini bottom|bottom/.test(text)) return 'bikini bottom';
  if (/skirt/.test(text)) return 'mini skirt';
  if (/short|dukes/.test(text)) return 'shorts';
  return 'mini dress';
}

function keyColorFor(id, name) {
  const text = `${id} ${name}`.toLowerCase();
  return /green|emerald|mint|turquoise|floral|clover/.test(text) ? '#ff00ff' : '#00ff00';
}

function cardPathFor(id) {
  for (const dir of cardDirs) {
    const file = path.join(dir, `${id}.png`);
    if (fsSync.existsSync(file)) return file;
  }
  return null;
}

function parseItems(source) {
  const start = source.indexOf('const STUDIO_FITTED_OUTERWEAR_TEST_ITEMS');
  const end = source.indexOf('const STUDIO_ALL_WARDROBE_ITEMS');
  const block = source.slice(start, end);
  const items = new Map();
  for (const m of block.matchAll(/id:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'/g)) {
    items.set(m[1], { id: m[1], name: m[2] });
  }
  for (const m of block.matchAll(/\[\s*'([^']+)'\s*,\s*'([^']+)'/g)) {
    items.set(m[1], { id: m[1], name: m[2] });
  }
  return [...items.values()]
    .filter(item => !/^template-/.test(item.id))
    .filter(item => cardPathFor(item.id))
    .filter(item => !targetIds.size || targetIds.has(item.id))
    .slice(0, limit || undefined)
    .sort((a, b) => a.id.localeCompare(b.id));
}

async function dataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.webp' ? 'image/webp' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  const buffer = await fs.readFile(filePath);
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

async function compositeReference(item, cardPath, keyColor) {
  const width = 1500;
  const height = 1732;
  const model = await sharp(modelPath).resize({ width: 720, height, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } }).png().toBuffer();
  const card = await sharp(cardPath).resize({ width: 660, height: 760, fit: 'contain', background: '#20120c' }).png().toBuffer();
  const label = Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#f8ead2"/>
      <rect x="18" y="18" width="706" height="${height - 36}" rx="34" fill="#fff7ea" stroke="#2b160c" stroke-width="4"/>
      <rect x="760" y="58" width="706" height="1110" rx="34" fill="#20120c" stroke="#f2d36b" stroke-width="4"/>
    </svg>`);
  const out = path.join(tmpDir, `${item.id}-reference.png`);
  await fs.mkdir(tmpDir, { recursive: true });
  await sharp(label)
    .composite([
      { input: model, left: 10, top: 0 },
      { input: card, left: 784, top: 180 },
    ])
    .png()
    .toFile(out);
  return out;
}

function escapeXml(text) {
  return text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

function promptFor(item, keyColor) {
  const cut = cutFor(item.id, item.name);
  return [
    `Output a single production game asset: ${item.name}, ${cut}.`,
    `The final image must contain ONLY the clothing garment, not a product card and not a person.`,
    `Use the left reference image only to know Lucy's body scale, pose, and where the garment belongs on the 9:16 canvas.`,
    `Use the right reference image only to copy the garment design, shape, fabric, color, pattern, trim, seams, shine, rhinestones, lace, and silhouette.`,
    `Place the garment in its correct body location on the 9:16 canvas, as if Lucy were invisible.`,
    `Important negative requirements: no text, no title, no logo, no brand name, no UI, no card border, no product photography backdrop, no shadows, no grid, no checkerboard, no hanger, no mannequin, no body, no skin, no face, no hair, no legs, no hands, no feet.`,
    `Background: perfectly flat solid ${keyColor} chroma-key only. The entire background must be exactly one uniform color.`,
    `The garment must be complete, crisp, premium, realistic, opaque, and not cropped or erased.`,
    `Safe non-explicit fashion catalog asset. Bikini top/bottom items are swimwear garment pieces only.`,
  ].join(' ');
}

async function createPrediction(prompt, referencePath) {
  const body = JSON.stringify({
    input: {
      prompt,
      input_image: await dataUri(referencePath),
      aspect_ratio: '9:16',
      output_format: 'png',
      safety_tolerance: 2,
      prompt_upsampling: false,
    },
  });
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(kontextUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${replicateToken}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=5',
      },
      body,
    });
    const text = await response.text();
    let json;
    try { json = JSON.parse(text); } catch { json = null; }
    if (response.ok) return json;
    if (response.status === 429) {
      const retryAfter = Number(json?.retry_after || String(text).match(/retry_after\"?:\s*([0-9]+)/)?.[1] || 12);
      const waitSeconds = Math.max(8, Math.min(30, retryAfter + 3));
      console.log(`rate limited; waiting ${waitSeconds}s before retry ${attempt + 1}/6`);
      await new Promise(resolve => setTimeout(resolve, waitSeconds * 1000));
      continue;
    }
    throw new Error(`Replicate ${response.status}: ${text.slice(0, 400)}`);
  }
  throw new Error('Replicate stayed rate-limited after retries');
}

async function pollPrediction(prediction) {
  let current = prediction;
  for (let attempt = 0; attempt < 80; attempt += 1) {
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
    const response = await fetch(current.urls.get, { headers: { Authorization: `Bearer ${replicateToken}` } });
    const text = await response.text();
    try { current = JSON.parse(text); } catch { throw new Error(`Invalid Replicate poll JSON: ${text.slice(0, 200)}`); }
    if (!response.ok) throw new Error(`Replicate poll ${response.status}: ${text.slice(0, 400)}`);
  }
  throw new Error('Replicate generation timed out');
}

async function download(url, out) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed ${response.status}`);
  await fs.writeFile(out, Buffer.from(await response.arrayBuffer()));
}

function rgbFromHex(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

async function removeChroma(input, output, keyColor, item) {
  const preflight = await sharp(input)
    .resize({ width: 908, height: 1732, fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const sampled = sampleBorderColor(preflight.data, preflight.info.width, preflight.info.height);
  const key = sampled || rgbFromHex(keyColor);
  const resized = await sharp(input)
    .resize({ width: 908, height: 1732, fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = resized;
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;
  let visiblePixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - key.r;
    const dg = data[i + 1] - key.g;
    const db = data[i + 2] - key.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < 92) {
      data[i + 3] = 0;
    } else if (dist < 170) {
      data[i + 3] = Math.min(data[i + 3], Math.round(((dist - 92) / 78) * 255));
    } else {
      data[i + 3] = 255;
    }
  }
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const alpha = data[(y * info.width + x) * 4 + 3];
      if (alpha > 24) {
        visiblePixels += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (!visiblePixels) {
    await sharp(data, { raw: info }).png().toFile(output);
    return 0;
  }
  const pad = 8;
  const crop = {
    left: Math.max(0, minX - pad),
    top: Math.max(0, minY - pad),
    width: Math.min(info.width - 1, maxX + pad) - Math.max(0, minX - pad) + 1,
    height: Math.min(info.height - 1, maxY + pad) - Math.max(0, minY - pad) + 1,
  };
  const cutout = await sharp(data, { raw: info }).extract(crop).png().toBuffer();
  const fitted = await fitCutoutToLucy(cutout, output, item);
  return fitted;
}

function sampleBorderColor(data, width, height) {
  const points = [
    [6, 6],
    [width - 7, 6],
    [6, height - 7],
    [width - 7, height - 7],
    [Math.floor(width / 2), 6],
    [Math.floor(width / 2), height - 7],
  ];
  const samples = points.map(([x, y]) => {
    const i = (y * width + x) * 3;
    return { r: data[i], g: data[i + 1], b: data[i + 2] };
  });
  const avg = samples.reduce((acc, color) => ({
    r: acc.r + color.r / samples.length,
    g: acc.g + color.g / samples.length,
    b: acc.b + color.b / samples.length,
  }), { r: 0, g: 0, b: 0 });
  return { r: Math.round(avg.r), g: Math.round(avg.g), b: Math.round(avg.b) };
}

function targetBoxFor(id, name) {
  const cut = cutFor(id, name);
  if (cut === 'cowboy hat') return { left: 258, top: 235, width: 392, height: 245 };
  if (cut === 'cowboy boots') return { left: 256, top: 1190, width: 402, height: 370 };
  if (cut === 'outerwear vest or jacket') return { left: 262, top: 410, width: 386, height: 505 };
  if (cut === 'tied long-sleeve shirt') return { left: 286, top: 505, width: 338, height: 310 };
  if (cut === 'sport bikini top' || cut === 'lace bikini top') return { left: 322, top: 555, width: 266, height: 190 };
  if (cut === 'bikini bottom') return { left: 326, top: 760, width: 256, height: 188 };
  if (cut === 'mini skirt') return { left: 310, top: 808, width: 296, height: 230 };
  if (cut === 'shorts') return { left: 304, top: 790, width: 310, height: 250 };
  if (cut === 'bootcut pants') return { left: 270, top: 760, width: 370, height: 635 };
  return { left: 270, top: 470, width: 370, height: 620 };
}

async function fitCutoutToLucy(cutout, output, item) {
  const box = targetBoxFor(item.id, item.name);
  const resized = await sharp(cutout)
    .resize({ width: box.width, height: box.height, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();
  const canvas = await sharp({
    create: {
      width: 908,
      height: 1732,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resized, left: box.left, top: box.top }])
    .png()
    .toFile(output);
  return canvas.size ? 0.02 : 0;
}

async function validateLayer(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let visible = 0;
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] > 24) {
        visible += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  const ratio = visible / (info.width * info.height);
  const bounds = visible ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : { x: 0, y: 0, w: 0, h: 0 };
  const ok = ratio > 0.00012 && ratio < 0.34 && bounds.w > 35 && bounds.h > 35;
  return { ok, ratio, bounds };
}

async function generateOne(item) {
  const out = path.join(outDir, `${item.id}.png`);
  if (!force && fsSync.existsSync(out)) {
    console.log(`skip ${item.id}`);
    return { id: item.id, skipped: true };
  }
  const card = cardPathFor(item.id);
  const keyColor = keyColorFor(item.id, item.name);
  const reference = await compositeReference(item, card, keyColor);
  const raw = path.join(tmpDir, `${item.id}-raw.png`);
  if (!reprocessExisting || !fsSync.existsSync(raw)) {
    console.log(`generate ${item.id} (${item.name})`);
    const prediction = await createPrediction(promptFor(item, keyColor), reference);
    const outputUrl = await pollPrediction(prediction);
    await download(outputUrl, raw);
  } else {
    console.log(`reprocess ${item.id} (${item.name})`);
  }
  await fs.mkdir(outDir, { recursive: true });
  await removeChroma(raw, out, keyColor, item);
  const validation = await validateLayer(out);
  if (!validation.ok) {
    await fs.rename(out, out.replace(/\.png$/, '.rejected.png'));
    throw new Error(`validation failed ${JSON.stringify(validation)}`);
  }
  return { id: item.id, validation };
}

if (!replicateToken) {
  throw new Error('Missing REPLICATE_TOKEN / EXPO_PUBLIC_REPLICATE_TOKEN');
}

await fs.mkdir(outDir, { recursive: true });
await fs.mkdir(tmpDir, { recursive: true });
const source = await fs.readFile(appFile, 'utf8');
const items = parseItems(source);
console.log(`Fitted layer target count: ${items.length}`);
const failures = [];
let index = 0;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (index < items.length) {
    const item = items[index++];
    try {
      const result = await generateOne(item);
      console.log(`done ${item.id}`, result.validation || 'skipped');
    } catch (error) {
      console.error(`failed ${item.id}: ${error.message}`);
      failures.push({ id: item.id, name: item.name, error: error.message });
    }
  }
}));

const report = {
  generatedAt: new Date().toISOString(),
  total: items.length,
  failures,
};
await fs.writeFile(path.join(outDir, 'generation-report.json'), JSON.stringify(report, null, 2));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
} else {
  console.log('Fitted layer generation complete.');
}
