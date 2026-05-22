require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-bras-hosiery-accessories-drop-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/closet-expansion-130');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const bras = [
  ['ivory-balconette-lace', 'Ivory Balconette Lace Bra', 'bra', 'balconette', 'ivory floral lace over soft satin cups', 'scalloped lace edge, tiny pearl center, structured lift', 'ivory silk vanity with pearls and lace ribbon'],
  ['black-mesh-demi', 'Black Mesh Demi Bra', 'bra', 'demi', 'black sheer mesh with satin cup panels', 'thin black piping, subtle transparency, clean boutique edge', 'black silk tray with chrome clips and smoky perfume'],
  ['rose-satin-plunge', 'Rose Satin Plunge Bra', 'bra', 'plunge', 'rose pink liquid satin', 'deep plunge neckline, rose-gold ring detail, glossy shine', 'rose satin bed with jewelry glints'],
  ['mint-soft-bralette', 'Mint Soft Bralette', 'bra', 'bralette', 'mint ribbed modal cotton', 'wireless comfort, white picot elastic, tiny mint bow', 'mint drawer with white ribbons and pearl buttons'],
  ['scarlet-corset-longline', 'Scarlet Corset Longline Bra', 'bra', 'longline', 'scarlet satin with corset seam lines', 'front lace-up motif, black lace trim, dramatic structure', 'scarlet velvet corset atelier'],
  ['lavender-triangle-lace', 'Lavender Triangle Lace Bra', 'bra', 'triangle', 'lavender lace triangle cups', 'thin satin straps, tiny lavender bow, airy dainty look', 'lavender silk with pressed flowers'],
  ['champagne-pearl-demi', 'Champagne Pearl Demi Bra', 'bra', 'demi', 'champagne satin with pearl-dot shimmer', 'pearl trim, warm glow, refined cup shape', 'champagne vanity tray with pearls'],
  ['emerald-sports-luxe', 'Emerald Luxe Sports Bra', 'bra', 'sports bra', 'emerald performance fabric with satin sheen', 'gold piping, racerback-inspired front, sleek support', 'emerald gym-boutique silk mat'],
  ['white-eyelet-cotton', 'White Eyelet Cotton Bra', 'bra', 'soft cup', 'white eyelet cotton with tiny heart holes', 'soft cup shape, scalloped cotton edge, innocent texture', 'white cotton drawer with eyelet lace'],
  ['plum-velvet-bustier', 'Plum Velvet Bustier Bra', 'bra', 'bustier', 'deep plum crushed velvet', 'black satin boning lines, tiny amethyst charm, plush texture', 'plum velvet jewelry box'],
  ['aqua-sheer-balconette', 'Aqua Sheer Balconette Bra', 'bra', 'balconette', 'aqua sheer mesh with satin binding', 'clear crystal center, airy transparency, clean lift', 'aqua glass vanity tray'],
  ['pink-heart-demi', 'Pink Heart Demi Bra', 'bra', 'demi', 'baby pink satin with tiny red heart print', 'red picot trim, tiny red bow, glossy valentine finish', 'pink valentine silk with heart pearls'],
  ['midnight-star-bralette', 'Midnight Star Bralette', 'bra', 'bralette', 'midnight blue mesh with tiny silver stars', 'silver elastic, tiny moon charm, night shimmer', 'midnight silk with star pins'],
  ['leopard-lace-plunge', 'Leopard Lace Plunge Bra', 'bra', 'plunge', 'pink leopard satin with black lace overlay', 'black lace straps, tiny black bow, wild glossy look', 'pink leopard silk and black ribbon'],
  ['buttercream-ribbed-cami', 'Buttercream Ribbed Cami Bra', 'bra', 'cami bra', 'buttercream ribbed knit', 'soft square neckline, cream piping, cozy opacity', 'buttercream sweater drawer'],
  ['ruby-cage-balconette', 'Ruby Cage Balconette Bra', 'bra', 'cage balconette', 'ruby lace and satin paneling', 'decorative cage straps, gold ring center, dramatic shine', 'ruby velvet stage with gold chains'],
  ['blue-cloud-triangle', 'Blue Cloud Triangle Bra', 'bra', 'triangle', 'powder blue satin with tiny white cloud icons', 'white lace trim, tiny cloud charm, soft glossy finish', 'sky-blue silk pillow world'],
  ['black-satin-minimal', 'Black Satin Minimal Bra', 'bra', 'minimal bra', 'plain black liquid satin', 'no bow, razor-thin piping, sleek clean shine', 'minimal black silk and chrome'],
  ['teal-peacock-longline', 'Teal Peacock Longline Bra', 'bra', 'longline', 'teal satin with tiny peacock feather motifs', 'gold piping, longline band, jewel-tone shine', 'teal silk peacock vanity'],
  ['vanilla-red-piping', 'Vanilla Red Piping Bra', 'bra', 'demi', 'vanilla satin with clean red piping', 'tiny red bow, crisp contrast trim, glossy finish', 'vanilla silk drawer with red ribbons'],
  ['coconut-lace-bralette', 'Coconut Lace Bralette', 'bra', 'bralette', 'coconut white lace with soft lining', 'scalloped lace band, tiny shell charm, beachy dainty look', 'white resort silk with shells'],
  ['gold-foil-triangle', 'Gold Foil Triangle Bra', 'bra', 'triangle', 'cream satin with scattered gold foil flecks', 'gold elastic, tiny gold center charm, shiny luxe finish', 'cream silk treasure tray'],
  ['raspberry-mesh-demi', 'Raspberry Mesh Demi Bra', 'bra', 'demi', 'raspberry mesh over satin cups', 'tonal lace trim, semi-sheer glam texture', 'raspberry silk with crystal candy beads'],
  ['ice-blue-lace-longline', 'Ice Blue Lace Longline Bra', 'bra', 'longline', 'ice blue lace over pale satin', 'white satin band, scalloped lace, frosted softness', 'ice-blue vanity with silver comb'],
  ['orange-marigold-softcup', 'Orange Marigold Softcup Bra', 'bra', 'soft cup', 'orange satin with tiny marigold floral print', 'yellow lace trim, soft cup cut, sunny shine', 'orange marigold silk garden tray'],
  ['violet-star-mesh', 'Violet Star Mesh Bra', 'bra', 'mesh bra', 'violet mesh with tiny silver stars', 'silver straps, moonlit shimmer, airy cut', 'violet night silk and glitter dust'],
  ['denim-blue-cotton', 'Denim Blue Cotton Bra', 'bra', 'cotton bra', 'soft denim-blue cotton with tiny stitch dashes', 'white elastic piping, casual matte fabric', 'denim-blue drawer with silver snaps'],
  ['opal-sheer-plunge', 'Opal Sheer Plunge Bra', 'bra', 'plunge', 'opal sheer mesh with iridescent satin panels', 'opal piping, translucent shimmer, clean plunge cut', 'opal silk fantasy tray'],
  ['hot-pink-rhinestone', 'Hot Pink Rhinestone Bra', 'bra', 'push-up bra', 'hot pink satin with tiny rhinestone scatter', 'sparkle trim, glossy glamorous finish', 'hot pink velvet with rhinestone confetti'],
  ['over-the-top-valentine', 'Over The Top Valentine Bra', 'bra', 'plunge bra', 'red and pink satin with tiny heart jewel print', 'pink lace trim, rhinestone heart center, dramatic valentine look', 'valentine silk stage with glossy ribbons'],
];

const hosiery = [
  ['white-ankle-ruffle-socks', 'White Ankle Ruffle Socks', 'hosiery', 'ankle socks', 'white cotton with tiny ruffled lace cuff', 'soft opaque knit, pink bow accent', 'white sock drawer with lace trim'],
  ['pink-heart-crew-socks', 'Pink Heart Crew Socks', 'hosiery', 'crew socks', 'baby pink cotton with red heart dots', 'ribbed cuff, white toe cap, cozy opaque knit', 'pink valentine sock tray'],
  ['black-sheer-thigh-highs', 'Black Sheer Thigh Highs', 'hosiery', 'thigh-high stockings', 'black sheer nylon', 'lace stay-up band, 20 denier transparency, silky shine', 'black silk hosiery box'],
  ['ivory-lace-thigh-highs', 'Ivory Lace Thigh Highs', 'hosiery', 'thigh-high stockings', 'ivory sheer nylon', 'wide floral lace band, soft bridal shine', 'ivory vanity with pearls'],
  ['red-backseam-pantyhose', 'Red Backseam Pantyhose', 'hosiery', 'pantyhose', 'nude sheer pantyhose with red back seam', 'reinforced toe, subtle glossy 15 denier', 'red ribbon hosiery packaging'],
  ['polka-dot-tights', 'Polka Dot Sheer Tights', 'hosiery', 'tights', 'black sheer tights with tiny black polka dots', 'soft waistband, dainty dot pattern', 'black dotted silk tray'],
  ['fishnet-stockings', 'Classic Fishnet Stockings', 'hosiery', 'stockings', 'black diamond fishnet pattern', 'wide black elastic band, open net texture', 'black club-light silk'],
  ['white-knee-socks-blue-bow', 'White Knee Socks Blue Bow', 'hosiery', 'knee socks', 'white opaque cotton knee socks', 'blue satin bow at cuff, ribbed texture', 'blue school-prep silk drawer'],
  ['lavender-sheer-tights', 'Lavender Sheer Tights', 'hosiery', 'tights', 'lavender sheer nylon', 'soft purple waistband, glossy 20 denier finish', 'lavender silk with flower pins'],
  ['mint-cable-knit-socks', 'Mint Cable Knit Socks', 'hosiery', 'cozy socks', 'mint cable-knit cotton socks', 'crew height, plush opaque texture', 'mint sweater drawer'],
  ['gold-glitter-anklets', 'Gold Glitter Anklet Socks', 'hosiery', 'ankle socks', 'transparent nude mesh with gold glitter flecks', 'short anklet height, gold cuff shimmer', 'gold party vanity tray'],
  ['emerald-satin-bow-thighs', 'Emerald Bow Thigh Highs', 'hosiery', 'thigh-high stockings', 'sheer black nylon with emerald satin bows', 'emerald lace band, glossy contrast', 'emerald silk boudoir tray'],
  ['pink-fishnet-tights', 'Pink Fishnet Tights', 'hosiery', 'fishnet tights', 'hot pink fine fishnet', 'high waist band, neon playful texture', 'pink stage-light silk'],
  ['white-sheer-pantyhose', 'White Sheer Pantyhose', 'hosiery', 'pantyhose', 'white sheer nylon pantyhose', 'soft waistband, 30 denier milky opacity', 'white hosiery box with pearl clips'],
  ['black-opaque-tights', 'Black Opaque Tights', 'hosiery', 'tights', 'black opaque microfiber tights', '80 denier matte finish, smooth waistband', 'minimal black drawer'],
  ['rose-lace-anklets', 'Rose Lace Anklet Socks', 'hosiery', 'ankle socks', 'rose pink sheer lace anklet socks', 'scalloped lace cuff, tiny bow', 'rose silk with lace cards'],
  ['blue-star-knee-socks', 'Blue Star Knee Socks', 'hosiery', 'knee socks', 'sky blue cotton knee socks with white stars', 'opaque knit, white cuff stripes', 'sky-blue sock drawer'],
  ['plum-sheer-stockings', 'Plum Sheer Stockings', 'hosiery', 'stockings', 'plum sheer nylon stockings', 'plum lace top band, glossy 15 denier', 'plum velvet hosiery case'],
  ['cherry-crew-socks', 'Cherry Crew Socks', 'hosiery', 'crew socks', 'white cotton crew socks with tiny red cherries', 'red cuff stripe, opaque cozy knit', 'cherry soda silk tray'],
  ['pearl-chain-tights', 'Pearl Chain Tights', 'hosiery', 'tights', 'nude sheer tights with tiny pearl-chain print', 'soft waistband, delicate jewelry pattern', 'pearl vanity hosiery tray'],
  ['red-fishnet-stockings', 'Red Fishnet Stockings', 'hosiery', 'stockings', 'red fishnet thigh stockings', 'wide red lace top, bold open net texture', 'red velvet stage silk'],
  ['buttercream-slouch-socks', 'Buttercream Slouch Socks', 'hosiery', 'slouch socks', 'buttercream thick cotton slouch socks', 'soft ribbed folds, cozy opaque knit', 'buttercream sweater drawer'],
  ['aqua-sheer-anklets', 'Aqua Sheer Anklet Socks', 'hosiery', 'ankle socks', 'aqua translucent mesh anklet socks', 'aqua satin cuff, tiny pearl dots', 'aqua glass vanity'],
  ['leopard-sheer-tights', 'Leopard Sheer Tights', 'hosiery', 'tights', 'nude sheer tights with black leopard spots', 'black waistband, glossy 20 denier', 'leopard silk drawer'],
  ['silver-lurex-knee-socks', 'Silver Lurex Knee Socks', 'hosiery', 'knee socks', 'silver lurex knit knee socks', 'sparkly rib texture, opaque metallic finish', 'silver moonlit silk tray'],
  ['rainbow-stripe-crew', 'Rainbow Stripe Crew Socks', 'hosiery', 'crew socks', 'white cotton crew socks with pastel rainbow stripes', 'opaque knit, playful candy cuff', 'pastel candy sock drawer'],
  ['burgundy-backseam-stockings', 'Burgundy Backseam Stockings', 'hosiery', 'stockings', 'nude sheer stockings with burgundy back seam', 'burgundy lace band, vintage glossy finish', 'burgundy rose hosiery box'],
  ['black-bow-anklets', 'Black Bow Anklet Socks', 'hosiery', 'ankle socks', 'black sheer anklet socks with tiny satin bows', 'scallop edge, dainty transparent look', 'black ribbon vanity tray'],
  ['ivory-crochet-crew', 'Ivory Crochet Crew Socks', 'hosiery', 'crew socks', 'ivory crochet cotton crew socks', 'openwork texture, handmade dainty feel', 'ivory crochet drawer'],
  ['pink-satin-garter-stockings', 'Pink Garter Stockings', 'hosiery', 'stockings', 'pale pink sheer stockings', 'pink satin garter-style top band, glossy sheer finish', 'pink satin boudoir tray'],
  ['teal-argyle-knee-socks', 'Teal Argyle Knee Socks', 'hosiery', 'knee socks', 'teal and white argyle knee socks', 'opaque cotton, preppy diamond pattern', 'teal school-prep drawer'],
  ['nude-ultrasheer-pantyhose', 'Nude Ultra Sheer Pantyhose', 'hosiery', 'pantyhose', 'nude ultra-sheer nylon', '8 denier barely-there gloss, reinforced toe', 'nude hosiery package with pearls'],
  ['black-lace-tights', 'Black Lace Tights', 'hosiery', 'lace tights', 'black floral lace tights', 'allover lace pattern, semi-sheer dramatic texture', 'black lace hosiery box'],
  ['white-bow-thigh-highs', 'White Bow Thigh Highs', 'hosiery', 'thigh-high stockings', 'white opaque thigh highs', 'large-but-refined satin bow detail, ribbed top band', 'white satin sock drawer'],
  ['violet-moon-tights', 'Violet Moon Tights', 'hosiery', 'tights', 'violet sheer tights with tiny silver moons', 'soft waistband, moonlit shimmer', 'violet night silk tray'],
  ['orange-floral-crew', 'Orange Floral Crew Socks', 'hosiery', 'crew socks', 'orange cotton socks with tiny marigold flowers', 'yellow cuff, matte cozy texture', 'orange garden sock tray'],
  ['blue-cloud-slouch', 'Blue Cloud Slouch Socks', 'hosiery', 'slouch socks', 'powder blue cotton with white cloud icons', 'soft folded cuff, cozy opacity', 'cloud pillow sock drawer'],
  ['black-rhinestone-tights', 'Black Rhinestone Tights', 'hosiery', 'tights', 'black sheer tights with scattered rhinestones', 'glossy 20 denier, sparkle detail', 'black rhinestone vanity tray'],
  ['green-clover-anklets', 'Green Clover Anklet Socks', 'hosiery', 'ankle socks', 'pale green cotton anklet socks with tiny clovers', 'white cuff, lucky cute pattern', 'green clover silk tray'],
  ['red-lace-anklets', 'Red Lace Anklet Socks', 'hosiery', 'ankle socks', 'red sheer lace anklet socks', 'scallop cuff, tiny red bow', 'red lace drawer'],
  ['cream-ribbed-thigh-highs', 'Cream Ribbed Thigh Highs', 'hosiery', 'thigh-high socks', 'cream ribbed knit thigh-high socks', 'opaque cozy texture, soft stretch cuff', 'cream sweater drawer'],
  ['pink-polka-pantyhose', 'Pink Polka Pantyhose', 'hosiery', 'pantyhose', 'pale pink sheer pantyhose with white polka dots', 'soft waistband, glossy playful finish', 'pink dotted silk tray'],
  ['navy-star-knee-socks', 'Navy Star Knee Socks', 'hosiery', 'knee socks', 'navy cotton knee socks with gold stars', 'opaque knit, gold cuff stripe', 'navy moon silk drawer'],
  ['white-sheer-floral-tights', 'White Floral Sheer Tights', 'hosiery', 'tights', 'white sheer tights with tiny embroidered flowers', 'soft floral texture, 25 denier milky finish', 'white flower hosiery tray'],
  ['hot-pink-opaque-tights', 'Hot Pink Opaque Tights', 'hosiery', 'tights', 'hot pink opaque microfiber tights', '80 denier matte finish, bold color', 'hot pink fashion drawer'],
  ['black-heart-backseam', 'Black Heart Backseam Stockings', 'hosiery', 'stockings', 'nude stockings with black heart back seam', 'black lace band, glossy sheer finish', 'black heart ribbon box'],
  ['aqua-mermaid-fishnet', 'Aqua Mermaid Fishnet Tights', 'hosiery', 'fishnet tights', 'aqua fishnet with tiny iridescent scales', 'sparkle waistband, ocean fantasy texture', 'aqua mermaid silk tray'],
  ['lavender-ribbon-crew', 'Lavender Ribbon Crew Socks', 'hosiery', 'crew socks', 'lavender cotton crew socks with satin ribbon cuff', 'opaque knit, dainty ribbon finish', 'lavender ribbon drawer'],
  ['champagne-shimmer-pantyhose', 'Champagne Shimmer Pantyhose', 'hosiery', 'pantyhose', 'champagne sheer pantyhose with subtle shimmer', '15 denier gloss, elegant waistband', 'champagne pearl hosiery case'],
  ['black-red-stripe-knee', 'Black Red Stripe Knee Socks', 'hosiery', 'knee socks', 'black opaque knee socks with red stripes', 'ribbed cuff, sporty dramatic contrast', 'black red silk drawer'],
];

const accessories = [
  ['pink-satin-choker', 'Pink Satin Choker', 'accessory', 'choker', 'pink satin ribbon choker with tiny pearl heart charm', 'soft glossy ribbon, adjustable clasp', 'pink jewelry tray with pearls'],
  ['black-lace-choker', 'Black Lace Choker', 'accessory', 'choker', 'black scalloped lace choker', 'tiny black satin bow, gothic dainty texture', 'black lace vanity tray'],
  ['gold-body-chain', 'Gold Body Chain', 'accessory', 'body chain', 'delicate gold waist and shoulder body chain', 'tiny heart links, polished gold shine', 'gold jewelry on ivory silk'],
  ['pearl-belly-chain', 'Pearl Belly Chain', 'accessory', 'waist chain', 'tiny pearl belly chain with gold clasp', 'soft bridal shimmer, delicate drape', 'pearl vanity tray'],
  ['ruby-heart-necklace', 'Ruby Heart Necklace', 'accessory', 'necklace', 'ruby heart pendant necklace on fine gold chain', 'tiny gemstone shine, valentine drama', 'ruby velvet jewelry box'],
  ['silver-star-earrings', 'Silver Star Earrings', 'accessory', 'earrings', 'silver dangling star earrings', 'mirror shine, tiny crystal points', 'moonlit silver silk'],
  ['pink-bow-hairclip', 'Pink Bow Hair Clip', 'accessory', 'hair clip', 'small pink satin bow hair clip', 'gold clasp, glossy cute finish', 'pink vanity with ribbon curls'],
  ['butterfly-hairpins', 'Pastel Butterfly Hairpins', 'accessory', 'hair pins', 'set of pastel butterfly hairpins', 'enamel wings, tiny pearl centers', 'pastel silk sticker-book tray'],
  ['black-satin-garter', 'Black Satin Garter', 'accessory', 'garter', 'black satin garter accessory', 'lace edge, tiny black bow, polished elastic', 'black silk boudoir tray'],
  ['white-lace-garter', 'White Lace Garter', 'accessory', 'garter', 'white floral lace garter', 'blue ribbon accent, bridal dainty texture', 'white lace keepsake box'],
  ['red-rhinestone-garter', 'Red Rhinestone Garter', 'accessory', 'garter', 'red satin garter with tiny rhinestones', 'sparkle trim, glossy dramatic finish', 'red velvet stage tray'],
  ['gold-anklet', 'Gold Charm Anklet', 'accessory', 'anklet', 'fine gold anklet with tiny star charms', 'delicate chain, polished sparkle', 'gold silk jewelry dish'],
  ['pearl-anklet', 'Pearl Anklet', 'accessory', 'anklet', 'single strand pearl anklet', 'tiny gold clasp, beach-glam shine', 'shell pearl vanity'],
  ['pink-heart-sunglasses', 'Pink Heart Sunglasses', 'accessory', 'sunglasses', 'pink heart-shaped sunglasses', 'glossy plastic frame, rose-tinted lenses', 'pink resort vanity tray'],
  ['black-cat-eye-sunglasses', 'Black Cat Eye Sunglasses', 'accessory', 'sunglasses', 'black cat-eye sunglasses', 'glossy frame, tiny rhinestone corners', 'black patent silk tray'],
  ['silk-scarf-rose', 'Rose Silk Scarf', 'accessory', 'scarf', 'rose pink silk neck scarf', 'tiny floral print, soft glossy folds', 'rose silk drawer'],
  ['leopard-silk-scarf', 'Leopard Silk Scarf', 'accessory', 'scarf', 'leopard print silk scarf', 'black rolled edge, glossy wild-card texture', 'leopard vanity tray'],
  ['gold-hoop-earrings', 'Gold Hoop Earrings', 'accessory', 'earrings', 'medium gold hoop earrings', 'smooth polished shine, classic shape', 'gold jewelry silk tray'],
  ['pearl-drop-earrings', 'Pearl Drop Earrings', 'accessory', 'earrings', 'pearl drop earrings with gold posts', 'soft glow, delicate movement', 'pearl vanity tray'],
  ['silver-belly-ring', 'Silver Belly Ring', 'accessory', 'belly ring', 'silver belly ring with tiny crystal charm', 'mirror shine, minimal sparkle', 'silver jewelry dish'],
  ['ruby-belly-ring', 'Ruby Belly Ring', 'accessory', 'belly ring', 'ruby heart belly ring', 'tiny gemstone, polished silver setting', 'ruby velvet jewelry tray'],
  ['pink-fluffy-cuffs', 'Pink Fluffy Wrist Cuffs', 'accessory', 'wrist cuffs', 'pink fluffy faux-fur wrist cuffs', 'soft plush texture, satin ribbon detail', 'pink plush vanity tray'],
  ['white-satin-gloves', 'White Satin Gloves', 'accessory', 'gloves', 'white satin opera gloves', 'long glossy silhouette, pearl button detail', 'white satin dressing table'],
  ['black-lace-gloves', 'Black Lace Gloves', 'accessory', 'gloves', 'black lace fingerless gloves', 'floral lace texture, scalloped wrist edge', 'black lace tray'],
  ['red-satin-gloves', 'Red Satin Gloves', 'accessory', 'gloves', 'red satin short gloves', 'glossy finish, tiny bow at wrist', 'red silk theatre tray'],
  ['crystal-tiara', 'Crystal Mini Tiara', 'accessory', 'tiara', 'small crystal tiara', 'silver frame, tiny rhinestones, princess sparkle', 'crystal velvet box'],
  ['pink-bunny-ear-headband', 'Pink Bunny Ear Headband', 'accessory', 'headband', 'pink satin bunny-ear headband', 'soft structured ears, white lace edge', 'pink costume drawer'],
  ['cat-ear-headband', 'Black Cat Ear Headband', 'accessory', 'headband', 'black satin cat-ear headband', 'tiny rhinestone tips, glossy cute look', 'black silk costume tray'],
  ['pearl-hair-comb', 'Pearl Hair Comb', 'accessory', 'hair comb', 'gold hair comb with pearl clusters', 'bridal shine, delicate teeth', 'pearl vanity drawer'],
  ['rose-gold-bracelet-stack', 'Rose Gold Bracelet Stack', 'accessory', 'bracelet', 'stack of rose-gold bracelets', 'tiny heart charms, polished shine', 'rose-gold jewelry tray'],
  ['black-ribbon-waist-bow', 'Black Ribbon Waist Bow', 'accessory', 'waist bow', 'black satin waist bow accessory', 'long ribbon tails, glossy statement', 'black ribbon dressing tray'],
  ['pink-waist-ribbon', 'Pink Waist Ribbon', 'accessory', 'waist ribbon', 'pink satin waist ribbon', 'small bow front, soft glossy drape', 'pink silk drawer'],
  ['gold-chain-belt', 'Gold Chain Belt', 'accessory', 'chain belt', 'gold chain belt with tiny charms', 'polished links, adjustable drape', 'gold belt jewelry tray'],
  ['silver-chain-belt', 'Silver Chain Belt', 'accessory', 'chain belt', 'silver chain belt with star charms', 'mirror finish, delicate layered chains', 'silver moonlit tray'],
  ['heart-locket', 'Heart Locket', 'accessory', 'necklace', 'gold heart locket necklace', 'engraved tiny flower, vintage shine', 'gold locket silk tray'],
  ['velvet-scrunchie-plum', 'Plum Velvet Scrunchie', 'accessory', 'scrunchie', 'deep plum velvet scrunchie', 'soft plush folds, glossy pile', 'plum vanity drawer'],
  ['satin-scrunchie-ivory', 'Ivory Satin Scrunchie', 'accessory', 'scrunchie', 'ivory satin scrunchie', 'soft glossy folds, pearl button accent', 'ivory silk hair tray'],
  ['pink-makeup-pouch', 'Pink Makeup Pouch', 'accessory', 'pouch', 'pink quilted makeup pouch', 'gold zipper, tiny heart pull', 'pink vanity with gloss tubes'],
  ['black-patent-clutch', 'Black Patent Clutch', 'accessory', 'clutch', 'black patent leather mini clutch', 'gold clasp, mirror shine', 'black patent silk tray'],
  ['red-heart-clutch', 'Red Heart Clutch', 'accessory', 'clutch', 'red heart-shaped clutch', 'glossy finish, gold chain strap', 'red valentine silk tray'],
  ['crystal-phone-charm', 'Crystal Phone Charm', 'accessory', 'phone charm', 'crystal phone charm strap', 'tiny pearls and hearts, sparkle chain', 'crystal vanity tray'],
  ['pink-phone-case', 'Pink Heart Phone Case', 'accessory', 'phone case', 'pink phone case with tiny hearts', 'glossy finish, rhinestone camera ring', 'pink tech vanity tray'],
  ['ankle-ribbon-bells', 'Ankle Ribbon Bells', 'accessory', 'ankle ribbon', 'thin pink ankle ribbons with tiny gold bells', 'satin bows, delicate movement', 'gold ribbon tray'],
  ['flower-crown-mini', 'Mini Flower Crown', 'accessory', 'flower crown', 'tiny pastel flower crown', 'silk flowers, pearl accents, soft festival vibe', 'pastel flower silk tray'],
  ['silver-waist-pearls', 'Silver Pearl Waist Chain', 'accessory', 'waist chain', 'silver waist chain with tiny pearl drops', 'delicate layered drape, cool shine', 'silver pearl vanity'],
  ['pink-lace-cuffs', 'Pink Lace Cuffs', 'accessory', 'wrist cuffs', 'pink lace wrist cuffs', 'scallop edge, tiny satin bows', 'pink lace jewelry tray'],
  ['black-charm-necklace', 'Black Charm Necklace', 'accessory', 'necklace', 'black cord charm necklace', 'tiny silver moon and heart charms', 'black moonlit tray'],
  ['blue-ribbon-choker', 'Blue Ribbon Choker', 'accessory', 'choker', 'sky blue satin ribbon choker', 'tiny pearl teardrop center, soft shine', 'blue ribbon vanity'],
  ['gold-arm-cuff', 'Gold Arm Cuff', 'accessory', 'arm cuff', 'polished gold upper-arm cuff', 'minimal curved band, luxury shine', 'gold arm-jewelry tray'],
  ['rhinestone-body-stickers', 'Rhinestone Body Stickers', 'accessory', 'body stickers', 'sheet of tiny rhinestone body stickers', 'star and heart shapes, crystal sparkle', 'rhinestone sticker vanity'],
];

const allSpecs = [
  ...bras.map(spec => ({ group: 'bras', ...toSpec(spec) })),
  ...hosiery.map(spec => ({ group: 'hosiery', ...toSpec(spec) })),
  ...accessories.map(spec => ({ group: 'accessories', ...toSpec(spec) })),
];

function toSpec(spec) {
  const [slug, title, slot, cut, pattern, detail, backdrop] = spec;
  return { slug, title, slot, cut, pattern, detail, backdrop };
}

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
    title: 'Generate and wire 30 bras, 50 hosiery items, and 50 accessories for Cotton Club',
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

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function itemPrompt(spec, safe = false) {
  const noun = spec.slot === 'hosiery' ? 'hosiery / sock / tights' : spec.slot === 'accessory' ? 'fashion accessory' : 'bra';
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only ${noun} product flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.`,
    `${spec.title} ${spec.slot}-slot collectible.`,
    safe ? `Silhouette: tasteful conservative ${spec.cut} product view.` : `Silhouette/type: ${spec.cut}, clean full product flat-lay view.`,
    `Material/pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}.`,
    `Background world: ${spec.backdrop}. Make the background classy, silky, thematic, premium, and built around the item.`,
    'Realistic texture, strong material fidelity, centered full item, generous padding, boutique lighting.',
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
  const id = `xai-expansion-${spec.slug}-card`;
  const outPath = path.join(OUT_DIR, spec.group, `${id}.png`);
  const metaPath = path.join(META_DIR, `${id}.json`);
  const asset = {
    id,
    title: `${spec.title} Item Card`,
    kind: `xai-closet-expansion-${spec.group}-item-card`,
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
  updateJob('Starting 130-card xAI closet expansion batch.', {
    status: 'in_progress',
    currentStep: 'Generating 130 item-only closet cards.',
    nextAction: 'Generate bras, hosiery, and accessories in sequence.',
  });
  for (let i = 0; i < allSpecs.length; i++) {
    const spec = allSpecs[i];
    updateJob(`Generating closet item ${i + 1}/130: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/130: ${spec.title}`,
      nextAction: i + 1 < allSpecs.length ? `Generate ${i + 2}/130.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed closet item ${i + 1}/130: ${spec.title}`, {
      status: 'in_progress',
      lastCompletedStep: `Generated and cataloged ${spec.title}.`,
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
  writeJson(path.join(META_DIR, 'xai-closet-expansion-130-manifest.json'), manifest);
  updateJob('Generated all 130 xAI closet expansion item cards and cataloged them.', {
    status: 'generated_assets',
    currentStep: 'Generated all 130 item cards.',
    lastCompletedStep: 'All 130 expansion cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx and data/gameContent.ts.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: path.join(META_DIR, 'xai-closet-expansion-130-manifest.json'), elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`130-card closet expansion failed: ${error.message}`, {
    status: 'error',
    currentStep: '130-card closet generation failed.',
    nextAction: 'Inspect provider response and rerun the script.',
  });
  console.error(error);
  process.exit(1);
});
