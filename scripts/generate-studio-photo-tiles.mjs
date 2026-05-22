import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const appFile = path.join(root, 'App.tsx');
const outDir = path.join(root, 'assets/studio/product-cutouts/photo-tiles');
const proxyUrl = process.env.IMAGE_PROXY_URL || 'http://localhost:8098/generate';
const concurrency = Number(process.env.PHOTO_TILE_CONCURRENCY || 2);
const force = process.env.FORCE_PHOTO_TILES === '1';
const providerMode = process.env.PHOTO_TILE_PROVIDER || 'auto';
const targetIds = new Set((process.env.PHOTO_TILE_IDS || '').split(',').map(id => id.trim()).filter(Boolean));

function categoryFor(id, name) {
  const text = `${id} ${name}`.toLowerCase();
  if (/pants|jeans|bootcut/.test(text)) return 'pants';
  if (/boot/.test(text)) return 'boots';
  if (/hat/.test(text)) return 'hat';
  if (/aviator|bolo|bow|accessory|bandana/.test(text)) return 'accessory';
  if (/bra|balconette|sport bra/.test(text)) return 'bikini top';
  if (/panty|boyshort|string/.test(text)) return 'bikini bottom';
  if (/set/.test(text)) return 'coordinated swimwear set';
  if (/skirt/.test(text)) return 'mini skirt';
  if (/short|dukes/.test(text)) return 'shorts';
  if (/vest|jacket/.test(text)) return 'jacket or vest';
  if (/tie-top|tied|long sleeve|snap|shirt/.test(text)) return 'tied long-sleeve shirt';
  if (/top|shirt|cami/.test(text)) return 'top';
  return 'mini dress';
}

function backdropFor(id, name) {
  const text = `${id} ${name}`.toLowerCase();
  if (/denim|jean|dukes/.test(text)) return 'folded blue denim, pale blue satin, warm boutique window light';
  if (/plaid|flannel|ruby|red/.test(text)) return 'red plaid cloth, blush satin, soft western boutique light';
  if (/cow|cowhide/.test(text)) return 'cream cow-print fabric, soft leather trim, warm rodeo boutique lighting';
  if (/black|midnight|moto|velvet/.test(text)) return 'champagne satin with a warm spotlight so black fabric stays visible, premium dark boutique mood';
  if (/white|ivory|cream|lace/.test(text)) return 'ivory lace, pearl satin, cream silk folds, delicate boutique lighting';
  if (/rose|pink/.test(text)) return 'pink satin, rose velvet, soft cosmetic-counter lighting';
  if (/silver|rhinestone|stage/.test(text)) return 'silver satin, rhinestone sparkle, stage dressing-room highlights';
  if (/turquoise/.test(text)) return 'turquoise satin, pale denim, western jewelry sparkle';
  if (/tan|straw|suede/.test(text)) return 'tan suede, straw weave, warm leather atelier background';
  if (/floral/.test(text)) return 'embroidered floral fabric, dark green velvet, warm boutique lighting';
  return 'styled folded satin fabric, boutique product photography lighting';
}

function promptFor(item) {
  const productType = categoryFor(item.id, item.name);
  const backdrop = backdropFor(item.id, item.name);
  const nonSwimwear = productType === 'bikini top' || productType === 'bikini bottom' || productType === 'coordinated swimwear set'
    ? ''
    : 'This is not swimwear, not a bikini, not a bra, not a bikini bottom, not a two-piece set.';
  const strictShape = productType === 'tied long-sleeve shirt'
    ? 'Garment shape lock: it must be a long-sleeve button-front shirt or pearl snap shirt with full sleeves visible, front hem tied in a knot or tied waist. Do not make it a tank top, camisole, sleeveless crop top, dress, vest, jacket, or bikini top.'
    : productType === 'mini dress'
      ? 'Garment shape lock: it must be one complete mini dress with a dress skirt/body. Do not make it a two-piece set, bikini, bra, separate top, romper, vest, or pants.'
      : productType === 'shorts'
        ? 'Garment shape lock: it must be shorts with two leg openings. Do not make it a skirt, pants, dress, or underwear.'
        : productType === 'mini skirt'
          ? 'Garment shape lock: it must be a mini skirt only. Do not make it shorts, pants, dress, or underwear.'
          : productType === 'jacket or vest'
            ? 'Garment shape lock: it must be an outerwear layer, jacket, or vest with arm openings. Do not make it a dress, shirt, or pants.'
            : productType === 'pants'
              ? 'Garment shape lock: it must be one full pair of long bootcut pants or jeans with waistband and two full-length leg openings visible. Do not make it boots, shoes, shorts, underwear, skirt, dress, or a shirt.'
            : '';
  return [
    'Generate one premium mobile game wardrobe product tile image for Cotton Club.',
    `Product: ${item.name}. Product type: ${productType}.`,
    'Show only the product as a realistic boutique catalog photograph, centered and large, not worn by a person.',
    nonSwimwear,
    strictShape,
    `The image must clearly depict a ${productType}, matching the product name exactly.`,
    'The garment must look tangible: real fabric texture, seams, trim, folds, clean silhouette, natural soft shadow.',
    `Background: ${backdrop}.`,
    'Composition should feel like the provided reference: a stylized fashion item tile with its own photographic fabric backdrop and rounded-card editorial polish.',
    'No text, no logos, no UI icons, no watermark, no mannequin, no human body parts, no hanger, no flat vector art, no cartoon illustration.',
    'Wide landscape 16:9 image. The entire product must be visible and centered, filling most of the frame with tasteful padding.',
    'Safe non-explicit fashion catalog product photography.',
  ].join(' ');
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
    .filter(item => !/^template-(pose|hair|color|makeup)/.test(item.id))
    .sort((a, b) => a.id.localeCompare(b.id));
}

async function generate(item) {
  const out = path.join(outDir, `${item.id}.png`);
  if (!force) {
    try {
      await fs.access(out);
      console.log(`skip ${item.id}`);
      return;
    } catch {}
  }
  const body = JSON.stringify({
    prompt: promptFor(item),
    aspectRatio: '16:9',
    resolution: '1k',
    qualityMode: 'cheap',
    providerMode,
  });
  console.log(`generate ${item.id}`);
  const res = await fetch(proxyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.uri) {
    throw new Error(`${item.id}: ${json.error || res.statusText}`);
  }
  const imageRes = await fetch(json.uri);
  if (!imageRes.ok) throw new Error(`${item.id}: download failed ${imageRes.status}`);
  await fs.writeFile(out, Buffer.from(await imageRes.arrayBuffer()));
}

await fs.mkdir(outDir, { recursive: true });
const source = await fs.readFile(appFile, 'utf8');
const items = parseItems(source);
const filteredItems = targetIds.size ? items.filter(item => targetIds.has(item.id)) : items;
console.log(`Photo tile target count: ${filteredItems.length}`);
let index = 0;
const failures = [];
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (index < filteredItems.length) {
    const item = filteredItems[index++];
    try {
      await generate(item);
    } catch (error) {
      console.error(`failed ${item.id}: ${error.message}`);
      failures.push({ item, error: error.message });
    }
  }
}));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
} else {
  console.log('Photo tile generation complete.');
}
