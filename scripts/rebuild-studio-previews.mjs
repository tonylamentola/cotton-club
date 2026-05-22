import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const appFile = path.join(root, 'App.tsx');
const outDir = path.join(root, 'assets/studio/product-cutouts/rebuilt');
const fittedGeneratedDir = path.join(root, 'assets/studio/fitted-layers/body-01/pose-01/generated');

const paletteByToken = [
  ['black', { bg: ['#f9e9bd', '#c58b3e', '#1c120e'], glow: '#ffd45c', dark: true }],
  ['midnight', { bg: ['#e7f0ff', '#8398bd', '#101421'], glow: '#bfd7ff', dark: true }],
  ['denim', { bg: ['#e8f5ff', '#7dadcf', '#244d73'], glow: '#d7e9f4' }],
  ['indigo', { bg: ['#d7e9f4', '#557eaa', '#162f4c'], glow: '#cfe8ff', dark: true }],
  ['ruby', { bg: ['#ffe6dd', '#c9465e', '#2f1111'], glow: '#ffd45c', dark: true }],
  ['red', { bg: ['#ffe6dd', '#b9415f', '#351111'], glow: '#ffd45c', dark: true }],
  ['plaid', { bg: ['#ffe6dd', '#b9415f', '#351111'], glow: '#ffd45c', dark: true }],
  ['rose', { bg: ['#fff1f5', '#e8a2b4', '#8d3153'], glow: '#fff4d7' }],
  ['pink', { bg: ['#ffeaf3', '#f08ca9', '#9a2e55'], glow: '#fff4d7' }],
  ['white', { bg: ['#ffffff', '#f0dfc4', '#b97b3a'], glow: '#ffffff' }],
  ['ivory', { bg: ['#ffffff', '#f0dfc4', '#b97b3a'], glow: '#ffffff' }],
  ['cream', { bg: ['#fff7e8', '#e5c79f', '#9c6332'], glow: '#fff4d7' }],
  ['lace', { bg: ['#fff7fb', '#e9d2c6', '#b97b3a'], glow: '#ffffff' }],
  ['cow', { bg: ['#fff9f0', '#e5ded0', '#1a120d'], glow: '#ffd45c' }],
  ['cowhide', { bg: ['#fff9f0', '#d7c3a5', '#24140f'], glow: '#ffd45c' }],
  ['rhinestone', { bg: ['#fffefa', '#f2d36b', '#916716'], glow: '#ffffff' }],
  ['silver', { bg: ['#ffffff', '#c5ced7', '#667582'], glow: '#ffffff' }],
  ['turquoise', { bg: ['#e9ffff', '#51b6c8', '#174753'], glow: '#d9fbff' }],
  ['tan', { bg: ['#ffe1b6', '#b47440', '#4c2918'], glow: '#ffe5c0', dark: true }],
  ['straw', { bg: ['#fff1c6', '#c39248', '#604020'], glow: '#fff4d7' }],
  ['floral', { bg: ['#f5d6b8', '#315d3d', '#152518'], glow: '#ffd45c', dark: true }],
];

function themeFor(id) {
  const token = paletteByToken.find(([needle]) => id.includes(needle));
  return token?.[1] || { bg: ['#fff4d7', '#e5b47a', '#4b3024'], glow: '#ffd45c' };
}

async function cleanedPng(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 96) {
      data[i + 3] = 0;
    } else if (alpha > 196) {
      data[i + 3] = 255;
    } else {
      data[i + 3] = Math.round(((alpha - 96) / 100) * 255);
    }
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

async function alphaBounds(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const meta = { width: info.width, height: info.height };
  let minX = meta.width;
  let minY = meta.height;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < meta.height; y += 1) {
    for (let x = 0; x < meta.width; x += 1) {
      if (data[(y * meta.width + x) * 4 + 3] > 12) {
        found = true;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (!found) return { left: 0, top: 0, width: meta.width, height: meta.height };
  const pad = 8;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(meta.width - 1, maxX + pad);
  const bottom = Math.min(meta.height - 1, maxY + pad);
  return { left, top, width: Math.max(1, right - left + 1), height: Math.max(1, bottom - top + 1) };
}

function svgBackdrop(id, theme, width, height) {
  const [a, b, c] = theme.bg;
  const metallic = id.includes('rhinestone') || id.includes('silver') || id.includes('stage');
  const textile = id.includes('denim') || id.includes('plaid') || id.includes('lace') || id.includes('cow');
  return Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${a}"/>
          <stop offset="0.55" stop-color="${b}"/>
          <stop offset="1" stop-color="${c}"/>
        </linearGradient>
        <radialGradient id="spot" cx="50%" cy="46%" r="60%">
          <stop offset="0" stop-color="#ffffff" stop-opacity="${theme.dark ? 0.26 : 0.46}"/>
          <stop offset="0.58" stop-color="#ffffff" stop-opacity="0.08"/>
          <stop offset="1" stop-color="#000000" stop-opacity="${theme.dark ? 0.36 : 0.12}"/>
        </radialGradient>
        <pattern id="stitch" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <path d="M0 16 H34" stroke="#fff7da" stroke-opacity="${textile ? 0.20 : 0.08}" stroke-width="2" stroke-dasharray="5 8"/>
        </pattern>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="12"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer><feFuncA type="table" tableValues="0 0.13"/></feComponentTransfer>
        </filter>
      </defs>
      <rect width="${width}" height="${height}" rx="34" fill="url(#g)"/>
      <rect width="${width}" height="${height}" rx="34" fill="url(#spot)"/>
      <rect width="${width}" height="${height}" rx="34" fill="url(#stitch)"/>
      <rect width="${width}" height="${height}" rx="34" filter="url(#grain)" opacity="0.32"/>
      <path d="M42 ${height - 50} C160 ${height - 18} 360 ${height - 18} ${width - 44} ${height - 54}" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="4"/>
      ${metallic ? `<g opacity="0.9">
        <circle cx="${width - 82}" cy="58" r="7" fill="#ffffff"/>
        <circle cx="${width - 118}" cy="94" r="4" fill="#fff4d7"/>
        <circle cx="78" cy="76" r="5" fill="#ffffff"/>
      </g>` : ''}
      <rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="28" fill="none" stroke="#fff7da" stroke-opacity="0.54" stroke-width="3"/>
      <rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="22" fill="none" stroke="#20120c" stroke-opacity="0.16" stroke-width="2"/>
    </svg>`);
}

async function sourceFor(file) {
  const id = path.basename(file, '.png');
  const fitted = path.join(fittedGeneratedDir, `${id.replace(/^fit-/, '')}.png`);
  try {
    await fs.access(fitted);
    return fitted;
  } catch {
    return file;
  }
}

function materialFill(id) {
  if (id.includes('cow')) return { base: '#fff8ee', accent: '#2a1710', pattern: 'cow' };
  if (id.includes('plaid') || id.includes('ruby') || id.includes('red-')) return { base: '#b9415f', accent: '#2d1010', pattern: 'plaid' };
  if (id.includes('denim') || id.includes('indigo') || id.includes('washed')) return { base: '#4f78a5', accent: '#d7e9f4', pattern: 'denim' };
  if (id.includes('black') || id.includes('midnight')) return { base: '#171413', accent: '#f2d36b', pattern: 'leather' };
  if (id.includes('white') || id.includes('ivory') || id.includes('cream')) return { base: '#fff7e8', accent: '#d6a660', pattern: 'lace' };
  if (id.includes('rose') || id.includes('pink')) return { base: '#e98aaa', accent: '#fff4d7', pattern: 'satin' };
  if (id.includes('rhinestone') || id.includes('silver') || id.includes('stage')) return { base: '#d8dde5', accent: '#ffffff', pattern: 'rhinestone' };
  if (id.includes('turquoise')) return { base: '#49b8c8', accent: '#e9ffff', pattern: 'denim' };
  if (id.includes('tan') || id.includes('straw')) return { base: '#c58a4a', accent: '#ffe5c0', pattern: 'suede' };
  if (id.includes('floral')) return { base: '#315d3d', accent: '#f2d36b', pattern: 'floral' };
  return { base: '#e5b47a', accent: '#fff4d7', pattern: 'satin' };
}

function cutFor(id) {
  if (id.includes('boot')) return 'boots';
  if (id.includes('hat')) return 'hat';
  if (id.includes('vest') || id.includes('jacket')) return 'vest';
  if (id.includes('tie-top') || id.includes('snap') || id.includes('shirt')) return 'top';
  if (id.includes('bra')) return 'bra';
  if (id.includes('panty') || id.includes('boyshort') || id.includes('string')) return 'panty';
  if (id.includes('skirt')) return 'skirt';
  if (id.includes('short') || id.includes('dukes')) return 'shorts';
  if (id.includes('pants') || id.includes('bootcut')) return 'pants';
  return 'dress';
}

function patternDefs(id, fill) {
  const shine = fill.pattern === 'rhinestone';
  return `
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${fill.accent}" stop-opacity="0.34"/>
      <stop offset="0.32" stop-color="${fill.base}"/>
      <stop offset="1" stop-color="#080605" stop-opacity="${fill.pattern === 'leather' ? 0.86 : 0.24}"/>
    </linearGradient>
    <pattern id="plaid" width="42" height="42" patternUnits="userSpaceOnUse">
      <rect width="42" height="42" fill="url(#cloth)"/>
      <path d="M0 12H42 M0 30H42 M12 0V42 M30 0V42" stroke="#2a0d0d" stroke-opacity="0.62" stroke-width="8"/>
      <path d="M0 20H42 M20 0V42" stroke="#ffe4bf" stroke-opacity="0.58" stroke-width="3"/>
    </pattern>
    <pattern id="denim" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
      <rect width="28" height="28" fill="url(#cloth)"/>
      <path d="M0 8H28 M0 18H28" stroke="#d7e9f4" stroke-opacity="0.20" stroke-width="2"/>
    </pattern>
    <pattern id="cow" width="78" height="58" patternUnits="userSpaceOnUse">
      <rect width="78" height="58" fill="#fff8ee"/>
      <ellipse cx="18" cy="15" rx="16" ry="10" fill="#5a321f"/>
      <ellipse cx="56" cy="34" rx="19" ry="13" fill="#22120d"/>
      <ellipse cx="28" cy="48" rx="13" ry="8" fill="#7a4328"/>
    </pattern>
    <pattern id="lace" width="28" height="28" patternUnits="userSpaceOnUse">
      <rect width="28" height="28" fill="url(#cloth)"/>
      <circle cx="7" cy="7" r="4" fill="none" stroke="#a87542" stroke-opacity="0.36" stroke-width="1.8"/>
      <circle cx="21" cy="21" r="4" fill="none" stroke="#a87542" stroke-opacity="0.32" stroke-width="1.8"/>
    </pattern>
    <pattern id="leather" width="48" height="34" patternUnits="userSpaceOnUse">
      <rect width="48" height="34" fill="url(#cloth)"/>
      <path d="M0 18C10 8 22 26 34 12S50 18 58 6" fill="none" stroke="#fff4d7" stroke-opacity="0.12" stroke-width="2"/>
    </pattern>
    <pattern id="satin" width="80" height="80" patternUnits="userSpaceOnUse">
      <rect width="80" height="80" fill="url(#cloth)"/>
      <path d="M-20 70C10 18 48 100 98 12" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="14"/>
    </pattern>
    <pattern id="suede" width="40" height="40" patternUnits="userSpaceOnUse">
      <rect width="40" height="40" fill="url(#cloth)"/>
      <path d="M0 20H40" stroke="#fff0c9" stroke-opacity="0.12" stroke-width="2" stroke-dasharray="3 7"/>
    </pattern>
    <pattern id="floral" width="74" height="60" patternUnits="userSpaceOnUse">
      <rect width="74" height="60" fill="url(#cloth)"/>
      <circle cx="20" cy="20" r="8" fill="#d95545"/>
      <path d="M30 30C40 18 50 34 60 22" fill="none" stroke="#f2d36b" stroke-width="4" stroke-linecap="round"/>
    </pattern>
    <pattern id="rhinestone" width="34" height="34" patternUnits="userSpaceOnUse">
      <rect width="34" height="34" fill="url(#cloth)"/>
      <circle cx="9" cy="10" r="3" fill="#fff"/>
      <circle cx="24" cy="24" r="2.5" fill="#fff4d7"/>
    </pattern>
    <filter id="softShadow"><feDropShadow dx="0" dy="7" stdDeviation="5" flood-color="#000" flood-opacity="0.30"/></filter>
    <filter id="glow"><feDropShadow dx="0" dy="0" stdDeviation="${shine ? 4 : 2.3}" flood-color="${fill.accent}" flood-opacity="${shine ? 0.9 : 0.42}"/></filter>
  `;
}

function subjectSvg(id) {
  const fill = materialFill(id);
  const cut = cutFor(id);
  const paint = `url(#${fill.pattern})`;
  const stroke = fill.pattern === 'leather' ? '#f2d36b' : '#2b160c';
  const common = `fill="${paint}" stroke="${stroke}" stroke-opacity="0.64" stroke-width="4" filter="url(#softShadow)"`;
  const seam = `stroke="${fill.accent}" stroke-opacity="0.7" stroke-width="3" stroke-linecap="round" fill="none"`;
  const rhinestones = (count = 9, y = 0) => Array.from({ length: count }, (_, i) => `<circle cx="${188 + i * 22}" cy="${y || 118 + (i % 2) * 18}" r="3.2" fill="#fff" opacity="0.86"/>`).join('');
  const shapes = {
    dress: `
      <path ${common} d="M230 28 C246 44 314 44 330 28 L363 224 C318 242 240 242 195 224 Z"/>
      <path ${seam} d="M258 47 C256 88 253 144 244 218 M302 47 C304 92 308 150 316 218"/>
      ${rhinestones(7, 78)}`,
    top: `
      <path ${common} d="M180 70 C214 35 346 35 380 70 L345 178 C317 168 289 169 280 195 C271 169 241 168 215 178 Z"/>
      <path ${seam} d="M222 65 C254 88 306 88 338 65 M280 80 V186"/>`,
    shorts: `
      <path ${common} d="M170 92 C218 78 342 78 390 92 L368 204 C326 212 300 188 280 214 C260 188 234 212 192 204 Z"/>
      <path ${seam} d="M280 96 V202 M202 114 C250 130 314 130 358 114"/>`,
    skirt: `
      <path ${common} d="M190 78 C242 62 318 62 370 78 L396 206 C333 230 225 230 164 206 Z"/>
      <path ${seam} d="M214 96 C254 108 306 108 346 96 M248 103 L232 211 M312 103 L330 211"/>`,
    pants: `
      <path ${common} d="M190 60 C232 46 328 46 370 60 L356 230 L304 230 L282 112 L258 230 L206 230 Z"/>
      <path ${seam} d="M280 64 V220 M216 86 C258 104 304 104 346 86"/>`,
    vest: `
      <path ${common} d="M202 46 C236 28 324 28 358 46 L385 218 L305 230 L280 96 L255 230 L175 218 Z"/>
      <path ${seam} d="M238 50 L280 96 L322 50 M280 96 V222"/>`,
    boots: `
      <path ${common} d="M190 42 C225 30 250 38 258 68 L252 169 C284 179 293 202 268 216 L176 216 C161 199 173 183 202 172 Z"/>
      <path ${common} d="M310 42 C345 30 370 38 378 68 L372 169 C404 179 413 202 388 216 L296 216 C281 199 293 183 322 172 Z"/>
      <path ${seam} d="M206 70 H250 M326 70 H370 M194 187 C220 198 238 199 260 190 M314 187 C340 198 358 199 380 190"/>`,
    hat: `
      <path ${common} d="M154 150 C205 102 355 102 406 150 C364 172 197 172 154 150 Z"/>
      <path ${common} d="M230 134 C232 68 328 68 330 134 C304 146 256 146 230 134 Z"/>
      <path ${seam} d="M224 130 C260 144 302 144 336 130"/>`,
    bra: `
      <path ${common} d="M186 126 C198 70 262 62 280 126 C260 154 210 158 186 126 Z"/>
      <path ${common} d="M280 126 C298 62 362 70 374 126 C350 158 300 154 280 126 Z"/>
      <path ${seam} d="M184 126 H376 M280 126 V154 M218 76 C248 96 258 118 260 145 M342 76 C312 96 302 118 300 145"/>`,
    panty: `
      <path ${common} d="M176 88 C230 116 330 116 384 88 C366 178 318 218 280 218 C242 218 194 178 176 88 Z"/>
      <path ${seam} d="M202 118 C244 142 316 142 358 118 M238 180 C262 193 298 193 322 180"/>`,
  };
  return Buffer.from(`
    <svg width="560" height="248" viewBox="0 0 560 248" xmlns="http://www.w3.org/2000/svg">
      <defs>${patternDefs(id, fill)}</defs>
      <g filter="url(#glow)">${shapes[cut] || shapes.dress}</g>
    </svg>`);
}

async function rebuild(id) {
  const theme = themeFor(id);
  const width = 640;
  const height = 310;
  const subject = await sharp(subjectSvg(id))
    .png()
    .toBuffer();
  const subjectMeta = await sharp(subject).metadata();
  const left = Math.round((width - subjectMeta.width) / 2);
  const top = Math.round((height - subjectMeta.height) / 2) - 5;
  const shadow = await sharp(subject)
    .modulate({ brightness: 0 })
    .blur(12)
    .tint(theme.glow)
    .png()
    .toBuffer();
  const drop = await sharp(subject)
    .modulate({ brightness: 0 })
    .blur(7)
    .png()
    .toBuffer();
  const out = await sharp(svgBackdrop(id, theme, width, height))
    .composite([
      { input: shadow, left: left - 2, top: top - 2, blend: 'screen' },
      { input: drop, left: left + 8, top: top + 12, opacity: 0.34 },
      { input: subject, left, top },
    ])
    .png()
    .toBuffer();
  await fs.writeFile(path.join(outDir, `${id}.png`), out);
}

await fs.mkdir(outDir, { recursive: true });
const appSource = await fs.readFile(appFile, 'utf8');
const wardrobeStart = appSource.indexOf('const STUDIO_FITTED_OUTERWEAR_TEST_ITEMS');
const wardrobeEnd = appSource.indexOf('const STUDIO_ALL_WARDROBE_ITEMS');
const wardrobeSource = appSource.slice(wardrobeStart, wardrobeEnd);
const ids = new Set();
for (const match of wardrobeSource.matchAll(/id:\s*'([^']+)'/g)) ids.add(match[1]);
for (const match of wardrobeSource.matchAll(/\[\s*'([^']+)'\s*,\s*'[^']+'/g)) ids.add(match[1]);
const orderedIds = [...ids].sort();

for (const id of orderedIds) {
  console.log(`rebuilding ${id}.png`);
  await rebuild(id);
}

console.log(`Rebuilt ${orderedIds.length} studio preview images.`);
