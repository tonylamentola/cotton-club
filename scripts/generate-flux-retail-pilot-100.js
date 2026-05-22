#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-100-item-flux-pilot-2026-05-14';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const ENV_PATH = path.join(ROOT, '.env.local');
const OUT_ROOT = path.join(ROOT, 'assets/generated/flux/item-cards/retail-pilot-2026-05-14');
const MODEL = 'black-forest-labs/flux-schnell';
const REPLICATE_IMAGE_URL = `https://api.replicate.com/v1/models/${MODEL}/predictions`;
const DATA_MARKER = 'codex-retail-pilot-2026-05-14';
const ART_MARKER = 'codex-retail-pilot-2026-05-14-art';

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const i = trimmed.indexOf('=');
    const key = trimmed.slice(0, i).trim();
    let value = trimmed.slice(i + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv(ENV_PATH);
const REPLICATE_TOKEN = process.env.REPLICATE_TOKEN || process.env.EXPO_PUBLIC_REPLICATE_TOKEN;

function js(value) {
  return JSON.stringify(value);
}

function slug(value) {
  return value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function updateJob(note, status = 'in_progress') {
  try {
    const data = JSON.parse(fs.readFileSync(JOBS_PATH, 'utf8'));
    data.jobs = data.jobs || {};
    const now = new Date().toISOString();
    const job = data.jobs[JOB_ID] || {
      status,
      cwd: ROOT,
      task: 'Generate and wire a 100-item Flux pilot catalog with outfit-matching metadata and random-fit rules',
      notes: [],
    };
    job.status = status;
    job.cwd = ROOT;
    job.updated_at = now;
    job.notes = Array.isArray(job.notes) ? job.notes : [];
    job.notes.push(note);
    data.jobs[JOB_ID] = job;
    fs.writeFileSync(JOBS_PATH, JSON.stringify(data, null, 2) + '\n');
  } catch (error) {
    console.log('[job] skipped update', error.message);
  }
}

function makeItem({ id, name, slot, collection, tags, addPrompt, boostLabel, boosts }) {
  return { id, name, slot, collection, tags, addPrompt, boostLabel, boosts };
}

const underwearSets = [
  ['cloud-cotton', 'Cloud Cotton', ['palette-white'], ['fabric-cotton', 'fabric-jersey'], ['vibe-basic', 'vibe-everyday'], ['occasion-everyday'], ['T-Shirt Bra', 'smooth white lightly lined t-shirt bra, soft cotton jersey cups, clean everyday straps'], ['Bikini', 'white cotton jersey bikini panty, smooth waistband, moderate back coverage']],
  ['heather-lounge', 'Heather Lounge', ['palette-gray'], ['fabric-cotton', 'fabric-jersey'], ['vibe-lounge', 'vibe-basic'], ['occasion-lounge'], ['Wireless Bra', 'heather gray wireless lounge bra, soft wide band, matte t-shirt jersey'], ['Boyshort', 'heather gray cotton boyshort panty, soft shortie cut, cozy lounge waistband']],
  ['black-no-show', 'Black No-Show', ['palette-black'], ['fabric-seamless', 'fabric-smooth'], ['vibe-basic', 'vibe-everyday'], ['occasion-everyday'], ['Smooth Bra', 'black smooth no-show t-shirt bra, seamless molded cups, clean invisible edges'], ['Seamless Thong', 'black seamless no-show thong, laser-cut edges, minimal everyday coverage']],
  ['powder-blue-smooth', 'Powder Blue Smooth', ['palette-blue'], ['fabric-seamless', 'fabric-smooth'], ['vibe-basic', 'vibe-everyday'], ['occasion-everyday'], ['Wireless Bra', 'powder blue smooth wireless bra, seamless cups, soft invisible under-shirt finish'], ['Smooth Brief', 'powder blue seamless underwear brief, smooth no-show edges, fuller everyday coverage']],
  ['blush-ribbed', 'Blush Ribbed', ['palette-blush', 'palette-pink'], ['fabric-ribbed', 'fabric-cotton'], ['vibe-soft', 'vibe-lounge'], ['occasion-lounge'], ['Bralette', 'blush pink ribbed bralette, scoop neckline, soft stretch cotton, wide straps'], ['High-Leg Brief', 'blush pink ribbed high-leg brief, soft cotton texture, flattering high-cut leg']],
  ['navy-sport', 'Navy Sport', ['palette-navy', 'palette-blue'], ['fabric-jersey', 'fabric-performance'], ['vibe-athletic'], ['occasion-gym'], ['Racerback Bra', 'navy racerback sports bra, matte performance jersey, supportive crop band'], ['Sport Bikini', 'navy sporty bikini panty, smooth athletic fabric, white stripe waistband']],
  ['sage-yoga', 'Sage Yoga', ['palette-sage', 'palette-green'], ['fabric-ribbed', 'fabric-performance'], ['vibe-athletic', 'vibe-soft'], ['occasion-yoga'], ['Longline Bra', 'sage green longline sports bra, ribbed yoga fabric, scoop neck support'], ['High-Waist Brief', 'sage green high-waist yoga brief, ribbed soft fabric, full comfortable coverage']],
  ['red-modal', 'Red Modal', ['palette-red'], ['fabric-modal', 'fabric-smooth'], ['vibe-everyday', 'vibe-romantic'], ['occasion-date'], ['Demi Bra', 'red modal lightly lined demi bra, smooth soft cups, tiny tonal bow'], ['Cheeky Bikini', 'red modal cheeky bikini panty, smooth soft fabric, delicate waistband']],
  ['lavender-modal', 'Lavender Modal', ['palette-lavender', 'palette-purple'], ['fabric-modal', 'fabric-smooth'], ['vibe-soft', 'vibe-lounge'], ['occasion-lounge'], ['Wireless Bralette', 'lavender modal wireless bralette, soft triangle shape, smooth lounge fabric'], ['Hipster', 'lavender modal hipster panty, soft waistband, moderate comfortable coverage']],
  ['chocolate-smooth', 'Chocolate Smooth', ['palette-brown'], ['fabric-smooth', 'fabric-seamless'], ['vibe-basic', 'vibe-everyday'], ['occasion-everyday'], ['Full-Coverage Bra', 'chocolate brown full-coverage smooth bra, supportive soft cups, everyday practical fit'], ['Brief', 'chocolate brown smooth brief panty, full back coverage, no-show waistband']],
  ['ivory-lace', 'Ivory Lace', ['palette-ivory'], ['fabric-lace'], ['vibe-romantic'], ['occasion-date'], ['Balconette Bra', 'ivory lace balconette bra, scalloped lace cups, delicate straps'], ['Cheeky', 'ivory lace cheeky panty, scalloped edge, soft romantic coverage']],
  ['black-lace', 'Black Lace', ['palette-black'], ['fabric-lace'], ['vibe-romantic', 'vibe-noir'], ['occasion-date'], ['Plunge Bra', 'black lace plunge bra, delicate sheer lace overlay, scalloped neckline'], ['Thong', 'black lace thong, scalloped waist, narrow back coverage']],
  ['pink-cotton', 'Pink Cotton', ['palette-pink'], ['fabric-cotton', 'fabric-jersey'], ['vibe-basic', 'vibe-cute'], ['occasion-everyday'], ['Scoop Bralette', 'baby pink cotton scoop bralette, soft jersey, easy lounge straps'], ['Bikini', 'baby pink cotton bikini panty, simple elastic trim, everyday moderate coverage']],
  ['sky-cotton', 'Sky Cotton', ['palette-sky', 'palette-blue'], ['fabric-cotton', 'fabric-jersey'], ['vibe-basic', 'vibe-cute'], ['occasion-everyday'], ['T-Shirt Bra', 'sky blue cotton t-shirt bra, smooth soft cups, clean everyday trim'], ['Boyshort', 'sky blue cotton boyshort panty, soft shortie cut, white trim waistband']],
  ['coral-ribbed', 'Coral Ribbed', ['palette-coral'], ['fabric-ribbed', 'fabric-cotton'], ['vibe-cute', 'vibe-summer'], ['occasion-summer'], ['Bandeau Bra', 'coral ribbed bandeau bra, strapless soft cotton knit, clean elastic edge'], ['High-Leg Panty', 'coral ribbed high-leg panty, soft cotton texture, smooth waistband']],
  ['mint-seamless', 'Mint Seamless', ['palette-mint', 'palette-green'], ['fabric-seamless', 'fabric-smooth'], ['vibe-basic', 'vibe-soft'], ['occasion-everyday'], ['Wireless Bra', 'mint seamless wireless bra, smooth soft cups, invisible under-shirt finish'], ['Thong', 'mint seamless thong, laser-cut edges, soft no-show finish']],
  ['leopard-mesh', 'Leopard Mesh', ['palette-tan', 'palette-black'], ['fabric-mesh'], ['vibe-glam', 'vibe-club'], ['occasion-night-out'], ['Mesh Demi Bra', 'tan leopard mesh demi bra, black trim, sheer-pattern effect on product only'], ['Cheeky', 'tan leopard mesh cheeky panty, black trim, playful club styling']],
  ['champagne-satin', 'Champagne Satin', ['palette-champagne', 'palette-gold'], ['fabric-satin'], ['vibe-glam', 'vibe-romantic'], ['occasion-date'], ['Balconette Bra', 'champagne satin balconette bra, glossy cups, pearl strap detail'], ['Tanga', 'champagne satin tanga panty, glossy side straps, soft shine']],
  ['plum-satin', 'Plum Satin', ['palette-plum', 'palette-purple'], ['fabric-satin'], ['vibe-glam', 'vibe-noir'], ['occasion-night-out'], ['Push-Up Bra', 'deep plum satin push-up bra, glossy structured cups, dark romantic trim'], ['Brazilian', 'deep plum satin Brazilian panty, glossy finish, cheeky back coverage']],
  ['emerald-lace', 'Emerald Lace', ['palette-emerald', 'palette-green'], ['fabric-lace'], ['vibe-romantic', 'vibe-luxury'], ['occasion-date'], ['Longline Bra', 'emerald lace longline bra, scalloped lace hem, structured romantic shape'], ['High-Waist Panty', 'emerald lace high-waist panty, scalloped leg edge, vintage romantic coverage']],
  ['butter-cotton', 'Butter Cotton', ['palette-yellow'], ['fabric-cotton', 'fabric-jersey'], ['vibe-cute', 'vibe-basic'], ['occasion-everyday'], ['Softcup Bra', 'butter yellow cotton softcup bra, matte jersey, tiny white bow'], ['Hipster', 'butter yellow cotton hipster panty, soft jersey, white elastic trim']],
  ['charcoal-sport', 'Charcoal Sport', ['palette-charcoal', 'palette-gray'], ['fabric-performance', 'fabric-jersey'], ['vibe-athletic'], ['occasion-gym'], ['High-Neck Bra', 'charcoal high-neck sports bra, performance jersey, sleek workout crop'], ['Brief', 'charcoal athletic brief, smooth sporty fabric, secure waistband']],
  ['baby-blue-stripe', 'Baby Blue Stripe', ['palette-blue'], ['fabric-cotton', 'fabric-stripe'], ['vibe-cute', 'vibe-everyday'], ['occasion-everyday'], ['Stripe Bralette', 'baby blue and white striped cotton bralette, soft triangle shape, tiny bow'], ['Stripe Bikini', 'baby blue and white striped bikini panty, soft cotton, matching stripe waistband']],
  ['rose-logo-band', 'Rose Logo Band', ['palette-rose', 'palette-pink'], ['fabric-cotton', 'fabric-jersey'], ['vibe-cute', 'vibe-athletic'], ['occasion-lounge'], ['Logo Band Bralette', 'rose pink cotton bralette with tonal logo elastic band, sporty cute shape'], ['Logo Band Thong', 'rose pink cotton thong with tonal logo elastic band, everyday sporty-cute styling']],
];

function underwearSpecs() {
  return underwearSets.flatMap(([key, label, palettes, fabrics, vibes, occasions, bra, panty]) => {
    const shared = ['pilot-100', `set-${key}`, ...palettes, ...fabrics, ...vibes, ...occasions];
    return [
      makeItem({
        id: `pilot-bra-${key}`,
        name: `${label} ${bra[0]}`,
        slot: 'bra',
        collection: 'Retail Pilot Match Sets',
        tags: ['bra', ...shared, `cut-${slug(bra[0])}`],
        addPrompt: [bra[1]],
        boostLabel: `${label} +5`,
        boosts: { comfort: vibes.includes('vibe-athletic') || vibes.includes('vibe-lounge') ? 5 : 3, reputation: 2 },
      }),
      makeItem({
        id: `pilot-panty-${key}`,
        name: `${label} ${panty[0]}`,
        slot: 'panty',
        collection: 'Retail Pilot Match Sets',
        tags: ['panty', 'panties', ...shared, `cut-${slug(panty[0])}`],
        addPrompt: [panty[1]],
        boostLabel: `${label} +5`,
        boosts: { comfort: vibes.includes('vibe-athletic') || vibes.includes('vibe-lounge') ? 5 : 3, love: 1 },
      }),
    ];
  });
}

const otherSpecs = [
  ['pilot-top-white-baby-tee', 'White Baby Tee', 'outfit', 'Retail Pilot Tops', ['shirt', 'tee', 'baby tee', 'palette-white', 'fabric-cotton', 'vibe-basic', 'occasion-everyday'], ['fitted white cotton baby tee, short sleeves, tiny ribbed collar, clean mall basic silhouette'], 'Basic tee +4'],
  ['pilot-top-black-cropped-tee', 'Black Cropped Tee', 'outfit', 'Retail Pilot Tops', ['shirt', 'tee', 'crop top', 'palette-black', 'fabric-cotton', 'vibe-basic', 'occasion-everyday'], ['black cropped cotton t-shirt, boxy short fit, clean crew neck, everyday closet staple'], 'Crop tee +4'],
  ['pilot-top-gray-oversized-tee', 'Gray Oversized Tee', 'outfit', 'Retail Pilot Tops', ['shirt', 'tee', 'oversized', 'palette-gray', 'fabric-cotton', 'vibe-lounge', 'occasion-everyday'], ['heather gray oversized cotton t-shirt, relaxed drop shoulders, soft worn-in texture'], 'Oversized +4'],
  ['pilot-top-navy-polo', 'Navy Fitted Polo', 'outfit', 'Retail Pilot Tops', ['shirt', 'polo', 'palette-navy', 'fabric-cotton', 'vibe-preppy', 'occasion-everyday'], ['navy fitted cotton polo shirt, tiny collar, short sleeves, neat preppy mall styling'], 'Polo +4'],
  ['pilot-top-pink-ribbed-tank', 'Pink Ribbed Tank', 'outfit', 'Retail Pilot Tops', ['tank', 'palette-pink', 'fabric-ribbed', 'fabric-cotton', 'vibe-cute', 'occasion-everyday'], ['baby pink ribbed tank top, fitted stretch cotton, scoop neck, clean everyday styling'], 'Tank +4'],
  ['pilot-top-white-square-bodysuit', 'White Square-Neck Bodysuit', 'outfit', 'Retail Pilot Tops', ['bodysuit', 'palette-white', 'fabric-smooth', 'vibe-basic', 'occasion-everyday'], ['white square-neck bodysuit, smooth fitted fabric, sleeveless clean neckline, tucked-in silhouette'], 'Bodysuit +5'],
  ['pilot-top-lavender-cardigan', 'Lavender Crop Cardigan', 'outfit', 'Retail Pilot Tops', ['cardigan', 'sweater', 'palette-lavender', 'fabric-knit', 'vibe-soft', 'occasion-everyday'], ['lavender cropped cardigan, small buttons, soft knit texture, sweet layering piece'], 'Cardigan +5'],
  ['pilot-top-oatmeal-front-tuck-sweater', 'Oatmeal Front-Tuck Sweater', 'outfit', 'Retail Pilot Tops', ['sweater', 'palette-cream', 'fabric-knit', 'vibe-lounge', 'occasion-fall'], ['oatmeal chunky knit sweater, slightly oversized sleeves, front hem styled for a casual half-tuck'], 'Sweater +5'],
  ['pilot-top-sage-half-zip', 'Sage Half-Zip Sweatshirt', 'outfit', 'Retail Pilot Tops', ['sweatshirt', 'half zip', 'palette-sage', 'fabric-fleece', 'vibe-athletic', 'occasion-lounge'], ['sage green half-zip sweatshirt, soft fleece, relaxed athletic fit, ribbed cuffs'], 'Half zip +5'],
  ['pilot-top-black-blazer', 'Black Soft Blazer', 'outfit', 'Retail Pilot Tops', ['blazer', 'jacket', 'palette-black', 'fabric-woven', 'vibe-office', 'occasion-office'], ['black soft tailored blazer, single button, clean lapel, polished casual office layer'], 'Blazer +6'],
  ['pilot-top-denim-jacket', 'Light Denim Jacket', 'outfit', 'Retail Pilot Tops', ['jacket', 'denim', 'palette-denim', 'fabric-denim', 'vibe-casual', 'occasion-everyday'], ['light wash denim jacket, cropped classic trucker shape, silver buttons, casual layering piece'], 'Denim +5'],
  ['pilot-top-cream-button-down', 'Cream Button-Down Shirt', 'outfit', 'Retail Pilot Tops', ['shirt', 'button down', 'palette-cream', 'fabric-poplin', 'vibe-office', 'occasion-everyday'], ['cream poplin button-down shirt, relaxed tucked-friendly cut, crisp collar, rolled sleeves'], 'Button-down +5'],
  ['pilot-top-green-cami', 'Green Satin Cami', 'outfit', 'Retail Pilot Tops', ['cami', 'palette-green', 'fabric-satin', 'vibe-glam', 'occasion-date'], ['deep green satin camisole, thin straps, soft cowl neckline, glossy going-out top'], 'Cami +5'],
  ['pilot-top-plaid-shacket', 'Plaid Flannel Shacket', 'outfit', 'Retail Pilot Tops', ['jacket', 'shirt', 'plaid', 'palette-red', 'fabric-flannel', 'vibe-casual', 'occasion-fall'], ['red and cream plaid flannel shacket, oversized button front, cozy fall layering piece'], 'Shacket +5'],

  ['pilot-pants-light-straight-jeans', 'Light Straight Jeans', 'pants', 'Retail Pilot Bottoms', ['jeans', 'denim', 'palette-denim', 'fabric-denim', 'vibe-casual', 'occasion-everyday'], ['light wash high-rise straight-leg jeans, classic five pocket styling, clean hem'], 'Straight jeans +5'],
  ['pilot-pants-dark-flare-jeans', 'Dark Flare Jeans', 'pants', 'Retail Pilot Bottoms', ['jeans', 'denim', 'palette-denim', 'fabric-denim', 'vibe-casual', 'occasion-everyday'], ['dark wash high-rise flare jeans, fitted thigh, subtle bootcut flare, polished stitching'], 'Flare jeans +5'],
  ['pilot-pants-black-leggings', 'Black Everyday Leggings', 'pants', 'Retail Pilot Bottoms', ['leggings', 'palette-black', 'fabric-performance', 'vibe-athletic', 'occasion-gym'], ['black high-waist everyday leggings, matte stretch fabric, clean ankle length'], 'Leggings +5'],
  ['pilot-pants-gray-joggers', 'Gray Fleece Joggers', 'pants', 'Retail Pilot Bottoms', ['joggers', 'sweatpants', 'palette-gray', 'fabric-fleece', 'vibe-lounge', 'occasion-lounge'], ['heather gray fleece joggers, elastic cuffs, white drawstring, soft lounge fit'], 'Joggers +5'],
  ['pilot-pants-olive-cargo', 'Olive Cargo Pants', 'pants', 'Retail Pilot Bottoms', ['cargo', 'pants', 'palette-olive', 'palette-green', 'fabric-twill', 'vibe-casual', 'occasion-everyday'], ['olive green cargo pants, relaxed straight leg, side pockets, utility waistband'], 'Cargo +5'],
  ['pilot-pants-khaki-wide-trouser', 'Khaki Wide-Leg Trouser', 'pants', 'Retail Pilot Bottoms', ['trousers', 'pants', 'palette-khaki', 'palette-tan', 'fabric-woven', 'vibe-office', 'occasion-office'], ['khaki high-waist wide-leg trouser, soft pleats, polished waistband, clean workwear drape'], 'Trouser +5'],
  ['pilot-pants-denim-cutoff-shorts', 'Denim Cutoff Shorts', 'pants', 'Retail Pilot Bottoms', ['shorts', 'denim', 'palette-denim', 'fabric-denim', 'vibe-casual', 'occasion-summer'], ['light wash denim cutoff shorts, frayed hem, high-rise waist, summer casual styling'], 'Cutoffs +5'],
  ['pilot-pants-black-biker-shorts', 'Black Biker Shorts', 'pants', 'Retail Pilot Bottoms', ['shorts', 'biker shorts', 'palette-black', 'fabric-performance', 'vibe-athletic', 'occasion-gym'], ['black high-waist biker shorts, matte performance stretch, clean mid-thigh length'], 'Biker +5'],
  ['pilot-pants-white-tennis-skirt', 'White Tennis Skirt', 'pants', 'Retail Pilot Bottoms', ['skirt', 'tennis skirt', 'palette-white', 'fabric-pleated', 'vibe-athletic', 'occasion-summer'], ['white pleated tennis skirt, high waist, built-in short lining, crisp sporty styling'], 'Tennis +5'],
  ['pilot-pants-cream-linen', 'Cream Linen Pants', 'pants', 'Retail Pilot Bottoms', ['pants', 'linen', 'palette-cream', 'fabric-linen', 'vibe-resort', 'occasion-summer'], ['cream linen drawstring pants, relaxed wide leg, airy resort texture, soft waistband'], 'Linen +5'],

  ['pilot-shoes-white-dad-sneakers', 'White Chunky Sneakers', 'shoes', 'Retail Pilot Shoes', ['sneakers', 'palette-white', 'vibe-casual', 'occasion-everyday'], ['white chunky dad sneakers, layered sole, clean sporty everyday footwear'], 'Sneakers +4'],
  ['pilot-shoes-black-ballet-flats', 'Black Ballet Flats', 'shoes', 'Retail Pilot Shoes', ['flats', 'palette-black', 'vibe-office', 'occasion-everyday'], ['black ballet flats, tiny bow, rounded toe, polished everyday shoe'], 'Flats +4'],
  ['pilot-shoes-tan-slides', 'Tan Platform Slides', 'shoes', 'Retail Pilot Shoes', ['sandals', 'slides', 'palette-tan', 'vibe-resort', 'occasion-summer'], ['tan platform slide sandals, woven strap, cushioned summer sole'], 'Slides +4'],
  ['pilot-shoes-chestnut-mini-boots', 'Chestnut Mini Boots', 'shoes', 'Retail Pilot Shoes', ['boots', 'palette-brown', 'vibe-lounge', 'occasion-fall'], ['chestnut suede mini boots, plush lining, cozy rounded ankle boot shape'], 'Mini boots +4'],
  ['pilot-shoes-red-high-tops', 'Red Canvas High-Tops', 'shoes', 'Retail Pilot Shoes', ['sneakers', 'high tops', 'palette-red', 'vibe-casual', 'occasion-everyday'], ['red canvas high-top sneakers, white rubber toe cap, casual streetwear laces'], 'High tops +4'],

  ['pilot-hosiery-white-crew-socks', 'White Crew Socks', 'hosiery', 'Retail Pilot Hosiery', ['socks', 'crew socks', 'palette-white', 'fabric-cotton', 'vibe-basic', 'occasion-everyday'], ['white cotton crew socks, ribbed cuff, subtle double stripe, clean everyday sock drawer staple'], 'Crew socks +4'],
  ['pilot-hosiery-black-sheer-tights', 'Black Sheer Tights', 'hosiery', 'Retail Pilot Hosiery', ['tights', 'palette-black', 'fabric-sheer', 'vibe-office', 'occasion-date'], ['black sheer 20-denier tights, smooth waistband, polished legwear styling'], 'Sheer tights +5'],
  ['pilot-hosiery-pearl-gray-pantyhose', 'Pearl Gray Pantyhose', 'hosiery', 'Retail Pilot Hosiery', ['pantyhose', 'palette-gray', 'fabric-sheer', 'vibe-office', 'occasion-office'], ['pearl gray sheer pantyhose, smooth control waistband, classic polished legwear'], 'Pantyhose +4'],
  ['pilot-hosiery-gray-knee-socks', 'Gray Ribbed Knee Socks', 'hosiery', 'Retail Pilot Hosiery', ['socks', 'knee socks', 'palette-gray', 'fabric-ribbed', 'vibe-lounge', 'occasion-fall'], ['heather gray ribbed knee socks, soft knit, cozy fall sock styling'], 'Knee socks +4'],
  ['pilot-hosiery-lace-ankle-socks', 'White Lace Ankle Socks', 'hosiery', 'Retail Pilot Hosiery', ['socks', 'ankle socks', 'palette-white', 'fabric-lace', 'vibe-romantic', 'occasion-everyday'], ['white lace-trim ankle socks, cotton foot, scalloped lace cuff, sweet shoe detail'], 'Lace socks +5'],

  ['pilot-accessory-reading-glasses', 'Clear Reading Glasses', 'accessory', 'Retail Pilot Accessories', ['glasses', 'reading glasses', 'palette-clear', 'vibe-office', 'occasion-everyday'], ['clear frame reading glasses, slim rectangular shape, polished smart accessory'], 'Reader +4'],
  ['pilot-accessory-tortoise-claw-clip', 'Tortoise Claw Clip', 'accessory', 'Retail Pilot Accessories', ['hair accessory', 'claw clip', 'palette-brown', 'vibe-casual', 'occasion-everyday'], ['tortoise shell claw clip, glossy acetate, medium hair accessory shape'], 'Clip +4'],
  ['pilot-accessory-pink-scrunchie', 'Pink Satin Scrunchie', 'accessory', 'Retail Pilot Accessories', ['hair accessory', 'scrunchie', 'palette-pink', 'fabric-satin', 'vibe-cute', 'occasion-lounge'], ['pink satin scrunchie, soft gathered shine, cute hair accessory'], 'Scrunchie +4'],
  ['pilot-accessory-canvas-tote', 'Canvas Market Tote', 'accessory', 'Retail Pilot Accessories', ['bag', 'tote', 'palette-cream', 'fabric-canvas', 'vibe-casual', 'occasion-everyday'], ['cream canvas market tote bag, simple handles, tiny pink bow charm, everyday carry accessory'], 'Tote +4'],
  ['pilot-accessory-black-belt', 'Black Slim Belt', 'accessory', 'Retail Pilot Accessories', ['belt', 'palette-black', 'fabric-leather', 'vibe-office', 'occasion-everyday'], ['black slim leather belt, small gold buckle, classic jeans-and-trouser accessory'], 'Belt +4'],
  ['pilot-accessory-baseball-cap', 'Cream Baseball Cap', 'accessory', 'Retail Pilot Accessories', ['hat', 'cap', 'palette-cream', 'fabric-cotton', 'vibe-casual', 'occasion-everyday'], ['cream cotton baseball cap, curved brim, tiny tonal embroidered heart'], 'Cap +4'],
  ['pilot-accessory-gold-hoops', 'Small Gold Hoop Earrings', 'accessory', 'Retail Pilot Accessories', ['jewelry', 'earrings', 'palette-gold', 'vibe-basic', 'occasion-everyday'], ['small gold hoop earrings, polished simple jewelry, everyday shine'], 'Hoops +4'],

  ['pilot-swim-black-underwire-bikini', 'Black Underwire Bikini', 'swim', 'Retail Pilot Swim', ['swim', 'bikini', 'palette-black', 'fabric-swim', 'vibe-glam', 'occasion-beach'], ['black underwire bikini set, supportive balconette swim top, matching mid-rise bottom, poolside styling'], 'Bikini +5'],
  ['pilot-swim-cobalt-one-piece', 'Cobalt One-Piece Suit', 'swim', 'Retail Pilot Swim', ['swim', 'one-piece', 'palette-blue', 'fabric-swim', 'vibe-resort', 'occasion-beach'], ['cobalt blue one-piece swimsuit, square neckline, medium coverage, clean resort styling'], 'One-piece +5'],
  ['pilot-swim-floral-balconette', 'Floral Balconette Bikini', 'swim', 'Retail Pilot Swim', ['swim', 'bikini', 'floral', 'palette-pink', 'fabric-swim', 'vibe-romantic', 'occasion-beach'], ['pink floral balconette bikini set, tiny flower print, matching cheeky bottom, sunny cabana styling'], 'Floral swim +5'],
  ['pilot-swim-white-linen-coverup', 'White Linen Cover-Up', 'swim', 'Retail Pilot Swim', ['swim', 'cover-up', 'palette-white', 'fabric-linen', 'vibe-resort', 'occasion-beach'], ['white linen beach cover-up shirt dress, rolled sleeves, airy resort layer worn over swim'], 'Cover-up +5'],
  ['pilot-swim-red-high-waist', 'Red High-Waist Bikini', 'swim', 'Retail Pilot Swim', ['swim', 'bikini', 'palette-red', 'fabric-swim', 'vibe-retro', 'occasion-beach'], ['red high-waist bikini set, retro bottom coverage, halter swim top, classic pool styling'], 'Retro swim +5'],
  ['pilot-swim-striped-rashguard', 'Striped Rashguard Set', 'swim', 'Retail Pilot Swim', ['swim', 'rashguard', 'stripe', 'palette-blue', 'fabric-swim', 'vibe-athletic', 'occasion-beach'], ['blue and white striped cropped rashguard swim set, sporty long sleeves, matching swim bottom'], 'Surf set +5'],
  ['pilot-swim-green-cheeky-bikini', 'Green Cheeky Bikini', 'swim', 'Retail Pilot Swim', ['swim', 'bikini', 'palette-green', 'fabric-swim', 'vibe-resort', 'occasion-beach'], ['emerald green cheeky bikini set, triangle top, tie-side swim bottom, tropical resort styling'], 'Green swim +5'],

  ['pilot-makeup-brown-mascara-glow', 'Brown Mascara Glow', 'makeup', 'Retail Pilot Beauty', ['makeup', 'palette-brown', 'vibe-natural', 'occasion-everyday'], ['natural makeup with soft brown mascara, brushed brows, peachy skin glow, clear lip gloss'], 'Mascara +4'],
  ['pilot-makeup-berry-gloss', 'Berry Gloss Glam', 'makeup', 'Retail Pilot Beauty', ['makeup', 'palette-berry', 'vibe-romantic', 'occasion-date'], ['berry lip gloss makeup, soft rose blush, subtle mauve shimmer eyes, polished date-night glow'], 'Berry +5'],
  ['pilot-nails-short-gray-gloss', 'Short Gray Gloss Nails', 'nails', 'Retail Pilot Beauty', ['nails', 'palette-gray', 'vibe-basic', 'occasion-everyday'], ['short rounded cool gray glossy manicure, matching gray pedicure, clean everyday nail finish'], 'Gray nails +4'],
  ['pilot-nails-pink-chrome-almond', 'Pink Chrome Almond Nails', 'nails', 'Retail Pilot Beauty', ['nails', 'palette-pink', 'vibe-glam', 'occasion-date'], ['medium almond pink chrome nails, pearly reflective finish, matching soft pink pedicure'], 'Chrome +5'],
].map(([id, name, slot, collection, tags, addPrompt, boostLabel]) => makeItem({
  id,
  name,
  slot,
  collection,
  tags: ['pilot-100', ...tags],
  addPrompt,
  boostLabel,
  boosts: slot === 'makeup' || slot === 'nails' ? { reputation: 3, fame: 1 } : { reputation: 2, comfort: 2 },
}));

const SPECS = [...underwearSpecs(), ...otherSpecs];
if (SPECS.length !== 100) {
  throw new Error(`Expected 100 pilot specs, got ${SPECS.length}`);
}

function groupFor(spec) {
  if (spec.slot === 'bra') return 'bras';
  if (spec.slot === 'panty') return 'panties';
  if (spec.slot === 'outfit') return 'tops';
  if (spec.slot === 'pants') return 'bottoms';
  if (spec.slot === 'shoes') return 'shoes';
  if (spec.slot === 'hosiery') return 'hosiery';
  if (spec.slot === 'accessory') return 'accessories';
  if (spec.slot === 'swim') return 'swim';
  return 'beauty';
}

function itemNoun(spec) {
  if (spec.slot === 'bra') return 'retail bra product';
  if (spec.slot === 'panty') return 'retail underwear product';
  if (spec.slot === 'hosiery') return 'hosiery product';
  if (spec.slot === 'swim') return 'swimwear product';
  if (spec.slot === 'makeup') return 'makeup look product card';
  if (spec.slot === 'nails') return 'nail style product card';
  return 'women fashion product';
}

function promptFor(spec) {
  const noPerson = ['bra', 'panty'].includes(spec.slot)
    ? 'No person, no model, no mannequin. Product-only flat lay.'
    : 'No person, no model, no face. Use hanger, flat lay, boutique product display, or product-only styling.';
  return [
    'Premium mobile game unlock item card in the Cotton Club closet-card visual system.',
    `Subject: item-only ${itemNoun(spec)} for "${spec.name}".`,
    `Exact design: ${spec.addPrompt.join(' ')}.`,
    `Match metadata to express visually: ${spec.tags.filter(tag => !tag.startsWith('pilot')).join(', ')}.`,
    noPerson,
    'Glossy pale pink satin background, white lace trim border, tiny ribbon bow accent, pearl dots, soft studio shadows, premium collectible closet-card composition.',
    'Centered product, full silhouette visible, accurate cut, accurate material, crisp detail, generous padding, consistent title-card crop.',
    'Vertical 3:4. No text, no logo, no watermark, no UI chrome, no numbers, no labels.',
  ].join(' ');
}

function safeText(text) {
  return text
    .replace(/\bnude\b/gi, 'neutral')
    .replace(/\bskin[- ]?tone\b/gi, 'neutral')
    .replace(/\bpush[- ]?up\b/gi, 'structured')
    .replace(/\bplunge\b/gi, 'deep neckline')
    .replace(/\bbalconette\b/gi, 'structured cup')
    .replace(/\bdemi\b/gi, 'soft cup')
    .replace(/\bthong\b/gi, 'minimal brief')
    .replace(/\bbrief\b/gi, 'bottomwear garment')
    .replace(/\bbikini\b/gi, 'two-piece garment')
    .replace(/\bhipster\b/gi, 'low-rise garment')
    .replace(/\bboyshort\b/gi, 'short-cut garment')
    .replace(/\bcheeky\b/gi, 'curved-cut garment')
    .replace(/\bbrazilian\b/gi, 'curved-cut garment')
    .replace(/\btanga\b/gi, 'side-strap garment')
    .replace(/\bhigh[- ]?leg\b/gi, 'high-cut')
    .replace(/\bpanty|panties\b/gi, 'underwear bottom')
    .replace(/\bbra|bralette\b/gi, 'support top');
}

function safePromptFor(spec) {
  const safeTags = spec.tags
    .filter(tag => !['bra', 'panty', 'panties'].includes(tag))
    .map(tag => safeText(tag));
  const subject = spec.slot === 'bra'
    ? 'support-top garment'
    : spec.slot === 'panty'
      ? 'underwear-bottom garment'
      : itemNoun(spec);
  return [
    'Premium mobile game unlock item card in a soft pink fashion closet-card visual system.',
    `Subject: item-only ${subject} for "${safeText(spec.name)}".`,
    `Exact retail design notes: ${safeText(spec.addPrompt.join(' '))}.`,
    `Visual metadata: ${safeTags.join(', ')}.`,
    'Flat lay product card. No person, no model, no mannequin, no face.',
    'Glossy pale pink satin background, white lace trim border, tiny ribbon bow accent, pearl dots, soft studio shadows.',
    'Centered garment, full silhouette visible, accurate cut, accurate material, crisp detail, generous padding.',
    'Vertical 3:4. No text, no logo, no watermark, no UI chrome, no numbers, no labels.',
  ].join(' ');
}

function imageUrlFromOutput(output) {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) return output.find(item => typeof item === 'string') || null;
  if (output && typeof output === 'object') {
    for (const key of ['url', 'image', 'image_url', 'output']) {
      const found = imageUrlFromOutput(output[key]);
      if (found) return found;
    }
  }
  return null;
}

async function createPrediction(prompt) {
  const body = JSON.stringify({
    input: {
      prompt,
      go_fast: false,
      num_outputs: 1,
      aspect_ratio: '3:4',
      output_format: 'png',
      output_quality: 90,
      num_inference_steps: 4,
    },
  });
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const response = await fetch(REPLICATE_IMAGE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=5',
      },
      body,
    });
    const text = await response.text();
    if (response.ok) return JSON.parse(text);
    if (response.status === 429) {
      let retryAfter = 8;
      try { retryAfter = Number(JSON.parse(text).retry_after || retryAfter); } catch {}
      const wait = Math.min(24, Math.max(4, retryAfter + 2));
      console.log(`rate limited; waiting ${wait}s`);
      await new Promise(resolve => setTimeout(resolve, wait * 1000));
      continue;
    }
    throw new Error(`Replicate ${response.status}: ${text.slice(0, 700)}`);
  }
  throw new Error('Replicate throttled too many times');
}

async function pollPrediction(prediction) {
  for (let attempt = 0; attempt < 44; attempt += 1) {
    if (prediction.status === 'succeeded') {
      const url = imageUrlFromOutput(prediction.output);
      if (!url) throw new Error('Replicate succeeded but returned no image URL');
      return { prediction, url };
    }
    if (prediction.status === 'failed' || prediction.status === 'canceled') {
      throw new Error(`Replicate ${prediction.status}: ${JSON.stringify(prediction.error || {})}`);
    }
    if (!prediction.urls?.get) throw new Error('Replicate did not return a polling URL');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const response = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Replicate poll ${response.status}: ${text.slice(0, 700)}`);
    prediction = JSON.parse(text);
  }
  throw new Error('Replicate generation timed out');
}

async function saveUrl(url, outPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download ${response.status}`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(await response.arrayBuffer()));
}

function outputPath(spec) {
  return path.join(OUT_ROOT, groupFor(spec), `${spec.id}.png`);
}

async function generateMissing() {
  if (!REPLICATE_TOKEN) throw new Error('Missing REPLICATE_TOKEN / EXPO_PUBLIC_REPLICATE_TOKEN in .env.local');
  const manifest = {
    generatedAt: new Date().toISOString(),
    generator: `replicate-${MODEL}`,
    count: SPECS.length,
    purpose: 'Cotton Club 100-item retail pilot with matching metadata.',
    items: [],
  };
  for (let i = 0; i < SPECS.length; i += 1) {
    const spec = SPECS[i];
    const outPath = outputPath(spec);
    const metaPath = path.join(OUT_ROOT, 'meta', `${spec.id}.json`);
    if (fs.existsSync(outPath)) {
      console.log(`[${i + 1}/${SPECS.length}] skip ${spec.name}`);
      manifest.items.push({ id: spec.id, name: spec.name, slot: spec.slot, path: outPath });
      continue;
    }
    const prompts = [promptFor(spec), safePromptFor(spec)];
    let prompt = prompts[0];
    let prediction;
    let url;
    for (let variant = 0; variant < prompts.length; variant += 1) {
      prompt = prompts[variant];
      try {
        console.log(`[${i + 1}/${SPECS.length}] generating ${spec.name}${variant ? ' (safe retry)' : ''}`);
        const created = await createPrediction(prompt);
        const result = await pollPrediction(created);
        prediction = result.prediction;
        url = result.url;
        break;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (variant < prompts.length - 1 && /nsfw|safety|safe/i.test(message)) {
          console.log(`safety filtered; retrying ${spec.name} with safer product prompt`);
          continue;
        }
        throw err;
      }
    }
    if (!prediction || !url) throw new Error(`No image returned for ${spec.name}`);
    await saveUrl(url, outPath);
    fs.mkdirSync(path.dirname(metaPath), { recursive: true });
    fs.writeFileSync(metaPath, JSON.stringify({ ...spec, model: MODEL, prompt, predictionId: prediction.id || null, output: outPath }, null, 2) + '\n');
    manifest.items.push({ id: spec.id, name: spec.name, slot: spec.slot, path: outPath });
  }
  fs.writeFileSync(path.join(OUT_ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

function quickItemLine(spec) {
  return `  quickClosetItem(${js(spec.id)}, ${js(spec.name)}, ${js(spec.slot)}, ${js(spec.collection)}, ${js(spec.tags)}, ${js(spec.addPrompt)}, ${js(spec.boostLabel)}, ${JSON.stringify(spec.boosts)}),`;
}

function writeDataBlock(specs = SPECS) {
  const lines = specs.map(quickItemLine).join('\n');
  const block = `  // <${DATA_MARKER}>\n${lines}\n  // </${DATA_MARKER}>`;
  let text = fs.readFileSync(DATA_PATH, 'utf8');
  const start = `  // <${DATA_MARKER}>`;
  const end = `  // </${DATA_MARKER}>`;
  const existing = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  if (existing.test(text)) {
    text = text.replace(existing, block);
  } else {
    const anchor = '  // </codex-sports-cotton-drop-2026-05-11>\n];';
    if (!text.includes(anchor)) throw new Error('Missing sports cotton data anchor');
    text = text.replace(anchor, `  // </codex-sports-cotton-drop-2026-05-11>\n${block}\n];`);
  }
  fs.writeFileSync(DATA_PATH, text);
}

function writeArtBlock(specs = SPECS) {
  const lines = specs.map(spec => {
    const rel = './' + path.relative(ROOT, outputPath(spec)).replace(/\\/g, '/');
    return `  ${js(spec.id)}: require(${js(rel)}) as ImageSourcePropType,`;
  }).join('\n');
  const block = `  // <${ART_MARKER}>\n${lines}\n  // </${ART_MARKER}>`;
  let text = fs.readFileSync(APP_PATH, 'utf8');
  const start = `  // <${ART_MARKER}>`;
  const end = `  // </${ART_MARKER}>`;
  const existing = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  if (existing.test(text)) {
    text = text.replace(existing, block);
  } else {
    const anchor = '  // </codex-sports-cotton-drop-2026-05-11-art>\n};';
    if (!text.includes(anchor)) throw new Error('Missing sports cotton art anchor');
    text = text.replace(anchor, `  // </codex-sports-cotton-drop-2026-05-11-art>\n${block}\n};`);
  }
  fs.writeFileSync(APP_PATH, text);
}

(async () => {
  const wireOnly = process.argv.includes('--wire-only');
  const generateOnly = process.argv.includes('--generate-only');
  const wireCompleted = process.argv.includes('--wire-completed');
  const specsToWire = wireCompleted ? SPECS.filter(spec => fs.existsSync(outputPath(spec))) : SPECS;
  if (!wireOnly) {
    updateJob(`Generation started: ${SPECS.length} Flux Schnell item cards.`);
    await generateMissing();
  }
  if (!generateOnly) {
    writeDataBlock(specsToWire);
    writeArtBlock(specsToWire);
    updateJob(`Wired ${specsToWire.length}${wireCompleted ? ' completed' : ''} pilot items into data/gameContent.ts and App.tsx ITEM_ART.`);
  }
  console.log(`retail pilot ready: ${specsToWire.length} wired items (${SPECS.length} total specs)`);
})().catch(error => {
  updateJob(`Pilot generation failed: ${error.message}`, 'blocked');
  console.error(error.stack || error.message);
  process.exit(1);
});
