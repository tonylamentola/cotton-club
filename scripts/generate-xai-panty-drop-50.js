require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-50-new-panty-unlocks-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/panty-drop-50');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const specs = [
  ['tropic-orchid-v-string', 'Tropic Orchid V-String', 'v-string', 'sunset coral satin with tiny orchid petals and aqua micro dots', 'aqua piping, tiny pearl ring accents, glossy shine', 'tropical silk cabana with orchid petals and turquoise glass beads'],
  ['hibiscus-lagoon-bikini', 'Hibiscus Lagoon Bikini', 'bikini', 'seafoam microfiber with tiny pink hibiscus and lemon specks', 'pink elastic piping, smooth matte body, small side bows', 'lagoon-blue silk with hibiscus petals and wet-shell sparkle'],
  ['banana-leaf-cheeky', 'Banana Leaf Cheeky', 'cheeky', 'white satin with emerald banana-leaf line art', 'emerald picot trim, high-leg cut, subtle shine', 'green tropical vanity tray with palm shadows and pearl mist'],
  ['papaya-satin-tanga', 'Papaya Satin Tanga', 'tanga', 'papaya-orange satin with tiny cream seed dots', 'cream piping, narrow sides, glossy fruit-candy finish', 'orange silk nest with papaya slices and gold pins'],
  ['coconut-lace-hipster', 'Coconut Lace Hipster', 'hipster', 'coconut white lace with nude lining illusion', 'scalloped lace waistband, soft opacity, delicate texture', 'white beach-resort silk with shells and coconut pearls'],
  ['dove-ribbon-brief', 'Dove Ribbon Brief', 'brief', 'powder white cotton with tiny dove-gray bow icons', 'thin gray piping, dainty cotton texture, full cute cut', 'white ribbon drawer with soft gray silk folds'],
  ['bluebell-eyelet-bikini', 'Bluebell Eyelet Bikini', 'bikini', 'pale blue eyelet cotton with tiny white flower holes', 'white scallop trim, airy summer texture', 'bluebell meadow silk tray with porcelain flower charms'],
  ['rosewater-lace-thong', 'Rosewater Lace Thong', 'thong', 'rosewater pink lace over satin', 'thin satin waistband, tiny blush bow, semi-sheer lace texture', 'rosewater silk bath tray with petals and pearl drops'],
  ['pearl-dot-french-knicker', 'Pearl Dot French Knicker', 'french knicker', 'ivory silk with tiny pearl polka dots', 'loose flutter edge, champagne piping, vintage luxe shine', 'ivory vanity silk with pearls and perfume glow'],
  ['lavender-macaron-tanga', 'Lavender Macaron Tanga', 'tanga', 'lavender satin with tiny cream macaron icons', 'cream lace trim, small lavender bow, candy-gloss finish', 'macaron-pastel silk patisserie scene with sugar pearls'],
  ['black-diamond-mesh-thong', 'Black Diamond Mesh Thong', 'thong', 'black sheer mesh with tiny diamond rhinestone dots', 'black satin piping, dramatic high-cut silhouette', 'black velvet jewelry tray with diamond sparkle'],
  ['scarlet-lacquer-string', 'Scarlet Lacquer String', 'string panty', 'scarlet glossy satin with tonal red pin dots', 'thin string sides, lacquer shine, tiny gold charm', 'scarlet lacquer box with gold chains and red silk'],
  ['midnight-corset-high-waist', 'Midnight Corset High-Waist', 'high-waist panty', 'midnight lace with corset-style satin paneling', 'tiny black ribbon lacing motif, scalloped edges', 'midnight corset atelier with black silk and rose-gold pins'],
  ['champagne-sheer-brazilian', 'Champagne Sheer Brazilian', 'brazilian', 'champagne sheer mesh with satin front panel', 'champagne piping, delicate transparency, pearl charm', 'champagne silk mirror tray with warm vanity bulbs'],
  ['emerald-serpent-v-cut', 'Emerald Serpent V-Cut', 'v-cut', 'emerald satin with subtle serpent-scale jacquard', 'gold piping, sharp high-leg cut, liquid shine', 'emerald silk with gold cuffs and smoky perfume'],
  ['cotton-candy-gingham-brief', 'Cotton Candy Gingham Brief', 'brief', 'pink and sky-blue micro gingham cotton', 'white lace waistband, tiny pink bow, soft matte cotton', 'cotton candy picnic cloth with pastel sugar beads'],
  ['lemon-sorbet-cheeky', 'Lemon Sorbet Cheeky', 'cheeky', 'pale lemon microfiber with tiny white hearts', 'white piping, rounded cheeky back silhouette, soft shine', 'lemon silk dessert tray with pearl spoons'],
  ['strawberry-eyelet-thong', 'Strawberry Eyelet Thong', 'thong', 'white eyelet cotton with tiny strawberry embroidery', 'red picot trim, tiny white bow, airy texture', 'strawberry garden silk with enamel berry charms'],
  ['mint-bow-boyshort', 'Mint Bow Boyshort', 'boyshort', 'mint cotton modal with micro white bows', 'white waistband piping, cozy smooth boyshort cut', 'mint pajama drawer with satin ribbons and pearl buttons'],
  ['peach-chiffon-ruffle', 'Peach Chiffon Ruffle Panty', 'ruffle panty', 'peach chiffon overlay with satin underlayer', 'tiny ruffled leg trim, soft translucent edges', 'peach chiffon cloud with rose-gold mirror shine'],
  ['silver-moon-mesh-tanga', 'Silver Moon Mesh Tanga', 'tanga', 'silver-gray mesh with tiny crescent moons', 'silver satin binding, tiny moon charm, sheer shimmer', 'moonlit gray silk with star pins and pearl dust'],
  ['pink-champagne-lace-bikini', 'Pink Champagne Lace Bikini', 'bikini', 'pink champagne lace over blush satin', 'scalloped trim, tiny gold bow, soft romantic shine', 'champagne-pink silk vanity with bubbles and pearls'],
  ['plum-velvet-cheeky', 'Plum Velvet Cheeky', 'cheeky', 'deep plum crushed velvet', 'black lace piping, plush rich texture, glam curve cut', 'plum velvet jewelry case with smoky amethyst beads'],
  ['aqua-glass-thong', 'Aqua Glass Thong', 'thong', 'aqua translucent mesh with glossy satin front', 'clear crystal charm, aqua piping, high-gloss wet look', 'aqua glass vanity tray with water-drop pearls'],
  ['white-tiger-blue-lace', 'White Tiger Blue Lace Bikini', 'bikini', 'white satin with black tiger stripes', 'electric blue lace trim, bold contrast, glossy satin', 'white silk jungle set with blue neon orchids'],
  ['gold-foil-v-string', 'Gold Foil V-String', 'v-string', 'cream satin with scattered gold foil flecks', 'gold elastic piping, tiny gold center charm, shiny luxe finish', 'cream silk treasure tray with gold confetti'],
  ['red-bow-dot-tap-panty', 'Red Bow Dot Tap Panty', 'tap panty', 'white silk with tiny red bow dots', 'loose flutter hem, red piping, vintage pinup softness', 'white silk dressing table with red ribbon curls'],
  ['black-rose-garter-thong', 'Black Rose Garter Thong', 'thong', 'black lace with tiny burgundy rose embroidery', 'attached decorative garter-inspired side straps, satin trim', 'burgundy rose boudoir tray with black silk'],
  ['neon-lime-fishnet-tanga', 'Neon Lime Fishnet Tanga', 'tanga', 'neon lime fishnet overlay on black satin', 'black piping, club-light shine, edgy cut', 'black silk nightclub tray with lime glow sticks'],
  ['soft-cloud-hipster', 'Soft Cloud Hipster', 'hipster', 'powder blue modal with tiny fluffy cloud icons', 'white waistband, cloud-soft matte texture', 'sky-blue silk pillow world with pearl raindrops'],
  ['cherry-black-satin-string', 'Cherry Black Satin String', 'string panty', 'black satin with tiny red cherry pairs', 'red string sides, glossy satin, tiny cherry charm', 'black soda-shop silk with cherry glass beads'],
  ['dainty-lilac-bikini', 'Dainty Lilac Bikini', 'bikini', 'lilac cotton-satin with tiny white baby bows', 'white lace trim, small center bow, sweet refined look', 'lilac drawer with lace cards and satin sachets'],
  ['opal-sheer-high-leg', 'Opal Sheer High-Leg', 'high-leg panty', 'opal sheer mesh with iridescent satin panel', 'opal piping, translucent shimmer, clean high-leg cut', 'opal silk fantasy tray with shell pearls'],
  ['brown-sugar-satin-cheeky', 'Brown Sugar Satin Cheeky', 'cheeky', 'warm caramel satin with cream pinstripes', 'cream piping, glossy bakery-satin finish', 'caramel silk patisserie tray with sugar crystals'],
  ['ruby-lace-cage-thong', 'Ruby Lace Cage Thong', 'thong', 'ruby lace with satin front panel', 'decorative caged side straps, ruby shine, tiny gold ring', 'ruby velvet stage with gold jewelry and silk'],
  ['teal-peacock-brazilian', 'Teal Peacock Brazilian', 'brazilian', 'teal satin with tiny peacock feather motifs', 'gold piping, jewel-tone shine, brazilian cut', 'teal silk peacock vanity with gold feather charms'],
  ['white-pompom-bikini', 'White Pom-Pom Bikini', 'bikini', 'white cotton with tiny pastel pom-pom dots', 'pink piping, playful but premium texture', 'white cotton drawer with pastel pom charms'],
  ['raspberry-mesh-cheeky', 'Raspberry Mesh Cheeky', 'cheeky', 'raspberry mesh over satin', 'tonal lace waistband, semi-sheer glam texture', 'raspberry silk lounge with crystal candy beads'],
  ['pearl-chain-v-cut', 'Pearl Chain V-Cut', 'v-cut', 'ivory satin with tiny pearl-chain print', 'pearl piping, sharp v front, luminous shine', 'ivory silk jewelry tray with pearl chain loops'],
  ['denim-blue-cotton-tanga', 'Denim Blue Cotton Tanga', 'tanga', 'soft denim-blue cotton with tiny white stitch dashes', 'white elastic piping, casual-cute matte fabric', 'denim-blue drawer with silver snaps and silk'],
  ['pink-leopard-lace-thong', 'Pink Leopard Lace Thong', 'thong', 'pink leopard print satin', 'black lace trim, tiny black bow, glossy wild-card look', 'pink leopard silk with black patent ribbon'],
  ['buttercream-pointelle-brief', 'Buttercream Pointelle Brief', 'brief', 'buttercream pointelle knit with tiny eyelet hearts', 'cream scallop waist, cozy soft opacity', 'buttercream sweater drawer with pearl buttons'],
  ['violet-star-mesh-string', 'Violet Star Mesh String', 'string panty', 'violet mesh with tiny silver stars', 'silver string sides, moonlit shimmer, minimal cut', 'violet night silk with star charms and glitter dust'],
  ['orange-marigold-bikini', 'Orange Marigold Bikini', 'bikini', 'orange satin with marigold micro floral print', 'yellow lace trim, sunny glossy fabric', 'orange marigold silk garden tray'],
  ['ice-blue-lace-high-waist', 'Ice Blue Lace High-Waist', 'high-waist panty', 'ice blue lace over pale satin', 'white satin waistband, scalloped lace legs', 'ice-blue vanity with frosted pearls and silver comb'],
  ['black-satin-bowless-tanga', 'Black Satin Bowless Tanga', 'tanga', 'plain black liquid satin', 'no bow, razor-thin satin piping, ultra-clean shine', 'minimal black silk set with chrome jewelry'],
  ['pink-rhinestone-cheeky', 'Pink Rhinestone Cheeky', 'cheeky', 'hot pink satin with tiny rhinestone scatter', 'pink piping, sparkling glamorous finish', 'hot pink velvet tray with rhinestone confetti'],
  ['sea-pearl-boyshort', 'Sea Pearl Boyshort', 'boyshort', 'sea-glass green modal with tiny pearl bubbles', 'white piping, smooth comfortable boyshort cut', 'sea-glass silk with pearls and shell buttons'],
  ['vanilla-red-piping-thong', 'Vanilla Red Piping Thong', 'thong', 'vanilla satin with clean red piping', 'no print, tiny red bow, high contrast glossy trim', 'vanilla silk drawer with red ribbon edge'],
  ['over-the-top-valentine-string', 'Over The Top Valentine String', 'string panty', 'red and pink satin with tiny heart jewel print', 'pink lace trim, tiny rhinestone heart charm, shiny dramatic look', 'valentine silk stage with heart pearls and glossy ribbons'],
];

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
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
    title: 'Add 50 new varied panty unlock cards to Cotton Club collection',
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
  const [, title, cut, pattern, detail, backdrop] = spec;
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    'Item-only lingerie fashion product flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.',
    `${title} panty-slot collectible.`,
    safe
      ? `Silhouette: tasteful covered ${cut} swim-bottom style, product-only, conservative but fashionable.`
      : `Silhouette: ${cut} underwear collectible, clear garment cut, clean product flat-lay view.`,
    `Fabric pattern and material: ${pattern}.`,
    `Details: ${detail}. Bows must be tiny and refined when present, never oversized.`,
    `Background world: ${backdrop}. Make the background classy, silky, thematic, premium, and built around the garment.`,
    'Realistic fabric texture, strong material fidelity, centered full garment, generous padding, boutique lighting.',
    'Vertical 3:4 collectible item asset, no text, no logo, no watermark, no UI frame.',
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
  const [slugId, title, cut, pattern, detail, backdrop] = spec;
  const id = `xai-drop50-${slugId}-card`;
  const outPath = path.join(OUT_DIR, `${id}.png`);
  const metaPath = path.join(META_DIR, `${id}.json`);
  if (fs.existsSync(outPath)) {
    return {
      id,
      title: `${title} Item Card`,
      kind: 'xai-panty-drop-50-item-card',
      setId: slug(title.replace(/\\s+(Thong|Tanga|Bikini|Brief|Cheeky|Panty|String|Boyshort|Hipster|Brazilian|V-Cut|V-String|High-Waist|Knicker)$/i, '')),
      setName: title,
      slot: 'panty',
      cut,
      pattern,
      signatureDetails: [detail],
      backgroundWorld: backdrop,
      generator: `xai-${MODEL}`,
      useInGame: true,
      path: path.relative(ROOT, outPath),
    };
  }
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
    spec: { id: slugId, title, cut, pattern, detail, backdrop },
    safeRetry,
    request: { ...result.body, prompt },
    responseId: result.json.id || null,
    output: outPath,
  });
  return {
    id,
    title: `${title} Item Card`,
    kind: 'xai-panty-drop-50-item-card',
    setId: slug(title.replace(/\\s+(Thong|Tanga|Bikini|Brief|Cheeky|Panty|String|Boyshort|Hipster|Brazilian|V-Cut|V-String|High-Waist|Knicker)$/i, '')),
    setName: title,
    slot: 'panty',
    cut,
    pattern,
    signatureDetails: [detail],
    backgroundWorld: backdrop,
    generator: `xai-${MODEL}`,
    useInGame: true,
    path: path.relative(ROOT, outPath),
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  const startedAt = Date.now();
  const assets = [];
  updateJob('Starting 50-card xAI panty item-card batch.', {
    status: 'in_progress',
    currentStep: 'Generating 50 xAI item-only panty cards.',
    nextAction: 'Generate and catalog cards in sequence.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating panty card ${i + 1}/50: ${spec[1]}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/50: ${spec[1]}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/50.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed panty card ${i + 1}/50: ${spec[1]}`, {
      status: 'in_progress',
      lastCompletedStep: `Generated and cataloged ${spec[1]}.`,
    });
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    provider: 'xAI',
    model: MODEL,
    elapsedSeconds: Math.round((Date.now() - startedAt) / 1000),
    count: assets.length,
    assets,
  };
  writeJson(path.join(META_DIR, 'xai-panty-drop-50-manifest.json'), manifest);
  updateJob('Generated all 50 xAI panty item cards and cataloged them.', {
    status: 'generated_assets',
    currentStep: 'Generated all 50 item cards.',
    lastCompletedStep: 'All 50 xAI panty cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx and data/gameContent.ts.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: path.join(META_DIR, 'xai-panty-drop-50-manifest.json'), elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`50-card panty batch failed: ${error.message}`, {
    status: 'error',
    currentStep: '50-card panty generation failed.',
    nextAction: 'Inspect provider response and rerun the script.',
  });
  console.error(error);
  process.exit(1);
});
