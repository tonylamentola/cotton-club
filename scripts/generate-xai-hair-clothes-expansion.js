require('dotenv').config({ path: '/Users/anthonylamentola/glowup-game/.env.local' });

const fs = require('fs');
const path = require('path');

const ROOT = '/Users/anthonylamentola/glowup-game';
const XAI_API_KEY = process.env.XAI_API_KEY;
const JOBS_PATH = '/Users/anthonylamentola/cued/telegram-codex-bridge/jobs.json';
const JOB_ID = 'cotton-club-hair-color-clothes-expansion-2026-05-08';
const CATALOG_PATH = path.join(ROOT, 'assets/generated/flux/asset-catalog.json');
const OUT_DIR = path.join(ROOT, 'assets/generated/grok/item-cards/hair-clothes-expansion');
const META_DIR = path.join(OUT_DIR, 'meta');
const MODEL = 'grok-imagine-image-quality';

const hairStyles = [
  ['soft-side-swept-waves', 'Soft Side-Swept Waves', 'loose side-swept waves with glossy face-framing bends', 'romantic salon finish, lifted crown, airy ends'],
  ['messy-breakup-bun', 'Messy Breakup Bun', 'loose messy bun with wispy flyaways and soft undone texture', 'cute rough-day styling, tendrils around cheekbones'],
  ['sleek-middle-part', 'Sleek Middle Part', 'pin-straight sleek middle-part hair tucked behind one ear', 'glass shine, polished model-off-duty line'],
  ['high-pony-swoop', 'High Pony Swoop', 'high ponytail with side swoop bang and curled ends', 'bouncy lift, flirty Y2K silhouette'],
  ['curtain-bang-blowout', 'Curtain Bang Blowout', 'voluminous blowout with curtain bangs and rounded layers', 'salon volume, soft 90s supermodel shape'],
  ['french-bob', 'French Bob', 'chin-length French bob with soft inward curve', 'clean jawline crop, small cheekbone wave'],
  ['long-mermaid-waves', 'Long Mermaid Waves', 'extra-long mermaid waves with loose S-pattern texture', 'beachy shine, dramatic length'],
  ['half-up-bow', 'Half-Up Bow', 'half-up half-down style tied with a small satin bow', 'sweet boutique styling, soft curled ends'],
  ['bubble-pony', 'Bubble Pony', 'high bubble ponytail with tiny elastic sections', 'playful segmented volume, glossy finish'],
  ['space-buns', 'Space Buns', 'two high space buns with loose face tendrils', 'cute playful symmetry, soft wisps'],
  ['low-chignon', 'Low Chignon', 'low tucked chignon at the nape with polished side part', 'elegant date-night shape, smooth finish'],
  ['braided-crown', 'Braided Crown', 'braided crown wrapped around soft loose hair', 'romantic halo braid, delicate wisps'],
  ['long-fishtail-braid', 'Long Fishtail Braid', 'long side fishtail braid over one shoulder', 'textured braid detail, glossy woven strands'],
  ['micro-braid-accents', 'Micro Braid Accents', 'loose hair with tiny micro-braid accents near the temple', 'subtle festival detail, soft waves'],
  ['wet-look-slickback', 'Wet Look Slickback', 'slicked-back wet-look hair with combed texture', 'editorial shine, confident face-framing'],
  ['shaggy-wolf-cut', 'Shaggy Wolf Cut', 'shaggy wolf cut with choppy layers and curtain fringe', 'cool messy volume, rocker texture'],
  ['butterfly-layers', 'Butterfly Layers', 'long butterfly layers with flipped face-framing pieces', 'bouncy layered movement, lifted crown'],
  ['short-pixie-sweep', 'Short Pixie Sweep', 'soft pixie cut swept to one side', 'delicate cropped shape, textured fringe'],
  ['retro-victory-rolls', 'Retro Victory Rolls', 'vintage victory rolls with curled back length', 'pinup structure, glossy retro finish'],
  ['old-hollywood-waves', 'Old Hollywood Waves', 'deep side-part old-Hollywood waves', 'sculpted glossy wave pattern, red carpet polish'],
  ['loose-pigtail-braids', 'Loose Pigtail Braids', 'two loose pigtail braids with undone ends', 'soft playful styling, small ribbons'],
  ['high-messy-pony', 'High Messy Pony', 'high messy ponytail with lifted crown and curled tendrils', 'casual sporty glam, volume at roots'],
  ['low-loose-pony', 'Low Loose Pony', 'low loose ponytail with soft side pieces', 'quiet luxury styling, smooth elastic wrap'],
  ['claw-clip-twist', 'Claw Clip Twist', 'twisted updo held with a pearly claw clip', 'relaxed clean-girl shape, ends spilling out'],
  ['banana-clip-cascade', 'Banana Clip Cascade', 'retro banana-clip cascade with volume down the back', '80s inspired lift, glossy wave fall'],
  ['crimped-y2k', 'Crimped Y2K Hair', 'long crimped Y2K texture with tiny front clips', 'zigzag texture, glossy playful finish'],
  ['soft-afro-puffs', 'Soft Afro Puffs', 'two soft afro puffs with smooth front part', 'rounded natural volume, cute balanced shape'],
  ['natural-curl-cloud', 'Natural Curl Cloud', 'full natural curl cloud with defined ringlets', 'soft halo volume, hydrated curl shine'],
  ['defined-ringlet-bob', 'Defined Ringlet Bob', 'shoulder-length defined ringlet bob', 'springy curl definition, rounded silhouette'],
  ['long-box-braids', 'Long Box Braids', 'long neat box braids with glossy ends', 'protective styling, clean center part'],
  ['braided-high-pony', 'Braided High Pony', 'high ponytail made of long braids', 'sleek base, dramatic braid length'],
  ['goddess-braids', 'Goddess Braids', 'goddess braids with soft loose curl pieces', 'romantic braid texture, face-framing curls'],
  ['cornrow-heart-part', 'Heart-Part Cornrows', 'cornrows with a small heart-shaped part detail', 'precise parting, glossy braid finish'],
  ['silk-press-flip', 'Silk Press Flip', 'silk press hair with flipped ends and side part', 'smooth high-shine finish, retro flip'],
  ['blunt-lob', 'Blunt Lob', 'shoulder-length blunt lob with clean ends', 'modern sharp shape, glossy straight texture'],
  ['angled-bob', 'Angled Bob', 'angled bob longer in front with soft side part', 'sharp silhouette, sleek contour'],
  ['long-hime-cut', 'Long Hime Cut', 'long hime cut with cheek-length side locks', 'anime-inspired but realistic, glossy straight finish'],
  ['soft-mullet', 'Soft Mullet', 'soft fashion mullet with feathered layers', 'cool edgy texture, wispy fringe'],
  ['side-shaved-undercut', 'Side Shaved Undercut', 'long hair swept over one side with a clean undercut', 'bold asymmetry, glossy length'],
  ['tiny-front-braids', 'Tiny Front Braids', 'two tiny front braids framing loose waves', 'sweet Y2K accent, soft shine'],
  ['ribbon-pigtails', 'Ribbon Pigtails', 'low pigtails tied with small satin ribbons', 'cute symmetrical styling, curled ends'],
  ['bow-stacked-bun', 'Bow Stacked Bun', 'high bun wrapped with stacked tiny bows', 'coquette accessory styling, soft baby hairs'],
  ['pearl-pin-waves', 'Pearl Pin Waves', 'loose waves pinned with pearl hairpins on one side', 'bridal boutique sparkle, polished waves'],
  ['flower-clip-bob', 'Flower Clip Bob', 'short bob with a tiny flower clip above the ear', 'sweet retro accent, soft curve'],
  ['gym-braid-pony', 'Gym Braid Pony', 'sporty braided ponytail with smooth crown', 'secure workout styling, glossy braid'],
  ['beach-wet-waves', 'Beach Wet Waves', 'damp beach waves pushed back from the face', 'salt-gloss texture, relaxed summer shape'],
  ['sleepy-bedhead', 'Sleepy Bedhead', 'soft bedhead waves with frizzy cute texture', 'rough but adorable, breakup-recovery energy'],
  ['frizz-serum-smooth', 'Frizz Serum Smooth', 'smoothed frizz-control long layers', 'before-and-after polish, tame glossy ends'],
  ['side-french-braid', 'Side French Braid', 'side French braid sweeping from temple to shoulder', 'neat woven detail, romantic side profile'],
  ['double-dutch-braids', 'Double Dutch Braids', 'two tight Dutch braids with clean parting', 'sporty crisp braid rows, tidy ends'],
  ['waterfall-braid', 'Waterfall Braid', 'waterfall braid across loose curled hair', 'delicate woven cascade, pretty date styling'],
  ['loose-top-knot', 'Loose Top Knot', 'loose top knot with curled face tendrils', 'casual chic height, soft flyaways'],
  ['sleek-top-knot', 'Sleek Top Knot', 'sleek high top knot with polished edges', 'clean ballerina shape, glossy finish'],
  ['braided-bun', 'Braided Bun', 'braided bun coiled at the crown', 'elegant woven updo, smooth sides'],
  ['side-part-blowout', 'Side-Part Blowout', 'big side-part blowout with flipped ends', 'glamorous volume, sweeping front piece'],
  ['short-curly-pixie', 'Short Curly Pixie', 'short curly pixie with defined coils', 'soft cropped curls, cheekbone focus'],
  ['wavy-lob-bangs', 'Wavy Lob Bangs', 'wavy lob with airy eyebrow bangs', 'soft fringe, shoulder-length movement'],
  ['baby-bangs-bob', 'Baby Bangs Bob', 'short bob with tiny baby bangs', 'fashion-forward crop, smooth line'],
  ['long-straight-bangs', 'Long Straight Bangs', 'long straight hair with full blunt bangs', 'glossy curtain of hair, clean fringe'],
  ['curly-bangs', 'Curly Bangs', 'curly hair with short curly bangs', 'springy fringe, natural volume'],
  ['side-braid-ribbon', 'Side Braid Ribbon', 'side braid woven with a thin pink ribbon', 'visible ribbon detail, sweet boutique finish'],
  ['messy-half-bun', 'Messy Half Bun', 'half-up messy bun with loose waves underneath', 'easy cool-girl texture, soft lift'],
  ['sleek-low-bun', 'Sleek Low Bun', 'sleek low bun with center part', 'clean ballet line, polished shine'],
  ['romantic-updo', 'Romantic Updo', 'soft romantic updo with loose curled pieces', 'wedding guest polish, airy volume'],
  ['spiky-y2k-bun', 'Spiky Y2K Bun', 'spiky Y2K bun with face-framing strands', 'playful early-2000s attitude, glossy spikes'],
  ['layered-razor-cut', 'Layered Razor Cut', 'razor-cut long layers with textured ends', 'edgy movement, piecey shine'],
  ['long-v-cut-layers', 'Long V-Cut Layers', 'extra-long V-cut layers down the back', 'dramatic length, glossy tapered shape'],
  ['soft-corkscrew-curls', 'Soft Corkscrew Curls', 'long soft corkscrew curls with side part', 'defined spiral texture, pretty bounce'],
  ['big-pageant-curls', 'Big Pageant Curls', 'big glossy pageant curls with lifted crown', 'high-volume glam, polished ringlets'],
  ['retro-beehive', 'Retro Beehive', 'small retro beehive with curled ends', '60s vintage height, satin headband polish'],
  ['scarf-wrap-updo', 'Scarf Wrap Updo', 'updo wrapped with a pink satin scarf', 'retro vacation energy, tied scarf bow'],
  ['bandana-bangs', 'Bandana Bangs', 'loose hair with bandana headband and soft bangs', 'playful casual styling, visible fabric fold'],
  ['heart-clip-waves', 'Heart Clip Waves', 'soft waves with tiny heart clips at the temple', 'cute accessory focus, glossy bends'],
  ['star-clip-straight', 'Star Clip Straight', 'straight hair clipped with silver star barrettes', 'clean shine, tiny star details'],
  ['neon-streak-layers', 'Neon Streak Layers', 'long layered hair with two thin neon face streaks', 'bold streak accent, glossy base'],
  ['money-piece-waves', 'Money Piece Waves', 'loose waves with bright face-framing money pieces', 'front contrast highlight, salon-gloss finish'],
  ['ombre-long-waves', 'Ombre Long Waves', 'long waves with soft ombre lightened ends', 'smooth color fade, beachy movement'],
  ['split-dye-bob', 'Split Dye Bob', 'bob haircut with split-dye color blocking', 'half-and-half statement, sharp bob line'],
  ['glossy-extension-length', 'Glossy Extension Length', 'extra-long extension hair with smooth barrel waves', 'premium length, high-shine glamour'],
  ['sleek-side-profile-bob', 'Sleek Side Profile Bob', 'sleek ear-length bob with dramatic side profile curve', 'polished short shape, glossy tucked-under ends'],
];

const hairColors = [
  ['espresso-brunette', 'Espresso Brunette', 'deep espresso brunette hair color', 'rich dark shine with cool brown depth'],
  ['chocolate-brown', 'Chocolate Brown', 'warm chocolate brown hair color', 'soft glossy brunette warmth'],
  ['honey-bronde', 'Honey Bronde', 'honey bronde hair color', 'golden brown blonde blend with sunlit shine'],
  ['platinum-blonde', 'Platinum Blonde', 'icy platinum blonde hair color', 'bright cool blonde polish'],
  ['butter-blonde', 'Butter Blonde', 'soft butter blonde hair color', 'creamy warm blonde glow'],
  ['copper-red', 'Copper Red', 'copper red hair color', 'warm fiery copper shine'],
  ['cherry-cola', 'Cherry Cola', 'dark cherry cola red hair color', 'deep burgundy brunette gloss'],
  ['strawberry-blonde', 'Strawberry Blonde', 'strawberry blonde hair color', 'soft peachy gold warmth'],
  ['jet-black', 'Jet Black', 'jet black hair color', 'inky black mirror shine'],
  ['blue-black', 'Blue Black', 'blue-black hair color', 'cool midnight sheen'],
  ['rose-gold', 'Rose Gold', 'rose gold pink-blonde hair color', 'soft metallic blush shimmer'],
  ['pastel-pink', 'Pastel Pink', 'pastel pink hair color', 'cotton-candy pink softness'],
  ['lavender-mist', 'Lavender Mist', 'lavender purple hair color', 'misty pastel violet shine'],
  ['silver-fox', 'Silver Fox', 'silver grey hair color', 'cool metallic silver gloss'],
  ['mint-green', 'Mint Green', 'mint green hair color', 'soft fantasy pastel green'],
  ['aqua-blue', 'Aqua Blue', 'aqua blue hair color', 'bright mermaid blue shine'],
  ['sunset-orange', 'Sunset Orange', 'sunset orange hair color', 'warm vivid orange glow'],
  ['raven-purple', 'Raven Purple', 'black hair with purple sheen', 'dark violet reflective undertone'],
];

const clothing = [
  ['white-baby-tee', 'White Baby Tee', 'outfit', 'cropped baby tee', 'fitted white cotton baby tee with tiny pink heart embroidery', 'short crop, soft ribbed collar, casual everyday top', 'pink boutique hanger, folded jeans, lip gloss'],
  ['pink-ribbed-tank', 'Pink Ribbed Tank', 'outfit', 'ribbed tank top', 'baby pink ribbed cotton tank', 'thin straps, scoop neck, snug lounge fit', 'pink vanity drawer with pearl clips'],
  ['black-mesh-long-sleeve', 'Black Mesh Long Sleeve', 'outfit', 'sheer mesh top', 'black translucent mesh long sleeve top', 'high neck, lettuce hem, clubwear layering piece', 'black silk tray with silver jewelry'],
  ['cream-lace-cami', 'Cream Lace Cami', 'outfit', 'lace camisole', 'cream satin camisole with lace neckline', 'thin straps, glossy drape, romantic lounge shape', 'cream silk drawer and pearl necklace'],
  ['red-corset-top', 'Red Corset Top', 'outfit', 'corset top', 'red satin corset top with boning seams', 'sweetheart neckline, black lace trim, dramatic shape', 'red velvet vanity with compact mirror'],
  ['denim-crop-jacket', 'Denim Crop Jacket', 'outfit', 'cropped denim jacket', 'light wash cropped denim jacket', 'tiny heart patch, frayed hem, silver buttons', 'denim drawer with pink sunglasses'],
  ['latex-black-crop-top', 'Black Latex Crop Top', 'outfit', 'latex crop top', 'glossy black latex crop top', 'short fitted cut, shine highlights, minimal seams', 'black latex boutique tray with pink neon reflections'],
  ['latex-pink-bustier', 'Pink Latex Bustier', 'outfit', 'latex bustier', 'glossy bubblegum pink latex bustier', 'structured cups, front seam lines, high shine', 'pink neon vanity with chrome clips'],
  ['oversized-grey-hoodie', 'Oversized Grey Hoodie', 'outfit', 'oversized hoodie', 'soft grey oversized hoodie with tiny smile patch', 'slouchy fit, kangaroo pocket, cozy breakup look', 'rumpled pink bed with ice cream spoon'],
  ['white-button-up-tie-front', 'Tie-Front Button Up', 'outfit', 'tie-front shirt', 'white cotton button-up shirt tied at the waist', 'rolled sleeves, crisp collar, relaxed open styling', 'sunlit closet rail with denim shorts'],
  ['pink-ballet-wrap-top', 'Pink Ballet Wrap Top', 'outfit', 'wrap top', 'pale pink ballet wrap top', 'cross-tie waist, soft stretch fabric, dance-studio polish', 'pink studio mat and satin slippers'],
  ['leopard-satin-cami', 'Leopard Satin Cami', 'outfit', 'satin camisole', 'champagne leopard satin cami', 'black lace neckline, glossy liquid drape, date-night shine', 'leopard vanity tray and black ribbon'],
  ['schoolgirl-white-blouse', 'White Uniform Blouse', 'outfit', 'short sleeve blouse', 'white short sleeve blouse with pink trim', 'button front, crisp collar, uniform-inspired styling', 'pink locker mirror and ribbon tie'],
  ['cowgirl-tie-top', 'Cowgirl Tie Top', 'outfit', 'western tie top', 'white and red gingham tie-front crop top', 'tiny sleeves, knot front, playful western styling', 'pink cowgirl hat and denim shorts'],
  ['maid-costume-top', 'Maid Costume Top', 'outfit', 'costume top', 'black satin maid-inspired bodice with white ruffle trim', 'costume styling, puff sleeves, bow detail, no apron text', 'black-and-white lace tray with feather duster prop'],
  ['bunny-bodysuit', 'Bunny Costume Bodysuit', 'outfit', 'costume bodysuit', 'black satin bunny-inspired bodysuit with white collar bow', 'structured costume shape, glossy black finish, tasteful product flat lay', 'black velvet tray with bunny-ear headband'],
  ['angel-costume-top', 'Angel Costume Top', 'outfit', 'costume top', 'white satin angel costume top with tiny feather straps', 'soft sweetheart line, pearl trim, fantasy styling', 'white cloud silk drawer with gold halo prop'],
  ['devil-costume-top', 'Devil Costume Top', 'outfit', 'costume top', 'red latex devil-inspired crop top', 'glossy horns motif stitching, black piping, party costume shine', 'red neon vanity with tiny trident prop'],
  ['pink-cardigan-crop', 'Pink Cropped Cardigan', 'outfit', 'cropped cardigan', 'soft pink cropped cardigan with pearl buttons', 'cozy knit texture, slightly shrunken fit, sweet styling', 'pink knit drawer with pearl hair clip'],
  ['silver-sequin-tube-top', 'Silver Sequin Tube Top', 'outfit', 'tube top', 'silver sequin tube top', 'strapless sparkle, slim party fit, disco shine', 'silver vanity tray with glitter heels'],
  ['black-lace-bodysuit', 'Black Lace Bodysuit', 'outfit', 'lace bodysuit', 'black floral lace bodysuit with soft lining panels', 'long torso shape, scalloped edges, dramatic lace texture', 'black lace drawer with smoky perfume'],
  ['white-tennis-polo', 'White Tennis Polo', 'outfit', 'tennis polo', 'white cropped tennis polo with pink collar stripes', 'sporty crop, soft jersey texture, tiny heart button', 'tennis court bag with pink visor'],
  ['red-plaid-corset-cami', 'Red Plaid Corset Cami', 'outfit', 'corset camisole', 'red plaid corset camisole', 'lace-up front detail, black straps, punk schoolgirl styling', 'red plaid drawer with chain belt'],
  ['mint-satin-pajama-shirt', 'Mint Satin Pajama Shirt', 'outfit', 'pajama shirt', 'mint satin pajama shirt with white piping', 'short sleeve button front, glossy sleepwear drape', 'mint pillow drawer with moon lamp'],
  ['ivory-sheer-peasant-top', 'Ivory Sheer Peasant Top', 'outfit', 'peasant top', 'ivory sheer chiffon peasant top', 'tie neckline, puff sleeves, soft romantic transparency', 'ivory lace vanity with pressed flowers'],
  ['latex-red-mini-dress', 'Red Latex Mini Dress', 'outfit', 'latex mini dress', 'glossy red latex mini dress', 'strapless bodycon silhouette, high shine, clean seams', 'red neon boutique hanger with chrome clips'],
  ['black-latex-catsuit', 'Black Latex Catsuit', 'outfit', 'latex catsuit', 'glossy black latex catsuit', 'full-body costume garment flat lay, zipper detail, mirror shine', 'black latex tray with pink neon line'],
  ['pink-cheer-costume', 'Pink Cheer Costume', 'outfit', 'costume set', 'pink cheer-inspired crop shell and pleated skirt set', 'sporty costume styling, white stripe trim, satin bow accent', 'pink locker room tray with pom-poms'],
  ['sailor-costume-top', 'Sailor Costume Top', 'outfit', 'costume top', 'navy sailor-inspired crop top with white collar', 'tiny bow front, crisp trim, nautical costume styling', 'navy silk drawer with pearl buttons'],
  ['witchy-velvet-corset', 'Witchy Velvet Corset', 'outfit', 'velvet corset', 'black velvet corset top with purple ribbon lacing', 'pointed hem, silver moon charm, gothic costume polish', 'purple velvet vanity with moon compact'],

  ['pink-micro-mini-skirt', 'Pink Micro Mini Skirt', 'pants', 'micro mini skirt', 'baby pink stretch micro mini skirt', 'ultra-short cut, low waist, white piping, styled to pair over visible panties', 'pink closet tray with folded panties and lip gloss'],
  ['black-latex-mini-skirt', 'Black Latex Mini Skirt', 'pants', 'latex mini skirt', 'glossy black latex mini skirt', 'short bodycon cut, high shine, clean waistband', 'black latex drawer with chrome compact'],
  ['red-plaid-pleated-skirt', 'Red Plaid Pleated Skirt', 'pants', 'pleated mini skirt', 'red plaid pleated mini skirt', 'short pleats, black waistband, schoolgirl-inspired styling', 'red plaid drawer with chain and ribbons'],
  ['white-tennis-skirt', 'White Tennis Skirt', 'pants', 'tennis skirt', 'white pleated tennis skirt with pink stripe trim', 'sporty short length, built-in short hint, crisp folds', 'tennis bag tray with pink visor'],
  ['denim-micro-skirt', 'Denim Micro Skirt', 'pants', 'denim micro skirt', 'light wash denim micro skirt', 'raw hem, low-rise waist, tiny cherry back-pocket patch', 'denim drawer with rhinestone belt chain'],
  ['black-slit-midi-skirt', 'Black Slit Midi Skirt', 'pants', 'midi skirt', 'black satin midi skirt with high side slit', 'long silky drape, thigh-high slit, elegant shine', 'black satin hanger with pearl earrings'],
  ['cream-maxi-skirt', 'Cream Maxi Skirt', 'pants', 'maxi skirt', 'cream ribbed knit maxi skirt', 'long soft column shape, elastic waist, cozy texture', 'cream knit drawer with candle glow'],
  ['pink-ruffle-mini-skirt', 'Pink Ruffle Mini Skirt', 'pants', 'ruffle mini skirt', 'pink chiffon ruffle mini skirt', 'layered flutter hem, very short playful shape, satin waistband', 'pink tulle drawer with bow clips'],
  ['leopard-mesh-skirt', 'Leopard Mesh Skirt', 'pants', 'mesh mini skirt', 'sheer leopard mesh mini skirt with black waistband', 'transparent overlay styling, short clubwear cut', 'leopard silk tray with black sunglasses'],
  ['silver-sequin-mini-skirt', 'Silver Sequin Mini Skirt', 'pants', 'sequin mini skirt', 'silver sequin mini skirt', 'short party cut, sparkle texture, soft lining', 'silver glitter vanity with disco light'],
  ['black-lace-maxi-skirt', 'Black Lace Maxi Skirt', 'pants', 'lace maxi skirt', 'black sheer lace maxi skirt', 'long transparent lace panels, scalloped hem, dramatic overlay', 'black lace drawer with smoky perfume'],
  ['y2k-cargo-mini-skirt', 'Y2K Cargo Mini Skirt', 'pants', 'cargo mini skirt', 'khaki low-rise cargo mini skirt', 'tiny pockets, belt loops, very short Y2K styling', 'Y2K pink tray with flip phone charm'],
  ['pink-yoga-shorts', 'Pink Yoga Shorts', 'pants', 'yoga shorts', 'dusty pink high-waist yoga shorts', 'snug stretch fabric, smooth waistband, studio-ready cut', 'pink studio mat with scrunchie'],
  ['black-latex-shorts', 'Black Latex Shorts', 'pants', 'latex shorts', 'glossy black latex hot shorts', 'short fitted cut, high shine, clean seams', 'black neon drawer with chrome clips'],
  ['white-pajama-shorts', 'White Pajama Shorts', 'pants', 'pajama shorts', 'white cotton pajama shorts with tiny pink hearts', 'loose boxer-inspired cut, elastic waist, satin bow', 'white pillow drawer with pink moon lamp'],
  ['red-satin-boxer-shorts', 'Red Satin Boxer Shorts', 'pants', 'satin boxer shorts', 'red satin boxer-style lounge shorts', 'loose short cut, white piping, glossy drape', 'red silk pillow with compact mirror'],
  ['grey-sweat-shorts', 'Grey Sweat Shorts', 'pants', 'sweat shorts', 'heather grey soft sweat shorts', 'rolled hem, drawstring waist, cozy casual texture', 'breakup bedroom tray with hoodie and ice cream spoon'],
  ['black-flare-yoga-pants', 'Black Flare Yoga Pants', 'pants', 'flare yoga pants', 'black high-waist flare yoga pants', 'soft stretch fabric, long flare leg, clean seam lines', 'studio mat with pink water bottle'],
  ['low-rise-cargo-pants', 'Low Rise Cargo Pants', 'pants', 'cargo pants', 'olive low-rise cargo pants with slim pockets', 'slouchy leg, drawstring cuffs, Y2K utility styling', 'olive drawer with silver chain belt'],
  ['pink-velour-track-pants', 'Pink Velour Track Pants', 'pants', 'velour track pants', 'bubblegum pink velour track pants', 'low-rise waist, flare leg, white stripe trim, plush shine', 'pink Y2K closet with rhinestone phone case'],
  ['cream-lace-bloomers', 'Cream Lace Bloomers', 'pants', 'lace bloomers', 'cream lace bloomer shorts', 'ruffle hem, loose vintage cut, satin waist ribbon', 'cream lace drawer with pearl pins'],
  ['black-tulle-tutu-skirt', 'Black Tulle Tutu Skirt', 'pants', 'tulle skirt', 'black layered tulle mini skirt', 'short tutu shape, satin waistband, dramatic volume', 'black dance bag with pink ballet ribbons'],
  ['pink-latex-pencil-skirt', 'Pink Latex Pencil Skirt', 'pants', 'latex pencil skirt', 'glossy pink latex pencil skirt', 'knee length, high waist, tight sleek shine', 'pink latex boutique rack with chrome hanger'],
  ['white-wrap-skirt', 'White Wrap Skirt', 'pants', 'wrap skirt', 'white cotton wrap mini skirt', 'tie side, short clean beachy cut, pink shell charm', 'white resort drawer with shell accessories'],
  ['purple-velvet-mini-skirt', 'Purple Velvet Mini Skirt', 'pants', 'velvet mini skirt', 'deep purple velvet mini skirt', 'short fitted cut, black lace hem, plush texture', 'purple velvet vanity with moon compact'],
  ['denim-midi-skirt', 'Denim Midi Skirt', 'pants', 'denim midi skirt', 'medium blue denim midi skirt with front slit', 'longer casual cut, frayed slit, silver button', 'denim hanger with white baby tee'],
  ['black-leather-mini-skirt', 'Black Leather Mini Skirt', 'pants', 'leather mini skirt', 'black faux leather mini skirt', 'short A-line cut, zipper front, matte shine', 'black vanity tray with red lipstick'],
  ['pink-gingham-skirt', 'Pink Gingham Skirt', 'pants', 'gingham mini skirt', 'pink and white gingham mini skirt', 'short flared cut, tiny bow belt, picnic sweetness', 'pink picnic drawer with cherry lip balm'],
  ['angel-feather-skirt', 'Angel Feather Skirt', 'pants', 'costume skirt', 'white feather-trim costume mini skirt', 'short fantasy costume cut, soft feather hem, satin waistband', 'white cloud silk tray with gold halo prop'],
  ['devil-red-latex-skirt', 'Devil Red Latex Skirt', 'pants', 'latex costume skirt', 'red latex costume mini skirt', 'short pointed hem, black piping, glossy devil styling', 'red neon vanity with tiny trident prop'],
];

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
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

const specs = [
  ...hairStyles.map(([slug, title, pattern, detail]) => ({
    slug, title, slot: 'hair', group: 'hair', cut: 'side-profile hairstyle portrait',
    pattern, detail,
    backdrop: 'Cotton Club pink-and-white salon backdrop with soft polka dots and lace mirror edge',
  })),
  ...hairColors.map(([slug, title, pattern, detail]) => ({
    slug, title, slot: 'hairColor', group: 'hair-colors', cut: 'side-profile hair color portrait',
    pattern, detail,
    backdrop: 'Cotton Club salon color-card backdrop with silk ribbons and tiny color swatches',
  })),
  ...clothing.map(([slug, title, slot, cut, pattern, detail, backdrop]) => ({
    slug, title, slot, group: slot === 'pants' ? 'pants' : 'outfits', cut, pattern, detail, backdrop,
  })),
];

function promptFor(spec, safe = false) {
  if (spec.slot === 'hair' || spec.slot === 'hairColor') {
    return [
      'Premium Cotton Club mobile game unlock card art.',
      'Adult Lucy, age 24, clothed shoulders-up side-profile portrait used only to model hair. No nudity, no lingerie focus, no childlike styling.',
      `${spec.title} ${spec.slot}-slot collectible.`,
      safe ? 'Tasteful conservative salon portrait, side profile.' : `Hair focus: ${spec.pattern}.`,
      `Details: ${spec.detail}.`,
      `Background world: ${spec.backdrop}.`,
      'Realistic attractive adult woman, consistent soft Lucy face, side-ish 3/4 profile, clean salon lighting, hair silhouette fully visible.',
      'Vertical 3:4 collectible card art, no readable text, no logo, no watermark, no UI frame.',
    ].join(' ');
  }
  return [
    'Premium Cotton Club mobile game unlock item-card art.',
    `Item-only ${spec.slot === 'pants' ? 'women bottoms / skirt / pants product' : 'women top / outfit / costume garment'} flat lay. No person, no model, no mannequin, no body, no skin, no legs, no torso.`,
    `${spec.title} ${spec.slot}-slot collectible.`,
    safe ? `Tasteful conservative ${spec.cut} product view.` : `Silhouette/type: ${spec.cut}, clean full product flat-lay view.`,
    `Material/pattern: ${spec.pattern}.`,
    `Details: ${spec.detail}.`,
    `Background world: ${spec.backdrop}.`,
    'Keep the Cotton Club pink-and-white boutique look: soft polka dots, lace edge, silky drawer styling, premium mobile game asset.',
    'Realistic texture, centered full item, generous padding, boutique lighting.',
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
  const id = `xai-hair-clothes-${spec.slug}-card`;
  const outPath = path.join(OUT_DIR, spec.group, `${id}.png`);
  const metaPath = path.join(META_DIR, `${id}.json`);
  const asset = {
    id,
    title: `${spec.title} Item Card`,
    kind: `xai-hair-clothes-${spec.group}-item-card`,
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
  let prompt = promptFor(spec);
  let safeRetry = false;
  let result;
  try {
    result = await callXai(prompt);
  } catch (error) {
    if (!/safety|policy|content|blocked|moderation|invalid argument/i.test(error.message)) throw error;
    safeRetry = true;
    prompt = promptFor(spec, true);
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
  updateJob('Starting 158-card hair/color/clothes expansion batch.', {
    status: 'in_progress',
    currentStep: 'Generating 158 hairstyle, hair color, and clothing cards.',
    nextAction: 'Generate hair, hair colors, tops, skirts, latex, and costume pieces.',
  });
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    updateJob(`Generating item ${i + 1}/${specs.length}: ${spec.title}`, {
      status: 'in_progress',
      currentStep: `Generating ${i + 1}/${specs.length}: ${spec.title}`,
      nextAction: i + 1 < specs.length ? `Generate ${i + 2}/${specs.length}.` : 'Write manifest.',
    });
    const asset = await generateOne(spec, i);
    assets.push(asset);
    catalogAssets(assets);
    updateJob(`Completed item ${i + 1}/${specs.length}: ${spec.title}`, {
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
  const manifestPath = path.join(META_DIR, 'xai-hair-clothes-expansion-manifest.json');
  writeJson(manifestPath, manifest);
  updateJob('Completed 158-card hair/color/clothes expansion generation.', {
    status: 'generated_assets',
    currentStep: 'Generated all 158 hair/color/clothes cards.',
    lastCompletedStep: 'All 158 expansion cards generated and added to asset catalog.',
    nextAction: 'Wire generated cards into App.tsx and data/gameContent.ts.',
  });
  console.log(JSON.stringify({ outDir: OUT_DIR, manifest: manifestPath, elapsedSeconds: manifest.elapsedSeconds }, null, 2));
}

main().catch(error => {
  updateJob(`Hair/color/clothes expansion failed: ${error.message}`, {
    status: 'failed',
    currentStep: 'Hair/color/clothes generation failed.',
    nextAction: 'Inspect script output and retry after fixing prompt or API issue.',
  });
  console.error(error);
  process.exit(1);
});
