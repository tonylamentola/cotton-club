require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-vintage-product-drop-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/vintage-product-drop');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const products = [
  ['vintage-ivory-bullet-bra', 'Vintage Ivory Bullet Bra', 'bra', 'bullet bra', 'ivory satin with spiral stitched cups', '1950s inspired pointed cup silhouette, cream picot trim, tiny blush rosette', 'aged ivory vanity paper, pearl hat pins, soft lace catalogue sheet'],
  ['powder-blue-longline-girdle-bra', 'Powder Blue Longline Bra', 'bra', 'longline bra', 'powder blue satin and firm mesh panels', 'retro longline band, white zigzag stitching, tiny blue bow', 'powder blue hatbox with tissue paper and silver measuring tape'],
  ['black-noir-balconette-bra', 'Black Noir Balconette Bra', 'bra', 'balconette', 'black satin with sheer dotted tulle overlay', 'art-deco scallop trim, structured lift, jet bead center', 'black velvet dresser tray, deco compact mirror, smoky glass perfume'],
  ['rose-ribbon-softcup-bra', 'Rose Ribbon Softcup Bra', 'bra', 'soft cup bra', 'dusty rose cotton sateen with ribbon stripes', 'wireless vintage shape, lace-edged straps, small satin bow', 'rose floral wallpaper, folded telegram, porcelain powder jar'],
  ['mint-pinup-halter-bra', 'Mint Pinup Halter Bra', 'bra', 'halter bra', 'mint satin with tiny white pin dots', 'retro halter straps, white piping, polished sweetheart line', 'mint diner postcard, chrome comb, folded silk scarf'],
  ['champagne-corset-bustier-bra', 'Champagne Corset Bustier', 'bra', 'bustier', 'champagne jacquard satin with corset seams', 'front busk-inspired stitching, pearl buttons, lace hem', 'champagne dressing screen, antique vanity bulbs, pearl strands'],
  ['red-starlet-plunge-bra', 'Red Starlet Plunge Bra', 'bra', 'plunge bra', 'ruby red liquid satin', 'old-Hollywood plunge line, black lace edging, tiny rhinestone charm', 'red velvet theatre seat, gold compact, vintage lipstick tube'],
  ['lavender-tea-rose-bralette', 'Lavender Tea Rose Bralette', 'bra', 'bralette', 'lavender lace with tiny tea rose embroidery', 'soft scalloped band, ribbon straps, dainty handmade feel', 'lavender sachet drawer, pressed rose petals, lace gloves'],
  ['cream-eyelet-day-bra', 'Cream Eyelet Day Bra', 'bra', 'day bra', 'cream eyelet cotton with satin lining', 'demure vintage daywear cut, scalloped cotton edge, mother-of-pearl button', 'sunlit linen drawer, sewing card, cream ribbon spool'],
  ['emerald-cabaret-demi-bra', 'Emerald Cabaret Demi Bra', 'bra', 'demi bra', 'emerald satin with black lace fan appliques', 'cabaret fan trim, gold center ring, glossy jewel tone', 'emerald cabaret program, feather fan, brass vanity tray'],

  ['ivory-high-waist-brief', 'Ivory High Waist Brief', 'panty', 'high-waist brief', 'ivory satin with lace side panels', 'retro high waist, scalloped leg trim, tiny pearl bow', 'ivory boudoir drawer with powder puff and lace paper'],
  ['pink-rose-tap-panty', 'Pink Rose Tap Panty', 'panty', 'tap panty', 'blush pink rayon satin with faded rose print', 'loose tap-pant silhouette, flutter lace hem, tiny ribbon bow', 'pink floral hatbox with tissue paper and perfume card'],
  ['black-deco-garter-panty', 'Black Deco Garter Panty', 'panty', 'garter panty', 'black satin with art-deco gold linework', 'attached garter-tab detail, gold piping, sharp vintage glamour', 'black lacquer vanity, gold powder compact, deco jewelry'],
  ['powder-blue-ruffle-bloomer', 'Powder Blue Ruffle Bloomer', 'panty', 'ruffle bloomer', 'powder blue cotton voile with white micro dots', 'soft bloomer cut, tiny ruffles, satin side bows', 'blue nursery-lace drawer, old catalog card, pearl pins'],
  ['red-pin-dot-high-leg', 'Red Pin Dot High Leg', 'panty', 'high-leg panty', 'red satin with tiny ivory pin dots', 'vintage high-leg cut, ivory piping, tiny red rosette', 'red lipstick vanity, theatre ticket, satin gloves'],
  ['cream-lace-french-knicker', 'Cream Lace French Knicker', 'panty', 'french knicker', 'cream silk with lace inset panels', 'loose French knicker drape, scalloped lace, pearl button waist', 'cream silk drawer, antique mirror, pearl hair comb'],
  ['mint-ribbon-bikini', 'Mint Ribbon Bikini', 'panty', 'bikini panty', 'mint cotton satin with white ribbon bows pattern', 'simple retro bikini cut, white picot trim, tiny center bow', 'mint sewing table, white ribbon spool, dressmaker pins'],
  ['lavender-cameo-cheeky', 'Lavender Cameo Cheeky', 'panty', 'cheeky panty', 'lavender satin with tiny cameo medallion print', 'cheeky retro cut, cream lace edge, small cameo charm', 'lavender jewelry box, cameo brooch, lace doily'],
  ['peach-honeymoon-tanga', 'Peach Honeymoon Tanga', 'panty', 'tanga panty', 'peach silk satin with ivory lace front', 'narrow tanga sides, satin rosette, romantic vintage shine', 'peach hotel vanity, handwritten love note, pearl earrings'],
  ['emerald-fan-brazilian', 'Emerald Fan Brazilian', 'panty', 'brazilian panty', 'emerald satin with black fan embroidery', 'Brazilian back cut, black lace trim, gold charm accent', 'emerald feather fan, brass compact, black velvet tray'],

  ['seamed-nude-stockings', 'Seamed Nude Stockings', 'hosiery', 'seamed stockings', 'nude sheer nylon with black back seam', '15 denier gloss, reinforced heel and toe, vintage stocking packet style', 'aged hosiery envelope, black ribbon, dressing-table lamp'],
  ['ivory-lace-top-stockings', 'Ivory Lace Top Stockings', 'hosiery', 'thigh-high stockings', 'ivory sheer nylon with lace top band', 'bridal vintage lace, soft gloss, reinforced toe', 'ivory tissue paper, pearl clips, lace garter card'],
  ['black-cuban-heel-stockings', 'Black Cuban Heel Stockings', 'hosiery', 'cuban heel stockings', 'black sheer nylon with cuban heel detail', 'retro heel mark, fine back seam, glossy old-Hollywood finish', 'black stocking box, gold script label card, compact mirror'],
  ['pink-ankle-bobby-socks', 'Pink Bobby Socks', 'hosiery', 'bobby socks', 'pale pink cotton ankle socks', 'fold-over cuff, tiny lace trim, schoolgirl-vintage sweetness', 'pink saddle-shoe box, ribbon laces, soda-shop postcard'],
  ['cream-cable-knee-socks', 'Cream Cable Knee Socks', 'hosiery', 'knee socks', 'cream cable knit cotton', 'knee height, matte cozy texture, tiny satin bow on cuff', 'cream sweater drawer, wooden hanger, vintage knit pattern card'],
  ['red-fishnet-seamed-tights', 'Red Seamed Fishnets', 'hosiery', 'fishnet tights', 'deep red fishnet with back seam', 'fine net texture, high waist band, cabaret-inspired drama', 'red velvet stage curtain, brass spotlight, ticket stub'],
  ['blue-sheer-dot-tights', 'Blue Sheer Dot Tights', 'hosiery', 'sheer tights', 'powder blue sheer nylon with tiny white dots', '20 denier, soft waistband, dainty dotted pattern', 'blue vanity tissue paper, white gloves, old catalogue clipping'],
  ['lavender-ribbon-knee-socks', 'Lavender Ribbon Knee Socks', 'hosiery', 'knee socks', 'lavender opaque cotton with ribbon cross detail', 'knee height, lace cuff, satin bow tabs', 'lavender lace drawer, perfume atomizer, pressed flower'],
  ['champagne-glimmer-pantyhose', 'Champagne Glimmer Pantyhose', 'hosiery', 'pantyhose', 'champagne sheer nylon with subtle gold glimmer', 'soft waistband, 12 denier gloss, eveningwear shimmer', 'champagne hosiery packet, pearl necklace, vanity bulbs'],
  ['black-lace-anklet-socks', 'Black Lace Anklet Socks', 'hosiery', 'anklet socks', 'black sheer lace anklet socks', 'scalloped cuff, tiny satin bow, transparent floral lace', 'black lace tray, vintage shoe clips, smoky perfume bottle'],

  ['pearl-vanity-choker', 'Pearl Vanity Choker', 'accessory', 'choker', 'single strand faux pearls with small satin clasp', 'short vintage choker length, ivory pearl shine, tiny bow closure', 'velvet jewelry tray, powder compact, lace handkerchief'],
  ['cat-eye-sunglasses-cream', 'Cream Cat Eye Sunglasses', 'accessory', 'cat eye sunglasses', 'cream acetate cat-eye frames with tiny rhinestones', '1950s upswept corners, dark lenses, polished glossy frame', 'cream vanity tray, lipstick, folded scarf'],
  ['red-satin-hair-scarf', 'Red Satin Hair Scarf', 'accessory', 'hair scarf', 'red satin scarf with white pin dots', 'square scarf fold, soft sheen, tied bow styling', 'red diner postcard, chrome comb, vintage curlers'],
  ['gold-compact-mirror', 'Gold Compact Mirror', 'accessory', 'compact mirror', 'round gold powder compact with engraved starburst', 'hinged vintage compact, polished metal, tiny clasp', 'gold vanity cloth, powder puff, pearl bracelet'],
  ['ivory-lace-gloves', 'Ivory Lace Gloves', 'accessory', 'lace gloves', 'ivory fingerless lace gloves', 'scalloped wrist edge, floral lace, delicate old boudoir styling', 'ivory glove box, lace card, pearl pins'],
  ['black-velvet-bow-choker', 'Black Velvet Bow Choker', 'accessory', 'bow choker', 'black velvet ribbon choker with small bow', 'soft velvet texture, tiny crystal center, cabaret finish', 'black velvet jewelry box, silver compact, perfume smoke'],
  ['rose-cameo-brooch', 'Rose Cameo Brooch', 'accessory', 'brooch', 'rose pink oval cameo brooch with gold rim', 'raised cameo portrait silhouette, antique pin clasp, glossy enamel', 'rose lace doily, old photograph, jewelry case'],
  ['emerald-feather-fan', 'Emerald Feather Fan', 'accessory', 'feather fan', 'emerald feather fan with gold handle', 'folded cabaret fan, soft plume texture, brass ribs', 'emerald theatre program, velvet rope, brass mirror'],
  ['white-ribbon-garter', 'White Ribbon Garter', 'accessory', 'garter', 'white satin garter with tiny blue ribbon rosette', 'elastic lace band, delicate vintage bridal feel', 'white garter box, pearl clips, blue tissue paper'],
  ['pink-curlers-set', 'Pink Curlers Set', 'accessory', 'hair curlers', 'pink foam hair curlers with satin storage pouch', 'retro beauty-kit accessory, soft pink rollers, tiny ribbon ties', 'pink vanity drawer, bobby pins, beauty magazine clipping'],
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
  const group = slot === 'bra' ? 'bras' : slot === 'panty' ? 'panties' : slot === 'hosiery' ? 'hosiery' : 'accessories';
  return { slug, title, slot, group, cut, pattern, detail, backdrop };
}

const specs = products.map(specFrom);

function itemNoun(slot) {
  return ({
    bra: 'bra',
    panty: 'panty / brief / lingerie bottom',
    hosiery: 'hosiery / stockings / socks / tights',
    accessory: 'fashion accessory',
  })[slot] || 'fashion product';
}

function itemPrompt(spec, safe = false) {
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only vintage ${itemNoun(spec.slot)} product flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.`,
    `${spec.title} ${spec.slot}-slot collectible.`,
    safe ? `Tasteful conservative ${spec.cut} product view.` : `Silhouette/type: ${spec.cut}, clean full product flat-lay view.`,
    `Material/pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}.`,
    `Vintage styling world: ${spec.backdrop}.`,
    'Make it look like a premium mid-century boutique catalogue product photograph: warm film grain, aged paper, lace trim, antique vanity props, classy nostalgic color grading.',
    'Realistic texture, strong material fidelity, centered full item, generous padding, boutique lighting.',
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
  const id = `xai-vintage-${spec.slug}-card`;
  const outPath = path.join(OUT_DIR, spec.group, `${id}.png`);
  const metaPath = path.join(META_DIR, `${id}.json`);
  const asset = {
    id,
    title: `${spec.title} Vintage Item Card`,
    kind: `xai-vintage-product-${spec.group}-item-card`,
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
  updateJob('Starting 40-card vintage product drop.', {
    status: 'in_progress',
    currentStep: 'Generating 40 vintage item-only product cards.',
    nextAction: 'Generate bras, panties, hosiery, and accessories in sequence.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating vintage item ${i + 1}/40: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/40: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/40.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed vintage item ${i + 1}/40: ${spec.title}`, {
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
  const manifestPath = path.join(META_DIR, 'xai-vintage-product-drop-manifest.json');
  writeJson(manifestPath, manifest);
  updateJob('Completed 40-card vintage product drop generation.', {
    status: 'generated_assets',
    currentStep: 'Generated all 40 vintage product cards.',
    lastCompletedStep: 'All 40 vintage cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx and data/gameContent.ts.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: manifestPath, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`Vintage product drop failed: ${error.message}`, {
    status: 'failed',
    currentStep: 'Vintage product generation failed.',
    nextAction: 'Inspect script output and retry after fixing the prompt or API issue.',
  });
  console.error(error);
  process.exit(1);
});
