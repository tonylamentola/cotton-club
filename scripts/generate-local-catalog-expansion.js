const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = '/Users/anthonylamentola/glowup-game';
const DATA_PATH = path.join(ROOT, 'data/gameContent.ts');
const APP_PATH = path.join(ROOT, 'App.tsx');
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_ROOT = path.join(ROOT, 'assets/generated/local/item-cards/catalog-expansion-2026-05-10');
const DATA_MARKER = 'codex-catalog-expansion-2026-05-10';
const ART_MARKER = 'codex-catalog-expansion-2026-05-10-art';

const items = [
  ['bra-cloudwalk-light-demi', 'Cloudwalk Light Demi Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'demi', 'light', 'sheer', 'pink', 'chiffon'], ['pale blush pink light demi bra, lightly sheer chiffon overlay, opaque satin cup lining, tiny pearl straps, soft mid-2000s runway boudoir mood'], 'Light demi +7', { love: 4, fame: 3 }],
  ['panty-cloudwalk-light-cheeky', 'Cloudwalk Light Cheeky Panty', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'cheeky', 'light', 'sheer', 'pink', 'chiffon'], ['pale blush pink light cheeky panty, lightly sheer chiffon side panels, opaque center lining, pearl waistband detail, soft cloudlike runway drawer styling'], 'Light cheeky +7', { love: 4, fame: 3 }],
  ['bra-champagne-halo-balconette', 'Champagne Halo Balconette', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'balconette', 'champagne', 'satin', 'opaque', 'gold'], ['champagne satin balconette bra, opaque molded cups, tiny gold halo rings at straps, ivory lace edge, glossy angel-runway styling'], 'Halo polish +8', { reputation: 4, fame: 4 }],
  ['panty-champagne-halo-tanga', 'Champagne Halo Tanga', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'tanga', 'champagne', 'satin', 'opaque', 'gold'], ['champagne satin tanga panty, opaque front, high-leg side straps with tiny gold halo rings, ivory lace trim, polished runway lingerie drawer look'], 'Halo tanga +8', { reputation: 4, fame: 4 }],
  ['bra-peacock-plume-bustier', 'Peacock Plume Bustier Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'bustier', 'teal', 'peacock', 'pattern', 'rare'], ['teal peacock-feather patterned bustier bra, structured longline shape, jewel green satin panels, tiny gold piping, theatrical boudoir energy'], 'Plume drama +9', { fame: 6, reputation: 3 }],
  ['panty-peacock-plume-thong', 'Peacock Plume Thong', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'thong', 'teal', 'peacock', 'pattern', 'rare'], ['teal peacock-feather patterned thong, narrow back coverage, jewel satin front, gold elastic, bold runway drawer styling'], 'Plume thong +9', { fame: 6, love: 3 }],
  ['bra-candy-stripe-demi', 'Candy Stripe Demi Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'demi', 'stripe', 'pink', 'white', 'light'], ['pink and white candy-stripe demi bra, light cotton-satin fabric, opaque cups, tiny crystal bow, playful mid-2000s runway sweetness'], 'Candy demi +7', { love: 4, fame: 3 }],
  ['panty-candy-stripe-v-string', 'Candy Stripe V-String', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'v-string', 'stripe', 'pink', 'white', 'light'], ['pink and white candy-stripe v-string panty, light cotton-satin front, narrow string sides, tiny crystal bow, playful sweet runway styling'], 'Candy string +7', { love: 4, fame: 3 }],
  ['bra-midnight-wing-longline', 'Midnight Wing Longline Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'longline', 'midnight', 'star', 'dark', 'rare'], ['midnight navy longline bra with tiny silver wing-and-star pattern, lightly sheer mesh upper edge, opaque satin lower cups, moonlit runway styling'], 'Midnight wing +9', { fame: 6, reputation: 3 }],
  ['panty-midnight-wing-bikini', 'Midnight Wing Bikini Panty', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'bikini', 'midnight', 'star', 'dark', 'rare'], ['midnight navy bikini panty with tiny silver wing-and-star pattern, opaque satin center, lightly sheer mesh hips, moonlit boudoir drawer styling'], 'Midnight bikini +8', { fame: 5, reputation: 3 }],
  ['bra-orchid-lace-triangle', 'Orchid Lace Triangle Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'triangle', 'orchid', 'floral', 'lace', 'light'], ['orchid lavender triangle bra, light floral lace over opaque lining, tiny satin straps, botanical boudoir runway softness'], 'Orchid lace +7', { love: 4, reputation: 3 }],
  ['panty-orchid-lace-string', 'Orchid Lace String Panty', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'string', 'orchid', 'floral', 'lace', 'light'], ['orchid lavender string panty, light floral lace front over opaque lining, narrow satin side strings, botanical boudoir runway softness'], 'Orchid string +7', { love: 4, reputation: 3 }],
  ['bra-snowlight-sequin-demi', 'Snowlight Sequin Demi Bra', 'bra', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'bra', 'demi', 'white', 'sequin', 'light', 'winter'], ['snow white demi bra with tiny iridescent sequin scatter, light sheer tulle overlay, opaque satin cups, frosted runway angel styling'], 'Snowlight +8', { fame: 5, reputation: 3 }],
  ['panty-snowlight-sequin-boyshort', 'Snowlight Sequin Boyshort', 'panty', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'panty', 'boyshort', 'white', 'sequin', 'light', 'winter'], ['snow white boyshort panty with tiny iridescent sequin scatter, light sheer tulle edge, opaque center, frosted runway drawer styling'], 'Snowlight short +8', { fame: 5, comfort: 3 }],
  ['lingerie-kit-velvet-curtain-angel', 'Velvet Curtain Angel Kit', 'outfit', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'lingerie', 'full-attire', 'velvet', 'plum', 'rare'], ['full lingerie kit: deep plum velvet balconette bra, matching high-waist panty, sheer theatre-curtain capelet, tiny gold wing charm; full-attire rule, this complete kit is the only visible wardrobe'], 'Curtain kit +10', { fame: 7, reputation: 3 }],
  ['lingerie-kit-champagne-runway', 'Champagne Runway Kit', 'outfit', 'Boudoir Angel Era', ['boudoir', 'angel-era', 'lingerie', 'full-attire', 'champagne', 'satin', 'rare'], ['full lingerie kit: champagne satin demi bra, matching tanga, pearl garter straps, soft ivory shrug; full-attire rule, this complete kit is the only visible wardrobe'], 'Runway kit +10', { fame: 6, love: 4 }],

  ['tee-ivory-baby-rib', 'Ivory Baby Rib Tee', 'outfit', 'Mall Closet Basics', ['shirt', 'tee', 'ivory', 'ribbed', 'casual', 'basic'], ['ivory baby rib fitted t-shirt, soft cotton stretch, tiny scoop neck, everyday mall-basics styling worn over bra'], 'Basic polish +4', { comfort: 3, reputation: 1 }],
  ['tee-pastel-butterfly-graphic', 'Pastel Butterfly Graphic Tee', 'outfit', 'Mall Closet Basics', ['shirt', 'tee', 'graphic', 'pastel', 'butterfly', 'casual'], ['white cotton graphic tee with pastel butterfly print, slightly shrunken fit, soft sleeve cap, casual mall-store styling'], 'Butterfly +4', { love: 3, comfort: 1 }],
  ['tee-blue-varsity-ringer', 'Blue Varsity Ringer Tee', 'outfit', 'Mall Closet Basics', ['shirt', 'tee', 'blue', 'ringer', 'varsity', 'casual'], ['white ringer tee with powder blue collar and sleeve trim, tiny varsity-style chest mark, fitted casual cotton'], 'Varsity +4', { comfort: 2, fame: 2 }],
  ['tee-black-cropped-logo', 'Black Cropped Logo Tee', 'outfit', 'Mall Closet Basics', ['shirt', 'tee', 'black', 'cropped', 'logo', 'casual'], ['black cropped cotton logo tee with tiny pink boutique wordmark, fitted short sleeves, casual street mall styling'], 'Logo crop +5', { fame: 4, comfort: 1 }],
  ['top-white-eyelet-cami', 'White Eyelet Cami', 'outfit', 'Mall Closet Basics', ['top', 'cami', 'white', 'eyelet', 'summer', 'light'], ['white cotton eyelet camisole, light airy fabric, opaque lining, tiny scalloped straps, sweet summer mall styling'], 'Eyelet +5', { reputation: 3, love: 2 }],
  ['top-coral-smocked-tube', 'Coral Smocked Tube Top', 'outfit', 'Mall Closet Basics', ['top', 'tube top', 'coral', 'smocked', 'summer'], ['coral smocked tube top, stretchy gathered fabric, cropped summer silhouette, worn over bra or swim layer'], 'Summer +5', { fame: 3, love: 2 }],
  ['top-green-floral-babydoll', 'Green Floral Babydoll Top', 'outfit', 'Mall Closet Basics', ['top', 'floral', 'green', 'babydoll', 'spring'], ['sage green floral babydoll top, empire seam, flutter sleeves, soft cotton voile with opaque lining'], 'Floral +5', { love: 3, reputation: 2 }],
  ['top-gray-thermal-long-sleeve', 'Gray Thermal Long Sleeve', 'outfit', 'Mall Closet Basics', ['shirt', 'thermal', 'gray', 'long sleeve', 'fall'], ['heather gray waffle thermal long sleeve shirt, fitted body, tiny buttons at neckline, casual fall layering'], 'Thermal +4', { comfort: 4 }],
  ['hoodie-navy-zip-fleece', 'Navy Zip Fleece Hoodie', 'outfit', 'Mall Closet Basics', ['hoodie', 'navy', 'zip', 'fleece', 'casual'], ['navy fleece zip hoodie, zipper worn closed enough over a white tank, kangaroo pockets, soft everyday mall basic'], 'Fleece +5', { comfort: 5 }],
  ['hoodie-pink-cropped-pullover', 'Pink Cropped Pullover Hoodie', 'outfit', 'Mall Closet Basics', ['hoodie', 'pink', 'cropped', 'fleece', 'casual'], ['baby pink cropped pullover hoodie, soft fleece, drawstrings, rib hem, playful casual styling worn over a tank'], 'Cropped cozy +5', { comfort: 4, love: 1 }],
  ['sweater-lilac-open-cardigan', 'Lilac Open Cardigan', 'outfit', 'Mall Closet Basics', ['sweater', 'cardigan', 'lilac', 'spring', 'casual'], ['lilac open-front cardigan worn over a fitted white cami, pearl buttons, soft lightweight knit'], 'Lilac layer +5', { love: 3, comfort: 2 }],
  ['sweater-cream-quarter-zip', 'Cream Quarter-Zip Sweater', 'outfit', 'Mall Closet Basics', ['sweater', 'cream', 'quarter zip', 'fall', 'casual'], ['cream quarter-zip sweater, ribbed collar, relaxed old-navy-style fleece-knit basic, zipper pulled modestly high'], 'Quarter zip +5', { comfort: 4, reputation: 1 }],
  ['jeans-light-wash-bootcut', 'Light Wash Bootcut Jeans', 'pants', 'Mall Closet Basics', ['jeans', 'denim', 'light wash', 'bootcut', 'casual'], ['light wash bootcut jeans, mid-rise waist, soft worn denim, classic pocket stitching, everyday mall denim styling'], 'Bootcut +5', { comfort: 3, reputation: 2 }],
  ['jeans-dark-skinny', 'Dark Skinny Jeans', 'pants', 'Mall Closet Basics', ['jeans', 'denim', 'dark wash', 'skinny', 'casual'], ['dark indigo skinny jeans, clean ankle length, minimal distressing, polished everyday denim'], 'Dark denim +5', { reputation: 3, comfort: 2 }],
  ['pants-khaki-wide-leg-chino', 'Khaki Wide-Leg Chinos', 'pants', 'Mall Closet Basics', ['pants', 'khaki', 'chino', 'wide leg', 'casual'], ['khaki wide-leg chino pants, high waist, clean pleats, casual old-navy-inspired cotton twill'], 'Chino +5', { reputation: 3, comfort: 2 }],
  ['pants-olive-cargo-pocket', 'Olive Cargo Pocket Pants', 'pants', 'Mall Closet Basics', ['pants', 'cargo', 'olive', 'pockets', 'casual'], ['olive cargo pants, roomy straight leg, flap pockets, cotton twill, casual utility mall styling'], 'Cargo +5', { comfort: 3, fame: 2 }],
  ['shorts-denim-cutoff-light', 'Light Denim Cutoff Shorts', 'pants', 'Mall Closet Basics', ['shorts', 'denim', 'cutoff', 'light wash', 'summer'], ['light wash denim cutoff shorts, frayed hem, mid-rise waist, classic five-pocket summer styling worn over underwear'], 'Cutoffs +5', { fame: 3, comfort: 2 }],
  ['shorts-pink-sweat', 'Pink Sweat Shorts', 'pants', 'Mall Closet Basics', ['shorts', 'pink', 'sweatshorts', 'fleece', 'casual'], ['baby pink fleece sweat shorts, drawstring waist, soft rounded hem, cozy casual lounge styling'], 'Sweat shorts +5', { comfort: 5 }],
  ['skirt-cream-cargo-mini', 'Cream Cargo Mini Skirt', 'pants', 'Mall Closet Basics', ['skirt', 'cream', 'cargo', 'mini', 'casual'], ['cream cargo mini skirt, flap pockets, cotton twill, short structured mall-fashion silhouette worn over underwear'], 'Cargo mini +5', { fame: 3, comfort: 2 }],
  ['leggings-black-flare-yoga', 'Black Flare Yoga Leggings', 'pants', 'Mall Closet Basics', ['leggings', 'black', 'flare', 'yoga', 'casual'], ['black flare yoga leggings, high waist, smooth matte stretch fabric, everyday studio-to-mall styling'], 'Yoga flare +5', { comfort: 5 }],
  ['shoes-white-slip-on-canvas', 'White Slip-On Canvas Shoes', 'shoes', 'Mall Closet Basics', ['shoes', 'white', 'canvas', 'slip-on', 'casual'], ['white canvas slip-on sneakers, rubber sole, clean everyday mall basic footwear'], 'Slip-ons +4', { comfort: 4 }],
  ['shoes-brown-ankle-boots', 'Brown Ankle Boots', 'shoes', 'Mall Closet Basics', ['shoes', 'brown', 'boots', 'ankle', 'fall'], ['brown faux-suede ankle boots, low stacked heel, almond toe, fall mall outfit staple'], 'Boots +5', { reputation: 3, comfort: 2 }],
  ['shoes-silver-party-heels', 'Silver Party Heels', 'shoes', 'Mall Closet Basics', ['shoes', 'silver', 'heels', 'party', 'shine'], ['silver strappy party heels, slim heel, metallic shine, date-night mall boutique styling'], 'Party heels +6', { fame: 5, love: 1 }],
  ['shoes-pink-platform-flipflops', 'Pink Platform Flip-Flops', 'shoes', 'Mall Closet Basics', ['shoes', 'pink', 'platform', 'flip flops', 'summer'], ['pink platform flip-flops, glossy strap, chunky foam sole, playful summer mall accessory'], 'Flip-flop +4', { comfort: 3, love: 1 }],

  ['socks-white-lace-crew', 'White Lace Crew Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'white', 'lace', 'crew', 'light'], ['white cotton crew socks with light lace cuff, opaque ribbed knit, tiny satin bow, sweet closet detail'], 'Lace socks +4', { comfort: 3, love: 1 }],
  ['socks-gray-varsity-stripe', 'Gray Varsity Stripe Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'gray', 'varsity', 'stripe', 'crew'], ['heather gray crew socks with navy varsity stripes, opaque athletic cotton, casual sneaker styling'], 'Varsity socks +4', { comfort: 4 }],
  ['socks-pastel-check-anklet', 'Pastel Checker Anklets', 'hosiery', 'Sock Drawer Patterns', ['socks', 'pastel', 'checker', 'ankle', 'pattern'], ['pastel pink and mint checkerboard anklet socks, soft cotton, white rib cuff, playful pattern'], 'Checker +4', { love: 2, comfort: 2 }],
  ['socks-black-star-mesh', 'Black Star Mesh Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'black', 'mesh', 'star', 'sheer'], ['black sheer mesh ankle socks with tiny silver stars, light transparency, scalloped cuff'], 'Star mesh +5', { fame: 4, love: 1 }],
  ['socks-pumpkin-crew', 'Pumpkin Crew Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'orange', 'pumpkin', 'halloween', 'crew'], ['cream crew socks with tiny orange pumpkin pattern, opaque cotton, orange cuff stripe, Halloween drawer detail'], 'Pumpkin socks +4', { comfort: 3, fame: 1 }],
  ['socks-candy-corn-knee', 'Candy Corn Knee Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'knee socks', 'candy corn', 'halloween', 'stripe'], ['white knee socks with orange and yellow candy-corn stripes, opaque cotton, playful Halloween pattern'], 'Candy corn +5', { fame: 3, comfort: 2 }],
  ['socks-lavender-ribbed-thigh', 'Lavender Ribbed Thigh Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'thigh-high', 'lavender', 'ribbed', 'cozy'], ['lavender ribbed thigh-high socks, opaque soft knit, gentle stretch cuff, cozy closet staple'], 'Lavender thigh +5', { comfort: 4, love: 1 }],
  ['socks-blue-cloud-crew', 'Blue Cloud Crew Socks', 'hosiery', 'Sock Drawer Patterns', ['socks', 'blue', 'cloud', 'crew', 'cute'], ['powder blue crew socks with tiny white cloud pattern, opaque cotton, white cuff stripes'], 'Cloud socks +4', { love: 2, comfort: 2 }],
  ['tights-spiderweb-sheer', 'Spiderweb Sheer Tights', 'hosiery', 'Sock Drawer Patterns', ['tights', 'black', 'spiderweb', 'halloween', 'sheer'], ['black sheer tights with subtle spiderweb pattern, light 20-denier transparency, Halloween fashion texture'], 'Web tights +6', { fame: 5, reputation: 1 }],
  ['tights-pink-heart-fishnet', 'Pink Heart Fishnet Tights', 'hosiery', 'Sock Drawer Patterns', ['tights', 'pink', 'fishnet', 'heart', 'pattern'], ['pink fishnet tights with tiny heart-shaped mesh rhythm, playful patterned hosiery, high waist band'], 'Heart net +6', { fame: 4, love: 2 }],

  ['costume-glitter-witch-dress', 'Glitter Witch Dress', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'witch', 'black', 'purple', 'dress', 'full-attire'], ['full Halloween costume: black glitter witch mini dress, purple corset waist, moon-star sleeves, matching witch hat and boots; full-attire rule, this costume is the only visible wardrobe'], 'Witch +8', { fame: 6, adventureLuck: 2 }],
  ['costume-pumpkin-spice-romper', 'Pumpkin Spice Romper', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'pumpkin', 'orange', 'romper', 'full-attire'], ['full Halloween costume: orange pumpkin-spice romper with puff sleeves, green vine belt, opaque shorts, playful autumn costume styling; full-attire rule, hides other clothing'], 'Pumpkin +7', { love: 3, fame: 4 }],
  ['costume-vampire-velvet-cape', 'Velvet Vampire Cape Dress', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'vampire', 'red', 'black', 'velvet', 'full-attire'], ['full Halloween costume: black velvet vampire mini dress with red satin-lined cape, lace collar, opaque bodice, gothic theatre styling; full-attire rule, only this appears'], 'Vampire +8', { fame: 6, reputation: 2 }],
  ['costume-black-cat-velvet-set', 'Black Cat Velvet Set', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'cat', 'black', 'velvet', 'full-attire'], ['full Halloween costume: black velvet cat bodysuit with tail, cat-ear headband, gloves, and boots integrated; full-attire rule, replaces all separate visible wardrobe'], 'Black cat +8', { fame: 6, love: 2 }],
  ['costume-space-cadet-silver', 'Silver Space Cadet Costume', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'space', 'silver', 'metallic', 'full-attire'], ['full Halloween costume: silver metallic space cadet mini dress, white go-go boots, star belt, opaque futuristic styling; full-attire rule, hides other clothing'], 'Space +8', { fame: 7, reputation: 1 }],
  ['costume-pirate-corset-dress', 'Pirate Corset Dress', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'pirate', 'corset', 'brown', 'cream', 'full-attire'], ['full Halloween costume: brown pirate corset dress with cream poet sleeves, striped sash, boots, and tiny tricorn hat; full-attire rule, only this appears'], 'Pirate +7', { fame: 5, adventureLuck: 2 }],
  ['costume-fairy-moonlit-tutu', 'Moonlit Fairy Tutu', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'fairy', 'tutu', 'lavender', 'full-attire'], ['full Halloween costume: lavender moonlit fairy tutu dress, sheer wing cape, opaque bodice, star wand accessory, pastel fantasy styling; full-attire rule, only this appears'], 'Fairy +8', { love: 4, fame: 4 }],
  ['costume-retro-devil-red', 'Retro Devil Costume', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'devil', 'red', 'retro', 'full-attire'], ['full Halloween costume: retro red devil mini dress with heart-tail belt, small horn headband, gloves, glossy boots; full-attire rule, this costume is the only visible wardrobe'], 'Devil +8', { fame: 6, love: 2 }],
  ['costume-skeleton-bodysuit', 'Cute Skeleton Bodysuit', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'skeleton', 'black', 'white', 'full-attire'], ['full Halloween costume: black opaque skeleton-print bodysuit with white bone graphic, matching gloves and boots, cute not scary styling; full-attire rule, replaces wardrobe'], 'Skeleton +7', { fame: 5, comfort: 2 }],
  ['costume-cowgirl-glitter', 'Glitter Cowgirl Costume', 'outfit', 'Halloween Costume Rack', ['costume', 'halloween', 'cowgirl', 'pink', 'glitter', 'full-attire'], ['full Halloween costume: pink glitter cowgirl vest and skirt set, white fringe, rhinestone belt, matching cowboy hat and boots; full-attire rule, only this appears'], 'Cowgirl +8', { fame: 6, love: 2 }],
  ['accessory-witch-hat-velvet', 'Velvet Witch Hat', 'accessory', 'Halloween Costume Rack', ['costume', 'halloween', 'witch hat', 'black', 'purple', 'hat'], ['black velvet witch hat with purple satin band, tiny gold moon charm, face still visible when worn'], 'Witch hat +4', { fame: 3, adventureLuck: 1 }],
  ['accessory-bat-wing-choker', 'Bat Wing Choker', 'accessory', 'Halloween Costume Rack', ['costume', 'halloween', 'choker', 'black', 'bat'], ['black satin choker with tiny bat-wing charm, gothic Halloween neck accessory, glossy ribbon detail'], 'Bat choker +4', { fame: 3, love: 1 }],
  ['shoes-black-witch-boots', 'Black Witch Boots', 'shoes', 'Halloween Costume Rack', ['costume', 'halloween', 'boots', 'black', 'witch'], ['black pointed ankle witch boots, modest heel, silver buckle, glossy Halloween costume footwear'], 'Witch boots +5', { fame: 4, reputation: 1 }],
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugGroup(item) {
  if (item[3] === 'Boudoir Angel Era') return 'boudoir';
  if (item[3] === 'Sock Drawer Patterns') return 'socks';
  if (item[3] === 'Halloween Costume Rack') return 'halloween';
  return item[2] === 'shoes' ? 'mall-shoes' : item[2] === 'pants' ? 'mall-bottoms' : 'mall-clothes';
}

function paletteFor(item) {
  const text = `${item[1]} ${item[4].join(' ')} ${item[5].join(' ')}`.toLowerCase();
  if (item[3] === 'Boudoir Angel Era') return ['#2A0618', '#5E173A', '#F6CFE0', '#D9A646', '#FFF4FB'];
  if (item[3] === 'Halloween Costume Rack') return ['#160817', '#321338', '#FF9D2F', '#A45BFF', '#FFF1D6'];
  if (text.includes('black') || text.includes('midnight')) return ['#1A0B15', '#3A1430', '#FFB8D3', '#D8A541', '#FFF6FA'];
  if (text.includes('blue') || text.includes('navy')) return ['#EAF6FF', '#B8D9FF', '#2E5C9A', '#FF7BAD', '#FFFFFF'];
  if (text.includes('green') || text.includes('olive') || text.includes('mint')) return ['#EDFFF7', '#BEEBD7', '#37785F', '#FF78A8', '#FFFFFF'];
  if (text.includes('purple') || text.includes('lavender') || text.includes('lilac') || text.includes('orchid')) return ['#F6EFFF', '#D8C7FF', '#724E9C', '#FF83B6', '#FFFFFF'];
  if (text.includes('orange') || text.includes('pumpkin') || text.includes('coral')) return ['#FFF2E5', '#FFD3A3', '#C86A25', '#FF6FA3', '#FFFFFF'];
  return ['#FFF4FA', '#FFD6E7', '#953467', '#F7C94A', '#FFFFFF'];
}

function patternDefs(item, id, main, accent, light) {
  const tags = item[4].join(' ').toLowerCase();
  const prompt = item[5].join(' ').toLowerCase();
  const text = `${tags} ${prompt}`;
  if (text.includes('stripe') || text.includes('pinstripe') || text.includes('varsity')) {
    return `
      <pattern id="pat-${id}" width="42" height="42" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <rect width="42" height="42" fill="${main}"/>
        <rect x="0" width="8" height="42" fill="${light}" opacity=".9"/>
        <rect x="18" width="4" height="42" fill="${accent}" opacity=".55"/>
      </pattern>`;
  }
  if (text.includes('checker') || text.includes('gingham')) {
    return `
      <pattern id="pat-${id}" width="48" height="48" patternUnits="userSpaceOnUse">
        <rect width="48" height="48" fill="${main}"/>
        <rect width="24" height="24" fill="${light}" opacity=".86"/>
        <rect x="24" y="24" width="24" height="24" fill="${light}" opacity=".86"/>
      </pattern>`;
  }
  if (text.includes('floral') || text.includes('orchid') || text.includes('butterfly')) {
    return `
      <pattern id="pat-${id}" width="64" height="64" patternUnits="userSpaceOnUse">
        <rect width="64" height="64" fill="${main}"/>
        <circle cx="18" cy="20" r="8" fill="${light}" opacity=".92"/>
        <circle cx="28" cy="20" r="8" fill="${light}" opacity=".92"/>
        <circle cx="23" cy="12" r="7" fill="${accent}" opacity=".6"/>
        <circle cx="46" cy="45" r="5" fill="${light}" opacity=".8"/>
      </pattern>`;
  }
  if (text.includes('star') || text.includes('sequin') || text.includes('glitter') || text.includes('silver')) {
    return `
      <pattern id="pat-${id}" width="58" height="58" patternUnits="userSpaceOnUse">
        <rect width="58" height="58" fill="${main}"/>
        <path d="M18 8 L22 18 L32 20 L23 26 L25 37 L18 31 L10 37 L13 26 L4 20 L14 18 Z" fill="${light}" opacity=".9"/>
        <circle cx="46" cy="40" r="4" fill="${accent}" opacity=".85"/>
      </pattern>`;
  }
  if (text.includes('heart')) {
    return `
      <pattern id="pat-${id}" width="58" height="58" patternUnits="userSpaceOnUse">
        <rect width="58" height="58" fill="${main}"/>
        <path d="M29 42 C13 29 9 18 17 12 C23 8 28 13 29 17 C30 13 35 8 41 12 C49 18 45 29 29 42 Z" fill="${light}" opacity=".9"/>
      </pattern>`;
  }
  if (text.includes('peacock')) {
    return `
      <pattern id="pat-${id}" width="78" height="78" patternUnits="userSpaceOnUse">
        <rect width="78" height="78" fill="${main}"/>
        <ellipse cx="28" cy="36" rx="18" ry="28" fill="${light}" opacity=".65"/>
        <ellipse cx="28" cy="36" rx="9" ry="14" fill="${accent}" opacity=".8"/>
        <circle cx="28" cy="34" r="5" fill="#123B4A" opacity=".9"/>
      </pattern>`;
  }
  if (text.includes('pumpkin')) {
    return `
      <pattern id="pat-${id}" width="70" height="70" patternUnits="userSpaceOnUse">
        <rect width="70" height="70" fill="${main}"/>
        <ellipse cx="34" cy="38" rx="19" ry="15" fill="${accent}" opacity=".9"/>
        <rect x="31" y="17" width="7" height="12" rx="3" fill="#3E7A47"/>
      </pattern>`;
  }
  if (text.includes('spiderweb') || text.includes('skeleton')) {
    return `
      <pattern id="pat-${id}" width="72" height="72" patternUnits="userSpaceOnUse">
        <rect width="72" height="72" fill="${main}"/>
        <path d="M36 4 L36 68 M4 36 L68 36 M12 12 L60 60 M60 12 L12 60" stroke="${light}" stroke-width="2" opacity=".65"/>
        <circle cx="36" cy="36" r="18" fill="none" stroke="${light}" stroke-width="2" opacity=".65"/>
      </pattern>`;
  }
  return `
    <pattern id="pat-${id}" width="52" height="52" patternUnits="userSpaceOnUse">
      <rect width="52" height="52" fill="${main}"/>
      <circle cx="14" cy="16" r="5" fill="${light}" opacity=".75"/>
      <circle cx="38" cy="35" r="4" fill="${accent}" opacity=".5"/>
    </pattern>`;
}

function silhouette(item, fill, accent, light, dark) {
  const [id, name, slot, collection, tags] = item;
  const text = `${id} ${name} ${tags.join(' ')}`.toLowerCase();
  const stroke = dark;
  if (slot === 'bra') {
    return `
      <path d="M246 272 C262 206 324 204 358 285 C394 204 456 206 522 272" fill="none" stroke="${stroke}" stroke-width="16" stroke-linecap="round"/>
      <path d="M224 390 C226 292 292 246 358 308 C344 390 304 445 224 390 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M542 390 C540 292 474 246 408 308 C422 390 462 445 542 390 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <rect x="235" y="386" width="298" height="42" rx="20" fill="${accent}" opacity=".9"/>
      <circle cx="383" cy="407" r="13" fill="${light}"/>`;
  }
  if (slot === 'panty') {
    const thong = text.includes('thong') || text.includes('string') || text.includes('v-string');
    return thong ? `
      <path d="M238 320 C295 350 465 350 530 320 L487 450 C436 430 332 430 282 450 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M282 450 C334 526 432 526 487 450" fill="none" stroke="${stroke}" stroke-width="10"/>
      <path d="M238 320 L160 380 M530 320 L608 380" stroke="${accent}" stroke-width="18" stroke-linecap="round"/>
      <circle cx="384" cy="371" r="11" fill="${light}"/>` : `
      <path d="M210 300 C292 345 474 345 556 300 L505 510 C436 548 330 548 260 510 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M246 392 C300 426 468 426 522 392" fill="none" stroke="${stroke}" stroke-width="8" opacity=".55"/>
      <rect x="226" y="288" width="316" height="36" rx="18" fill="${accent}" opacity=".86"/>`;
  }
  if (slot === 'hosiery') {
    const tights = text.includes('tight') || text.includes('pantyhose') || text.includes('fishnet');
    return tights ? `
      <path d="M272 204 L366 204 L384 470 L334 800 L266 800 L306 478 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M402 204 L496 204 L462 478 L502 800 L434 800 L384 470 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <rect x="266" y="184" width="236" height="46" rx="18" fill="${accent}" opacity=".9"/>` : `
      <path d="M258 280 L350 280 L350 636 C346 708 282 735 232 694 C204 671 214 624 258 616 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M418 280 L510 280 L510 636 C514 708 578 735 628 694 C656 671 646 624 602 616 L510 616 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <rect x="246" y="246" width="116" height="48" rx="18" fill="${accent}" opacity=".9"/>
      <rect x="406" y="246" width="116" height="48" rx="18" fill="${accent}" opacity=".9"/>`;
  }
  if (slot === 'pants') {
    if (text.includes('skirt')) {
      return `
        <path d="M254 250 L514 250 L574 680 L194 680 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
        <rect x="240" y="226" width="288" height="54" rx="18" fill="${accent}" opacity=".9"/>
        <path d="M302 290 L282 654 M384 288 L384 654 M466 290 L486 654" stroke="${light}" stroke-width="8" opacity=".5"/>`;
    }
    if (text.includes('shorts')) {
      return `
        <path d="M232 250 L536 250 L524 520 L414 520 L384 384 L354 520 L244 520 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
        <rect x="232" y="226" width="304" height="52" rx="18" fill="${accent}" opacity=".9"/>
        <path d="M384 276 L384 508" stroke="${stroke}" stroke-width="8" opacity=".55"/>`;
    }
    return `
      <path d="M248 210 L520 210 L490 804 L414 804 L384 388 L354 804 L278 804 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <rect x="244" y="188" width="280" height="52" rx="18" fill="${accent}" opacity=".9"/>
      <path d="M384 240 L384 792" stroke="${stroke}" stroke-width="8" opacity=".55"/>`;
  }
  if (slot === 'shoes') {
    return `
      <path d="M184 492 C266 450 338 466 366 548 L184 580 C148 574 150 516 184 492 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M402 548 C430 466 502 450 584 492 C618 516 620 574 584 580 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <rect x="180" y="574" width="190" height="26" rx="12" fill="${accent}"/>
      <rect x="398" y="574" width="190" height="26" rx="12" fill="${accent}"/>`;
  }
  if (slot === 'accessory') {
    if (text.includes('hat')) {
      return `
        <path d="M280 380 C286 252 482 252 488 380 L562 500 L206 500 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
        <ellipse cx="384" cy="508" rx="228" ry="48" fill="${accent}" stroke="${stroke}" stroke-width="10"/>
        <rect x="292" y="392" width="184" height="44" rx="18" fill="${light}" opacity=".75"/>`;
    }
    return `
      <path d="M244 384 C300 512 468 512 524 384" fill="none" stroke="${fill}" stroke-width="38" stroke-linecap="round"/>
      <circle cx="384" cy="512" r="54" fill="${accent}" stroke="${stroke}" stroke-width="10"/>
      <path d="M384 475 L400 505 L434 511 L410 535 L416 570 L384 552 L352 570 L358 535 L334 511 L368 505 Z" fill="${light}"/>`;
  }
  const full = tags.includes('full-attire') || collection.includes('Halloween') || collection.includes('Boudoir');
  if (full || text.includes('dress') || text.includes('costume') || text.includes('kit')) {
    return `
      <path d="M314 208 C332 168 436 168 454 208 L498 424 L588 750 L180 750 L270 424 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M270 424 C322 460 446 460 498 424" fill="none" stroke="${light}" stroke-width="10" opacity=".55"/>
      <path d="M314 214 L230 330 M454 214 L538 330" stroke="${stroke}" stroke-width="14" stroke-linecap="round"/>
      <rect x="304" y="360" width="160" height="44" rx="18" fill="${accent}" opacity=".86"/>`;
  }
  if (text.includes('hoodie')) {
    return `
      <path d="M288 238 C316 170 452 170 480 238 L544 320 L514 680 L254 680 L224 320 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
      <path d="M308 248 C334 300 434 300 460 248" fill="none" stroke="${light}" stroke-width="10"/>
      <path d="M300 408 L468 408" stroke="${accent}" stroke-width="18" stroke-linecap="round"/>`;
  }
  return `
    <path d="M292 228 L220 304 L272 382 L294 346 L294 690 L474 690 L474 346 L496 382 L548 304 L476 228 Z" fill="${fill}" stroke="${stroke}" stroke-width="10"/>
    <path d="M326 230 C344 276 424 276 442 230" fill="none" stroke="${light}" stroke-width="10"/>
    <rect x="330" y="392" width="108" height="76" rx="20" fill="${accent}" opacity=".42"/>`;
}

function svgFor(item) {
  const [id, name, slot, collection, tags] = item;
  const [bg1, bg2, main, accent, light] = paletteFor(item);
  const dark = collection === 'Boudoir Angel Era' || collection === 'Halloween Costume Rack' ? '#F8DDA1' : '#8A2E62';
  const fill = `url(#pat-${id})`;
  const polkas = Array.from({ length: 28 }, (_, i) => {
    const x = 72 + ((i * 113) % 620);
    const y = 82 + ((i * 79) % 820);
    return `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 5 : 3}" fill="${light}" opacity=".28"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1024" viewBox="0 0 768 1024">
    <defs>
      <linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${bg1}"/>
        <stop offset="1" stop-color="${bg2}"/>
      </linearGradient>
      ${patternDefs(item, id, main, accent, light)}
      <filter id="shadow-${id}" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#381024" flood-opacity=".25"/>
      </filter>
    </defs>
    <rect width="768" height="1024" fill="url(#bg-${id})"/>
    ${polkas}
    <rect x="38" y="38" width="692" height="948" rx="42" fill="none" stroke="${accent}" stroke-width="10" stroke-dasharray="18 14" opacity=".72"/>
    <rect x="72" y="72" width="624" height="880" rx="34" fill="${collection === 'Boudoir Angel Era' || collection === 'Halloween Costume Rack' ? '#FFFFFF12' : '#FFFFFF80'}" stroke="${light}" stroke-width="4" opacity=".9"/>
    <g filter="url(#shadow-${id})">${silhouette(item, fill, accent, light, dark)}</g>
    <text x="384" y="850" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-size="34" font-weight="900" fill="${dark}">${escapeXml(slot.toUpperCase())}</text>
    <text x="384" y="900" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="3" fill="${dark}" opacity=".75">${escapeXml(collection.toUpperCase())}</text>
  </svg>`;
}

function writeCard(item) {
  const id = item[0];
  const group = slugGroup(item);
  const dir = path.join(OUT_ROOT, group);
  fs.mkdirSync(dir, { recursive: true });
  const svgPath = path.join(dir, `${id}.svg`);
  const pngPath = path.join(dir, `${id}.png`);
  fs.writeFileSync(svgPath, svgFor(item));
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', svgPath, '--out', pngPath], { stdio: 'ignore' });
  return { id, group, pngPath, relPath: path.relative(ROOT, pngPath) };
}

function jsValue(value) {
  return JSON.stringify(value);
}

function itemLine(item) {
  const [id, name, slot, collection, tags, addPrompt, boostLabel, boosts] = item;
  return `  quickClosetItem(${jsValue(id)}, ${jsValue(name)}, ${jsValue(slot)}, ${jsValue(collection)}, ${jsValue(tags)}, ${jsValue(addPrompt)}, ${jsValue(boostLabel)}, ${JSON.stringify(boosts)}),`;
}

function artLine(asset) {
  const rel = './' + asset.relPath.replace(/\\/g, '/').replace(/^assets\//, 'assets/');
  return `  ${jsValue(asset.id)}: require(${jsValue(rel)}) as ImageSourcePropType,`;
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
      title: `${item[1]} Local Style Card`,
      kind: `local-catalog-expansion-${asset.group}`,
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
  const manifest = {
    generatedAt: new Date().toISOString(),
    count: items.length,
    outRoot: OUT_ROOT,
    assets,
  };
  fs.mkdirSync(path.join(OUT_ROOT, 'meta'), { recursive: true });
  fs.writeFileSync(path.join(OUT_ROOT, 'meta/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ count: items.length, outRoot: OUT_ROOT }, null, 2));
}

main();
