const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = '/Users/anthonylamentola/glowup-game';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_ROOT = path.join(ROOT, 'assets/generated/local/item-cards/sports-cotton-drop-2026-05-11');
const DATA_MARKER = 'codex-sports-cotton-drop-2026-05-11';
const ART_MARKER = 'codex-sports-cotton-drop-2026-05-11-art';

const braItems = [
  ['bra-sport-white-ribbed', 'White Ribbed Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'white', 'ribbed', 'cotton', 'jersey'], ['white ribbed cotton sports bra, supportive crop shape, soft jersey texture, clean athletic underwear styling'], 'Sport white +5', { comfort: 4, reputation: 1 }, '#f8f4ef'],
  ['bra-sport-heather-gray-jersey', 'Heather Gray Jersey Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'heather', 'gray', 'grey', 'cotton', 'jersey'], ['heather gray t-shirt jersey sports bra, soft cotton texture, supportive crop shape, casual gym styling'], 'Heather sport +5', { comfort: 5 }, '#9f9b98'],
  ['bra-sport-black-racerback', 'Black Racerback Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'black', 'racerback', 'cotton', 'jersey'], ['black cotton racerback sports bra, clean elastic band, fitted athletic crop, matte jersey texture'], 'Racerback +5', { comfort: 4, fame: 1 }, '#17151a'],
  ['bra-sport-blush-seamless', 'Blush Seamless Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'blush', 'pink', 'seamless', 'cotton'], ['blush pink seamless sports bra, smooth soft cotton knit, wide straps, clean studio styling'], 'Blush fit +5', { comfort: 4, love: 1 }, '#f2a9bd'],
  ['bra-sport-sage-ribbed', 'Sage Ribbed Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'sage', 'green', 'ribbed', 'cotton'], ['sage green ribbed cotton sports bra, soft stretch knit, wide elastic band, yoga studio styling'], 'Sage fit +5', { comfort: 4, reputation: 1 }, '#9fbba1'],
  ['bra-sport-sky-varsity', 'Sky Varsity Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'sky blue', 'blue', 'varsity', 'stripe'], ['sky blue sports bra with white varsity stripe band, smooth cotton jersey, energetic athletic styling'], 'Varsity sport +5', { comfort: 3, fame: 2 }, '#8fc7ef'],
  ['bra-sport-lilac-yoga', 'Lilac Yoga Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'lilac', 'lavender', 'purple', 'yoga'], ['lilac yoga sports bra, soft matte jersey, scoop neckline, gentle supportive studio fit'], 'Lilac yoga +5', { comfort: 4, love: 1 }, '#c5a7e8'],
  ['bra-sport-red-track', 'Red Track Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'red', 'track', 'athletic'], ['red cotton sports bra with white track-stripe elastic, fitted athletic crop, confident gym styling'], 'Track red +5', { fame: 3, comfort: 2 }, '#d53545'],
  ['bra-sport-navy-longline', 'Navy Longline Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'navy', 'blue', 'longline', 'cotton'], ['navy longline sports bra, matte cotton jersey, supportive underband, polished activewear styling'], 'Navy fit +5', { reputation: 2, comfort: 3 }, '#22345d'],
  ['bra-sport-pink-logo-band', 'Pink Logo Band Sports Bra', 'bra', 'Heather Cotton Sport Drop', ['bra', 'sports bra', 'sport', 'pink', 'logo band', 'cotton'], ['hot pink cotton sports bra with tonal boutique logo elastic band, supportive crop shape, playful gym styling'], 'Logo sport +6', { fame: 4, comfort: 2 }, '#ee4f94'],
  ['bra-strapless-white-smooth', 'White Smooth Strapless Bra', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'white', 'smooth', 'cotton'], ['white smooth strapless bandeau bra, clean seamless cups, soft cotton stretch, no visible straps'], 'White strapless +5', { reputation: 3, comfort: 2 }, '#faf7f3'],
  ['bra-strapless-heather-gray-bandeau', 'Heather Gray Bandeau Bra', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'heather', 'gray', 'grey', 'cotton', 'jersey'], ['heather gray jersey bandeau bra, strapless soft t-shirt material, smooth elastic top edge'], 'Gray bandeau +5', { comfort: 5 }, '#8d8a88'],
  ['bra-strapless-black-satin', 'Black Satin Strapless Bra', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'black', 'satin', 'date night'], ['black satin strapless bra, smooth bandeau silhouette, subtle glossy shine, clean evening styling'], 'Black strapless +6', { fame: 4, love: 2 }, '#161116'],
  ['bra-strapless-blush-ribbed', 'Blush Ribbed Bandeau', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'blush', 'pink', 'ribbed', 'cotton'], ['blush pink ribbed cotton bandeau bra, strapless soft knit, smooth upper edge, cute casual styling'], 'Blush bandeau +5', { comfort: 3, love: 2 }, '#eeb3c4'],
  ['bra-strapless-sky-pinstripe', 'Sky Pinstripe Strapless Bra', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'sky blue', 'blue', 'pinstripe', 'stripe'], ['sky blue strapless bandeau bra with tiny white pinstripes, smooth cotton-satin fabric, polished summer styling'], 'Pinstripe +6', { reputation: 3, fame: 3 }, '#9ed2f2'],
  ['bra-strapless-lavender-soft', 'Lavender Soft Strapless Bra', 'bra', 'Strapless Soft Basics', ['bra', 'strapless', 'bandeau', 'lavender', 'lilac', 'purple', 'cotton'], ['lavender soft cotton strapless bra, gentle bandeau shape, smooth jersey texture, pastel closet styling'], 'Lavender band +5', { love: 3, comfort: 2 }, '#b99add'],
];

const cottonColors = [
  ['white', 'White', '#f8f5ef'],
  ['cream', 'Cream', '#efe4d2'],
  ['heather-gray', 'Heather Gray', '#96918f'],
  ['charcoal', 'Charcoal', '#4a4547'],
  ['black', 'Black', '#17151a'],
  ['blush-pink', 'Blush Pink', '#ebaec0'],
  ['hot-pink', 'Hot Pink', '#ee4f94'],
  ['red', 'Red', '#d93548'],
  ['coral', 'Coral', '#ff7b6f'],
  ['peach', 'Peach', '#f6b68b'],
  ['butter-yellow', 'Butter Yellow', '#f4d46b'],
  ['mint', 'Mint', '#a9dcb9'],
  ['sage', 'Sage', '#9eb494'],
  ['sky-blue', 'Sky Blue', '#92c9ed'],
  ['navy', 'Navy', '#23345d'],
  ['lavender', 'Lavender', '#bea2e2'],
  ['purple', 'Purple', '#8151a8'],
  ['cocoa', 'Cocoa', '#7a5546'],
];

const pantyItems = cottonColors.map(([slug, label, color]) => [
  `panty-cotton-thong-${slug}-jersey`,
  `${label} Jersey Cotton Thong`,
  'panty',
  'Heather Cotton Thong Wall',
  ['panty', 'panties', 'thong', 'cotton', 'jersey', 'heather', slug.replace('-', ' '), label.toLowerCase()],
  [`${label.toLowerCase()} heather t-shirt jersey cotton thong, soft matte fabric, narrow back coverage, clean elastic waistband, everyday comfortable thong styling`],
  `${label} thong +5`,
  { comfort: 4, love: 1 },
  color,
]);

const items = [...braItems, ...pantyItems];

function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function safeId(value) {
  return value.replace(/[^a-z0-9-]/gi, '-');
}

function groupFor(item) {
  return item[2] === 'bra' ? 'bras' : 'panties';
}

function darker(hex, amount = 0.4) {
  const n = hex.replace('#', '');
  const parts = [n.slice(0, 2), n.slice(2, 4), n.slice(4, 6)].map(v => Math.max(0, Math.round(parseInt(v, 16) * amount)));
  return `#${parts.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

function lighter(hex, amount = 0.55) {
  const n = hex.replace('#', '');
  const parts = [n.slice(0, 2), n.slice(2, 4), n.slice(4, 6)].map(v => Math.min(255, Math.round(parseInt(v, 16) + (255 - parseInt(v, 16)) * amount)));
  return `#${parts.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

function textureMarks(color, light, dark) {
  return Array.from({ length: 64 }, (_, i) => {
    const x = 70 + ((i * 97) % 630);
    const y = 110 + ((i * 131) % 760);
    const len = 18 + ((i * 7) % 28);
    const stroke = i % 2 ? light : dark;
    return `<path d="M${x} ${y} l${len} ${i % 3 === 0 ? 2 : -2}" stroke="${stroke}" stroke-width="2" opacity=".22" stroke-linecap="round"/>`;
  }).join('');
}

function defs(id, color, accent, light, dark) {
  return `
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff4fa"/>
      <stop offset=".48" stop-color="#ffe1ee"/>
      <stop offset="1" stop-color="#f6c5db"/>
    </linearGradient>
    <pattern id="jersey-${id}" width="52" height="52" patternUnits="userSpaceOnUse">
      <rect width="52" height="52" fill="${color}"/>
      <path d="M0 10 H52 M0 28 H52 M0 46 H52" stroke="${light}" stroke-width="2" opacity=".35"/>
      <path d="M8 0 V52 M30 0 V52" stroke="${dark}" stroke-width="1.5" opacity=".18"/>
    </pattern>
    <filter id="shadow-${id}" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#5d1f43" flood-opacity=".28"/>
    </filter>`;
}

function braSvg(id, color, accent, light, dark, strapless) {
  if (strapless) {
    return `
      <path d="M196 386 C232 314 536 314 572 386 L536 486 C472 516 296 516 232 486 Z" fill="url(#jersey-${id})" stroke="${dark}" stroke-width="12"/>
      <path d="M218 386 C290 414 478 414 550 386" fill="none" stroke="${light}" stroke-width="8" opacity=".65"/>
      <rect x="230" y="342" width="308" height="38" rx="19" fill="${accent}" opacity=".88"/>
      <rect x="246" y="478" width="276" height="34" rx="17" fill="${accent}" opacity=".72"/>`;
  }
  return `
    <path d="M270 252 L210 380 C196 448 232 526 312 520 L384 438 L456 520 C536 526 572 448 558 380 L498 252" fill="url(#jersey-${id})" stroke="${dark}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M270 252 C286 214 334 200 384 228 C434 200 482 214 498 252" fill="none" stroke="${accent}" stroke-width="20" stroke-linecap="round"/>
    <rect x="224" y="510" width="320" height="42" rx="21" fill="${accent}" opacity=".9"/>
    <path d="M308 314 C326 362 356 394 384 438 C412 394 442 362 460 314" fill="none" stroke="${light}" stroke-width="8" opacity=".62"/>`;
}

function pantySvg(id, color, accent, light, dark) {
  return `
    <path d="M222 330 C296 370 472 370 546 330 L500 460 C448 444 322 444 270 460 Z" fill="url(#jersey-${id})" stroke="${dark}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M270 460 C316 548 452 548 500 460" fill="none" stroke="${dark}" stroke-width="12"/>
    <path d="M222 330 L150 386 M546 330 L618 386" stroke="${accent}" stroke-width="18" stroke-linecap="round"/>
    <path d="M256 354 C324 386 444 386 512 354" fill="none" stroke="${light}" stroke-width="8" opacity=".65"/>
    <circle cx="384" cy="372" r="12" fill="${accent}" opacity=".95"/>`;
}

function svgFor(item) {
  const [id, name, slot, collection, tags, , , , color] = item;
  const safe = safeId(id);
  const accent = tags.includes('gray') || tags.includes('grey') || tags.includes('black') || tags.includes('charcoal') ? '#f8cfe1' : '#b14a80';
  const light = lighter(color, 0.62);
  const dark = tags.includes('black') || tags.includes('navy') || tags.includes('charcoal') ? '#f6d49c' : darker(color, 0.45);
  const strapless = tags.includes('strapless') || tags.includes('bandeau');
  const main = slot === 'bra'
    ? braSvg(safe, color, accent, light, dark, strapless)
    : pantySvg(safe, color, accent, light, dark);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1024" viewBox="0 0 768 1024">
    <defs>${defs(safe, color, accent, light, dark)}</defs>
    <rect width="768" height="1024" fill="url(#bg-${safe})"/>
    <rect x="36" y="36" width="696" height="952" rx="46" fill="#fff7fb" opacity=".84"/>
    <rect x="50" y="50" width="668" height="924" rx="38" fill="none" stroke="#ff88b8" stroke-width="10" stroke-dasharray="18 14" opacity=".8"/>
    ${textureMarks(color, light, dark)}
    <rect x="112" y="132" width="544" height="590" rx="44" fill="#fff0f7" stroke="#ffc1d9" stroke-width="5"/>
    <g filter="url(#shadow-${safe})">${main}</g>
    <text x="384" y="808" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="34" font-weight="900" fill="#8b2e62">${escapeXml(slot.toUpperCase())}</text>
    <text x="384" y="856" text-anchor="middle" font-family="Arial, sans-serif" font-size="23" font-weight="900" fill="#b14a80">${escapeXml(name)}</text>
    <text x="384" y="900" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="800" letter-spacing="3" fill="#b7773b">${escapeXml(collection.toUpperCase())}</text>
  </svg>`;
}

function writeCard(item) {
  const id = item[0];
  const group = groupFor(item);
  const dir = path.join(OUT_ROOT, group);
  fs.mkdirSync(dir, { recursive: true });
  const svgPath = path.join(dir, `${id}.svg`);
  const pngPath = path.join(dir, `${id}.png`);
  fs.writeFileSync(svgPath, svgFor(item));
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', svgPath, '--out', pngPath], { stdio: 'ignore' });
  return { id, group, relPath: path.relative(ROOT, pngPath) };
}

function jsValue(value) {
  return JSON.stringify(value);
}

function itemLine(item) {
  const [id, name, slot, collection, tags, addPrompt, boostLabel, boosts] = item;
  return `  quickClosetItem(${jsValue(id)}, ${jsValue(name)}, ${jsValue(slot)}, ${jsValue(collection)}, ${jsValue(tags)}, ${jsValue(addPrompt)}, ${jsValue(boostLabel)}, ${JSON.stringify(boosts)}),`;
}

function artLine(asset) {
  return `  ${jsValue(asset.id)}: require(${jsValue('./' + asset.relPath.replace(/\\/g, '/'))}) as ImageSourcePropType,`;
}

function replaceBlock(text, marker, block, indent = '  ') {
  const start = `${indent}// <${marker}>`;
  const end = `${indent}// </${marker}>`;
  const next = `${start}\n${block}\n${end}`;
  if (text.includes(start) && text.includes(end)) {
    const re = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    return text.replace(re, next);
  }
  return text;
}

function insertDataBlock() {
  const block = items.map(itemLine).join('\n');
  let text = fs.readFileSync(DATA_PATH, 'utf8');
  const marked = replaceBlock(text, DATA_MARKER, block);
  if (marked !== text) {
    fs.writeFileSync(DATA_PATH, marked);
    return;
  }
  const needle = '];\n\nexport const GLOW_ITEMS';
  text = text.replace(needle, `  // <${DATA_MARKER}>\n${block}\n  // </${DATA_MARKER}>\n${needle}`);
  fs.writeFileSync(DATA_PATH, text);
}

function insertArtBlock(assets) {
  const block = assets.map(artLine).join('\n');
  let text = fs.readFileSync(APP_PATH, 'utf8');
  const marked = replaceBlock(text, ART_MARKER, block);
  if (marked !== text) {
    fs.writeFileSync(APP_PATH, marked);
    return;
  }
  const needle = '};\n\n// ─── Constants';
  text = text.replace(needle, `  // <${ART_MARKER}>\n${block}\n  // </${ART_MARKER}>\n${needle}`);
  fs.writeFileSync(APP_PATH, text);
}

function updateCatalog(assets) {
  let catalog = { version: 1, assets: [], sets: {} };
  try {
    catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  } catch {}
  catalog.assets = catalog.assets || [];
  catalog.sets = catalog.sets || {};
  for (const item of items) {
    const asset = assets.find(a => a.id === item[0]);
    const record = {
      id: item[0],
      title: `${item[1]} Style Card`,
      kind: `sports-cotton-drop-${asset.group}`,
      setId: item[3].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      setName: item[3],
      slot: item[2],
      tags: item[4],
      signatureDetails: item[5],
      generator: 'local-svg-sips',
      useInGame: true,
      path: asset.relPath,
    };
    const idx = catalog.assets.findIndex(a => a.id === record.id);
    if (idx >= 0) catalog.assets[idx] = { ...catalog.assets[idx], ...record };
    else catalog.assets.push(record);
    catalog.sets[record.setId] = catalog.sets[record.setId] || { id: record.setId, name: item[3], items: [] };
    if (!catalog.sets[record.setId].items.includes(record.id)) catalog.sets[record.setId].items.push(record.id);
  }
  catalog.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(CATALOG_PATH), { recursive: true });
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n');
}

function main() {
  const assets = items.map(writeCard);
  insertDataBlock();
  insertArtBlock(assets);
  updateCatalog(assets);
  fs.mkdirSync(path.join(OUT_ROOT, 'meta'), { recursive: true });
  fs.writeFileSync(path.join(OUT_ROOT, 'meta/manifest.json'), JSON.stringify({ generatedAt: new Date().toISOString(), count: items.length, assets }, null, 2) + '\n');
  console.log(JSON.stringify({ count: items.length, outRoot: OUT_ROOT }, null, 2));
}

main();
