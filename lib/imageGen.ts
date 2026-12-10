import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { GLOW_ITEMS, STARTER_PROFILE, type GlowItem } from '../data/gameContent';

type EquipSlot = GlowItem['slot'] | 'layer';
type Equipped = Partial<Record<EquipSlot, GlowItem>>;

const TOKEN = process.env.EXPO_PUBLIC_XAI_API_KEY;
const XAI_IMAGE_URL = 'https://api.x.ai/v1/images/generations';
const XAI_IMAGE_EDIT_URL = 'https://api.x.ai/v1/images/edits';
const XAI_CHEAP_MODEL = process.env.EXPO_PUBLIC_XAI_CHEAP_MODEL || process.env.EXPO_PUBLIC_XAI_IMAGE_MODEL || 'grok-imagine-image';
const XAI_QUALITY_MODEL = process.env.EXPO_PUBLIC_XAI_QUALITY_MODEL || 'grok-imagine-image-quality';
const REPLICATE_TOKEN = process.env.EXPO_PUBLIC_REPLICATE_TOKEN;
const REPLICATE_MODEL = 'black-forest-labs/flux-schnell';
const REPLICATE_IMAGE_URL = `https://api.replicate.com/v1/models/${REPLICATE_MODEL}/predictions`;
const LOCAL_IMAGE_PROXY_URL = process.env.EXPO_PUBLIC_IMAGE_PROXY_URL || (Platform.OS === 'web' ? '/api/generate' : 'http://localhost:8098/generate');
// Cache prefix bumped — prompt builder now strips meta-language from item
// addPrompts and leads with a concrete "wearing X" clause. Old cached gens
// (that produced default white underwear because the model gave up parsing
// the bloated original prompt) must be discarded.
// Cache bumped — diptych ('combo') mode added. Photos now carry a `layer`
// field; we don't want pre-combo gens accidentally served as combos.
// Cache bumped — combo mode is back to a simple two-panel diptych:
// clothes on one side, selected base layers/no-outerwear on the other.
const CACHE_PREFIX = 'gen:photo:v28:';
const PROVIDER_PROMPT_CHAR_LIMIT = 4800;
const MIN_GENERATED_AGE = 24;

// 'full' = all equipped items in one shot.
// 'underwear' = just base layer (bra, panty, hosiery, hair, makeup, nails).
// 'outerwear' = fully dressed; undergarments hidden under the outer layer.
// 'combo' = two-panel diptych — one gen yields clothes and no-outerwear views.
export type LayerMode = 'full' | 'underwear' | 'outerwear' | 'combo';

// Active doll's identity descriptors. When present, the prompt builder
// prepends a "she is [age] with [hair] [skin] [build] [face] [vibe]" line
// so every gen respects the doll the player is shooting.
export type DollFaceFeatureMap = {
  faceShape?: string;
  eyeShape?: string;
  eyeColor?: string;
  eyeSpacing?: string;
  eyebrows?: string;
  nose?: string;
  lips?: string;
  cheekbones?: string;
  jawline?: string;
  skinTexture?: string;
  smile?: string;
  distinguishing?: string;
};

export type DollDescriptor = {
  name?: string;
  age?: number;
  ethnicity?: string;
  skinTone?: string;
  hairStyle?: string;
  hairColor?: string;
  hairLength?: string;
  hairTexture?: string;
  height?: string;
  weight?: string;
  bodyShape?: string;
  bust?: string;
  hips?: string;
  face?: string;
  vibe?: string;
  features?: DollFaceFeatureMap;
  inspirationUri?: string;
};

type GenOptions = {
  promptPatch?: string;
  force?: boolean;
  layer?: LayerMode;
  doll?: DollDescriptor;
  companion?: DollDescriptor;
  qualityMode?: 'cheap' | 'quality';
};

function xaiModelForQuality(qualityMode: 'cheap' | 'quality' = 'cheap') {
  return qualityMode === 'quality' ? XAI_QUALITY_MODEL : XAI_CHEAP_MODEL;
}

function dollIdentityClause(doll?: DollDescriptor): string {
  if (!doll) return '';
  const parts: string[] = [];
  const safeAge = Math.max(MIN_GENERATED_AGE, Math.round(Number.isFinite(doll.age ?? NaN) ? doll.age! : MIN_GENERATED_AGE));
  parts.push(`a ${safeAge}-year-old woman`);
  if (doll.ethnicity) parts.push(doll.ethnicity);
  if (doll.skinTone) parts.push(`${doll.skinTone} skin`);

  // Build the hair phrase from style + length + texture + color when available
  const hairBits = [doll.hairLength, doll.hairTexture, doll.hairStyle, doll.hairColor].filter(Boolean);
  if (hairBits.length) parts.push(hairBits.join(' ') + ' hair');

  if (doll.height) parts.push(doll.height);
  if (doll.weight) parts.push(`${doll.weight} build`);
  if (doll.bodyShape) parts.push(doll.bodyShape);
  if (doll.bust) parts.push(doll.bust);
  if (doll.hips) parts.push(doll.hips);

  // Detailed facial features carry the most identity weight. List them with
  // the field name so the model treats them as anatomical anchors rather
  // than vague atmosphere.
  if (doll.features) {
    const f = doll.features;
    const featureLines = [
      f.faceShape       ? `face shape: ${f.faceShape}` : null,
      f.eyeShape        ? `eye shape: ${f.eyeShape}` : null,
      f.eyeColor        ? `eye color: ${f.eyeColor}` : null,
      f.eyeSpacing      ? `eye spacing: ${f.eyeSpacing}` : null,
      f.eyebrows        ? `eyebrows: ${f.eyebrows}` : null,
      f.nose            ? `nose: ${f.nose}` : null,
      f.lips            ? `lips: ${f.lips}` : null,
      f.cheekbones      ? `cheekbones: ${f.cheekbones}` : null,
      f.jawline         ? `jawline: ${f.jawline}` : null,
      f.skinTexture     ? `skin texture: ${f.skinTexture}` : null,
      f.smile           ? `smile: ${f.smile}` : null,
      f.distinguishing  ? `distinguishing: ${f.distinguishing}` : null,
    ].filter(Boolean) as string[];
    if (featureLines.length) parts.push(featureLines.join('; '));
  } else if (doll.face) {
    // Fall back to the old aggregate face string when features aren't extracted.
    parts.push(doll.face);
  }

  if (doll.vibe) parts.push(doll.vibe);
  return parts.join(', ');
}

function selectedMuseIdentityLock(doll?: DollDescriptor, label = 'PRIMARY MUSE'): string | null {
  if (!doll) return null;
  const safeAge = Math.max(MIN_GENERATED_AGE, Math.round(Number.isFinite(doll.age ?? NaN) ? doll.age! : MIN_GENERATED_AGE));
  const details: string[] = [
    doll.name ? `name: ${doll.name}` : null,
    `age: ${safeAge}, clearly 24+ adult`,
    doll.ethnicity ? `heritage: ${doll.ethnicity}` : null,
    doll.skinTone ? `skin tone: ${doll.skinTone}` : null,
    doll.hairColor ? `hair color: ${doll.hairColor}` : null,
    doll.hairStyle ? `hair style: ${doll.hairStyle}` : null,
    doll.hairLength ? `hair length: ${doll.hairLength}` : null,
    doll.hairTexture ? `hair texture: ${doll.hairTexture}` : null,
    doll.height ? `height: ${doll.height}` : null,
    doll.weight ? `build/weight: ${doll.weight}` : null,
    doll.bust ? `bust: ${doll.bust}` : null,
    doll.hips ? `hips/butt: ${doll.hips}` : null,
    doll.face ? `face anchor: ${doll.face}` : null,
    doll.vibe ? `personality/vibe: ${doll.vibe}` : null,
  ].filter(Boolean) as string[];

  if (doll.features) {
    const f = doll.features;
    details.push(...[
      f.faceShape ? `face shape: ${f.faceShape}` : null,
      f.eyeShape ? `eye shape: ${f.eyeShape}` : null,
      f.eyeColor ? `eye color: ${f.eyeColor}` : null,
      f.eyeSpacing ? `eye spacing: ${f.eyeSpacing}` : null,
      f.eyebrows ? `eyebrows: ${f.eyebrows}` : null,
      f.nose ? `nose: ${f.nose}` : null,
      f.lips ? `lips: ${f.lips}` : null,
      f.cheekbones ? `cheekbones: ${f.cheekbones}` : null,
      f.jawline ? `jawline: ${f.jawline}` : null,
      f.skinTexture ? `skin texture: ${f.skinTexture}` : null,
      f.smile ? `smile: ${f.smile}` : null,
      f.distinguishing ? `distinguishing: ${f.distinguishing}` : null,
    ].filter(Boolean) as string[]);
  }

  return [
    'IDENTITY_LOCK_START',
    `${label}: exact saved muse identity. ${details.join('; ')}`,
    'Do not randomize her hair, hair color, apparent weight/build, skin tone, ethnicity, facial features, height, bust, hips, or age. Outfit, pose, and scene may change; the saved muse must still look like the same adult person.',
    'IDENTITY_LOCK_END.',
  ].join(' ');
}

function selectedMuseIdentityReminder(doll?: DollDescriptor, label = 'primary muse'): string | null {
  if (!doll) return null;
  const hair = [doll.hairLength, doll.hairTexture, doll.hairStyle, doll.hairColor].filter(Boolean).join(' ');
  const build = [doll.height, doll.weight, doll.bust, doll.hips].filter(Boolean).join(', ');
  return `${label} identity reminder: keep ${doll.name || 'the saved muse'} consistent; hair=${hair || 'saved hair'}, body=${build || 'saved build'}, skin=${doll.skinTone || 'saved skin tone'}, same adult face and proportions.`;
}

const INNER_LAYER_SLOTS = new Set<EquipSlot>(['bra', 'panty', 'hosiery']);
const OUTER_LAYER_SLOTS = new Set<EquipSlot>(['outfit', 'layer', 'pants', 'shoes', 'accessory', 'swim']);
const NEUTRAL_SLOTS = new Set<EquipSlot>(['hair', 'hairColor', 'makeup', 'nails']);

// Some accessories are intimate (body chains, belly rings, hip chains, garter
// belts) and should ONLY appear in the underwear scene. Others (necklaces,
// earrings, rings, watches, bracelets) are visible whether she's dressed or
// not, so they appear in BOTH layers. Hats/scarves/belts default to outer.
type AccessoryScope = 'inner' | 'outer' | 'both';

function accessoryScope(item: GlowItem): AccessoryScope {
  const text = itemText(item);
  // Intimate / body-revealing — show only when underwear is exposed
  if (/\b(body chain|belly chain|belly button ring|belly ring|navel ring|navel piercing|hip chain|garter belt|garter strap|pastie|pasties|nipple (?:cover|ring|tassel))\b/i.test(text)) {
    return 'inner';
  }
  // Universal jewelry visible in both layers
  if (/\b(earring|earrings|stud|hoop|necklace|pendant|choker(?: necklace)?|tiara|crown|brooch|bracelet|bangle|wristband|watch|finger ring|anklet|ankle bracelet)\b/i.test(text)) {
    return 'both';
  }
  // Default for accessory slot: outer-only (hats, sunglasses, scarves, belts, etc.)
  return 'outer';
}

function effectiveSlotScope(slot: EquipSlot, item: GlowItem): AccessoryScope | 'neutral' {
  if (NEUTRAL_SLOTS.has(slot)) return 'neutral';
  if (INNER_LAYER_SLOTS.has(slot)) return 'inner';
  if (slot === 'accessory') return accessoryScope(item);
  if (OUTER_LAYER_SLOTS.has(slot)) return 'outer';
  return 'outer';
}

function filterEquippedForLayer(equipped: Equipped, layer: LayerMode): Equipped {
  // 'full' and 'combo' use the whole equipped set; combo handles its split internally.
  if (layer === 'full' || layer === 'combo') return equipped;
  const out: Equipped = {};
  for (const [slot, item] of Object.entries(equipped) as [EquipSlot, GlowItem | undefined][]) {
    if (!item) continue;
    const scope = effectiveSlotScope(slot, item);
    const keep =
      scope === 'neutral' ||
      scope === 'both' ||
      (layer === 'underwear' && scope === 'inner') ||
      (layer === 'outerwear' && scope === 'outer');
    if (keep) out[slot] = item;
  }
  return out;
}

function partitionEquipped(equipped: Equipped) {
  // 'both' items end up in both panels of a diptych. We allow duplicates
  // across `inner` and `outer` so the wearing clauses for each panel mention them.
  const inner: Equipped = {};
  const outer: Equipped = {};
  const neutral: Equipped = {};
  for (const [slot, item] of Object.entries(equipped) as [EquipSlot, GlowItem | undefined][]) {
    if (!item) continue;
    const scope = effectiveSlotScope(slot, item);
    if (scope === 'neutral') neutral[slot] = item;
    else if (scope === 'inner') inner[slot] = item;
    else if (scope === 'outer') outer[slot] = item;
    else if (scope === 'both') { inner[slot] = item; outer[slot] = item; }
  }
  return { inner, outer, neutral };
}

const PROMPT_LAYER_ORDER: Record<EquipSlot, number> = {
  storyKey: 0,
  hairColor: 1,
  hair: 2,
  makeup: 3,
  nails: 4,
  bra: 10,
  panty: 11,
  hosiery: 12,
  outfit: 20,
  layer: 21,
  pants: 22,
  shoes: 23,
  accessory: 24,
  swim: 25,
};

const OUTER_LAYER_TOKENS = [
  'shirt',
  'tee',
  'top',
  'tank',
  'cami',
  'camisole',
  'blouse',
  'button-up',
  'button up',
  'polo',
  'hoodie',
  'cardigan',
  'jacket',
  'coat',
  'blazer',
  'dress',
  'skirt',
  'shorts',
  'pants',
  'jeans',
  'leggings',
  'catsuit',
  'costume',
];

const JACKET_TOKENS = ['jacket', 'shacket', 'cardigan', 'hoodie', 'coat', 'blazer', 'flannel', 'overshirt', 'trench', 'puffer', 'raincoat', 'robe', 'kimono'];
const WARDROBE_SLOTS = new Set<EquipSlot>([
  'bra',
  'panty',
  'hosiery',
  'pants',
  'outfit',
  'layer',
  'shoes',
  'accessory',
  'swim',
  'hair',
  'hairColor',
  'makeup',
  'nails',
]);

const SLOT_LABELS: Partial<Record<EquipSlot, string>> = {
  hair: 'hair style',
  hairColor: 'hair color',
  makeup: 'makeup',
  nails: 'nails',
  bra: 'bra',
  panty: 'panties',
  hosiery: 'hosiery',
  pants: 'bottoms',
  outfit: 'shirt/top',
  layer: 'outer jacket layer',
  shoes: 'shoes',
  accessory: 'accessory',
  swim: 'swimwear',
};

function itemText(item: GlowItem): string {
  return [
    item.id,
    item.name,
    item.slot,
    item.collection,
    item.flavor,
    item.boostLabel,
    ...item.tags,
    ...item.addPrompt,
  ].join(' ').toLowerCase();
}

function hasAnyToken(item: GlowItem, tokens: string[]): boolean {
  const text = itemText(item);
  return tokens.some(token => text.includes(token));
}

function isJacketLayerPromptItem(item: GlowItem): boolean {
  if (item.slot !== 'outfit') return false;
  if (isFullAttireItem(item) || isTopLayerDressItem(item)) return false;
  const text = itemText(item);
  if (/\b(dress|sundress|gown|romper|jumpsuit|catsuit|bodysuit|uniform|costume|swimsuit|one-piece|lingerie kit|full attire|full-attire)\b/i.test(text)) return false;
  return /\b(jacket|shacket|coat|trench|puffer|raincoat|blazer|cardigan|hoodie|zip hoodie|sweatshirt|flannel|overshirt|robe|kimono|outer layer|layering piece)\b/i.test(text);
}

function promptSlotForItem(item: GlowItem): EquipSlot {
  return isJacketLayerPromptItem(item) ? 'layer' : item.slot;
}

function orderedPromptItems(items: GlowItem[]): GlowItem[] {
  return [...items].sort((a, b) => {
    const layerDiff = (PROMPT_LAYER_ORDER[promptSlotForItem(a)] ?? 99) - (PROMPT_LAYER_ORDER[promptSlotForItem(b)] ?? 99);
    return layerDiff || a.id.localeCompare(b.id);
  });
}

function isFullAttireItem(item: GlowItem): boolean {
  return /\b(full-attire|full attire|full suit|catsuit visually replaces|replaces and hides all separate clothes)\b/i.test(itemText(item));
}

function isTopLayerDressItem(item: GlowItem): boolean {
  return /\b(top-layer|sundress|outermost dress|visible top layer|top layer dress)\b/i.test(itemText(item));
}

function visiblePromptItems(items: GlowItem[]): GlowItem[] {
  const fullAttire = items.find(isFullAttireItem);
  if (!fullAttire) return items;
  return items.filter(item =>
    item.id === fullAttire.id ||
    item.slot === 'hair' ||
    item.slot === 'hairColor' ||
    item.slot === 'makeup' ||
    item.slot === 'nails' ||
    item.slot === 'storyKey'
  );
}

// Tokens that appear in catalog item addPrompts but are meta-instructions
// (telling a designer what to do) rather than visual descriptions. The model
// can't draw "exact unlock-card design" — it just gets confused, so strip them.
const META_TOKEN_PATTERNS = [
  /\bexact\b.*\bdesign\b/i,
  /\bunlock[- ]card\b/i,
  /\bcard[- ]design\b/i,
  /\bcatalog[- ](?:card|page)\b/i,
  /\bediton[a-z]+\b/i,
  /\beditorial styling\b/i,
  /\bclearly visible\b.*\bstyling\b/i,
  /\bcut, material, color, trim, shine, and styling\b/i,
  /\b(?:cut|material|color|trim|shine|styling) clearly visible\b/i,
  /\bprop\s+editorial\b/i,
  /\bpop[- ]?out\b/i,
];

function isVisualLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return !META_TOKEN_PATTERNS.some(re => re.test(trimmed));
}

function compactVisualLine(line: string): string {
  return line
    .replace(/\bwith\b/gi, 'w/')
    .replace(/\band\b/gi, '&')
    .replace(/\bsoft\b/gi, 'soft')
    .replace(/\beditorial styling\b/gi, '')
    .replace(/\bclearly visible\b/gi, '')
    .replace(/\bexact\b.*$/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .trim()
    .slice(0, 180)
    .replace(/[,;\s]+$/g, '');
}

function conciseItemPrompt(item: GlowItem): string {
  // Use only the lines that read as visual descriptions, not meta directives.
  const visual = item.addPrompt
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(isVisualLine)
    .map(compactVisualLine)
    .filter(Boolean)
    .slice(0, 2);
  if (visual.length) return visual.join(', ');
  // Fallback to flavor text if every addPrompt line was meta. Strip
  // sentence punctuation so it slots into a comma-joined list cleanly.
  return compactVisualLine(item.flavor.replace(/\s+/g, ' ').replace(/\.+$/, '').trim());
}

// Where each slot's item should sit on the body. Diffusion models hallucinate
// floating/displaced clothing when given a list of items without anatomical
// placement, so we wrap each item phrase with its location.
const SLOT_BODY_LOCATION: Partial<Record<EquipSlot, string>> = {
  hair: 'hair style:',
  hairColor: 'hair color:',
  makeup: 'makeup:',
  nails: 'nail styling:',
  bra: 'on the chest/base layer:',
  panty: 'on the hips/base bottom:',
  hosiery: 'on the legs:',
  pants: 'on the lower body:',
  outfit: 'on the torso/base top:',
  layer: 'outer jacket layer over the top:',
  shoes: 'on the feet:',
  accessory: 'accessory:',
  swim: 'swimwear:',
};

// Build a single tight clause. Each item gets an anatomical placement label
// so the model places it anatomically instead of floating it nearby.
function builtWearingClause(items: GlowItem[]): string {
  const wardrobeItems = items.filter(item => WARDROBE_SLOTS.has(promptSlotForItem(item)));
  if (!wardrobeItems.length) return '';
  const phrases = wardrobeItems.map(item => {
    const slot = promptSlotForItem(item);
    const verb = SLOT_BODY_LOCATION[slot] || (SLOT_LABELS[slot] || slot) + ':';
    return `${verb} ${conciseItemPrompt(item)}`;
  });
  return phrases.join('. ');
}

const PRESERVED_PROMPT_LOCK_RE = /(?:WARDROBE_LOCK_START|IDENTITY_LOCK_START)\b.*?(?:WARDROBE_LOCK_END|IDENTITY_LOCK_END)\.?/gi;

const WARDROBE_LOCK_SLOT_ORDER: EquipSlot[] = [
  'swim',
  'outfit',
  'layer',
  'pants',
  'bra',
  'panty',
  'hosiery',
  'shoes',
  'accessory',
  'hairColor',
  'hair',
  'makeup',
  'nails',
];

function wardrobeLockItems(items: GlowItem[]): GlowItem[] {
  return orderedPromptItems(items.filter(item => WARDROBE_SLOTS.has(promptSlotForItem(item))));
}

function selectedWardrobeLock(items: GlowItem[], label: string): string | null {
  const wardrobeItems = wardrobeLockItems(items);
  if (!wardrobeItems.length) return null;
  const lines = wardrobeItems.map(item => {
    const itemSlot = promptSlotForItem(item);
    const slot = SLOT_LABELS[itemSlot] || itemSlot;
    const detail = conciseItemPrompt(item).slice(0, 130).replace(/[,;\s]+$/g, '');
    return `${slot}: ${item.name}; ${detail}`;
  });
  return [
    'WARDROBE_LOCK_START',
    `${label}: exact selected wardrobe only. These items are mandatory and override the reference photo.`,
    ...lines,
    'Do not invent random clothes, do not preserve old clothes from the reference photo, do not substitute generic colors, cuts, patterns, trim, lace, shine, opacity, fabric, waistband, coverage, or accessories.',
    'WARDROBE_LOCK_END.',
  ].join(' ');
}

function selectedWardrobeReminder(items: GlowItem[], label: string): string | null {
  const wardrobeItems = wardrobeLockItems(items);
  if (!wardrobeItems.length) return null;
  const names = wardrobeItems.map(item => {
    const itemSlot = promptSlotForItem(item);
    return `${SLOT_LABELS[itemSlot] || itemSlot}=${item.name}`;
  }).join('; ');
  return `${label} wardrobe reminder: ${names}. Exact selected items only; no random outfit substitutions.`;
}

function exactBaseLayerLock(equipped: Equipped): string | null {
  const lines: string[] = [];
  const bra = equipped.bra;
  const panty = equipped.panty;
  if (bra) {
    lines.push(`BRA MUST MATCH: ${bra.name}; ${conciseItemPrompt(bra)}`);
  }
  if (panty) {
    lines.push(`PANTY MUST MATCH: ${panty.name}; ${conciseItemPrompt(panty)}`);
  }
  if (!lines.length) return null;
  return [
    'EXACT BASE-LAYER LOCK:',
    ...lines,
    'Do not substitute a plain set, do not change the color, pattern, trim, cut, waistband, lace, shine, opacity, or material. When base layers are visible, these exact details are the priority visual target.',
  ].join(' ');
}

function baseLayerOverrideClause(promptPatch?: string | null): string | null {
  const patch = promptPatch?.replace(/\s+/g, ' ').trim();
  if (!patch) return null;
  const mentionsBaseLayer = /\b(bra|panty|panties|thong|g-string|v-string|string|bikini top|bikini bottom|underwear|lingerie|bralette|demi|balconette|plunge|cheeky|tanga|boyshort|brief|lace|satin|silk|cotton|mesh|sheer|pinstripe|polka|stripe|dot|gingham|floral|leopard|bow|trim|waistband)\b/i.test(patch);
  if (!mentionsBaseLayer) return null;
  return `USER BRA/PANTY OVERRIDE: ${patch}. If this conflicts with the selected bra or panty, the user's bra/panty color, pattern, cut, and material words win. Apply this override specifically to visible underwear/base-layer panels.`;
}

function pantyBackCoverageClause(panty?: GlowItem | null): string | null {
  if (!panty) return null;
  const text = [panty.id, panty.name, panty.collection, panty.flavor, ...panty.tags, ...panty.addPrompt]
    .join(' ')
    .toLowerCase();
  const coverage =
    /\b(g-string|v-string|string|thong)\b/.test(text) ? 'minimal narrow thong back coverage' :
    /\b(cheeky|brazilian|tanga)\b/.test(text) ? 'cheeky medium back coverage' :
    /\b(boyshort|hipster|brief|full|high-waist|high waisted|french knicker)\b/.test(text) ? 'fuller back coverage' :
    'the exact back coverage of the equipped panty';
  return `a full-length mirror behind her is angled so the viewer can clearly see the rear reflection of the panty; the reflection must show ${coverage}, the waistband height, side straps, back cut, and pattern placement while the front view still shows her full body`;
}

function isDressingRoomPrompt(text?: string | null) {
  return /\b(dressing|fitting|closet|boutique mirror|mirror studio|vanity|intimate velvet|cotton club dressing)\b/i.test(text || '');
}

// One short framing line that locks pose composition. Anything longer
// competes with the per-item placement clauses.
const SUBJECT_LEAD = [
  'full body photograph of a single 24-year-old woman, visible head to toe, soft natural studio lighting, photorealistic, natural fashion try-on framing',
  'model must read clearly as 24 or older, mature adult woman, no teen styling, no youthful school-age cues',
];

// Hard-anchor pose that ensures every garment sits on the right body part
// regardless of what the catalog poseHint says. Catalog poseHints often
// emphasize "garment clearly visible" which pushes the model toward floating
// flat-lay style — this overrides that.
const COMPOSITION_LOCK = 'every garment is worn on the correct body part: bra on chest, panties on hips, hosiery on legs, shoes on feet — nothing floating, nothing displaced, no extra duplicate clothing';
const AVATAR_CROP_LOCK = 'portrait-safe full-body framing: vertical 3:4 fashion portrait, never landscape. The entire head, hair, face, neck, torso, hips, legs, and feet are inside the image with 10% clean headroom above the hair. The face is centered horizontally, eyes in the upper third, no chopped forehead, no cut-off chin, no headless crop, no face pushed outside the frame, no face hidden by phone or props. Compose so a mobile portrait stage can display the full face without cropping';

function outfitPoseHaystack(items: GlowItem[]): string {
  return items
    .flatMap(item => [item.id, item.name, item.slot, item.collection, item.flavor, item.boostLabel, ...item.tags, ...item.addPrompt])
    .join(' ')
    .toLowerCase();
}

function hasThongCut(items: GlowItem[]) {
  return /\b(g-string|v-string|string thong|string|thong|narrow back|narrow-back)\b/.test(outfitPoseHaystack(items));
}

function hashPoseSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function choosePoseLine(items: GlowItem[], layer: LayerMode, bank: string[]): string {
  const seed = [
    layer,
    ...items.map(item => `${item.slot}:${item.id}:${item.name}`),
  ].join('|');
  return bank[hashPoseSeed(seed) % bank.length];
}

const CATALOG_POSE_VOCAB =
  'premium catalog pose vocabulary: S-curve, three-quarter turn, over-shoulder glance, hand near hair or waist, seated edge pose, reclined chaise/beach-chair diagonal, original fashion catalog composition';

const OUTERWEAR_ART_POSES = [
  'street-style walk-in pose with one hand adjusting hair, relaxed smile, clothes moving naturally',
  'seated on the edge of a lounge chair with legs angled, torso tall, outfit shape easy to inspect',
  'leaning against a wall or railing with one knee bent, confident fashion-blog energy',
  'reclined slightly on a chaise or sofa while still fully clothed, face visible, outfit lines readable',
  'beach-chair or pool-lounger diagonal, one arm resting back, sunny fashion-campaign ease',
  'over-the-shoulder back-glance that shows the outfit back detail while keeping her face visible',
  'hands at waist or lightly holding a jacket hem, polished editorial stance with subtle movement',
];

const UNDERWEAR_ART_POSES = [
  'reclined on a chaise lounge or soft bed at a tasteful diagonal, one knee bent, face visible, fit details readable',
  'seated at the edge of a lounge chair with legs angled together, shoulders relaxed, playful eye contact',
  'over-the-shoulder back-glance with a gentle S-curve, rear fit visible, face and hair still visible',
  'poolside or beach-chair lounge pose, one arm resting on the chair, sunlit catalog confidence',
  'side-sitting on a silk sofa or rug, torso turned toward camera, waistband and fabric details clear',
  'standing three-quarter rear fit check, one hand near hair, relaxed confident expression, no explicit gesture',
  'mirror-assisted dressing-room fit pose only when a mirror scene is selected, front view plus rear reflection',
];

function artfulPoseLine(items: GlowItem[], layer: LayerMode): string {
  const poseBank = layer === 'underwear' ? UNDERWEAR_ART_POSES : OUTERWEAR_ART_POSES;
  return `${CATALOG_POSE_VOCAB}; selected pose idea: ${choosePoseLine(items, layer, poseBank)}`;
}

function sellOutfitPoseClause(items: GlowItem[], layer: LayerMode): string {
  const text = outfitPoseHaystack(items);
  const artfulPose = artfulPoseLine(items, layer);

  if (layer === 'underwear') {
    if (hasThongCut(items)) {
      return `pose direction: tasteful adult lingerie/swimwear try-on pose, provocative only through posture, eye contact, and styling; three-quarter rear, reclined lounge, or over-the-shoulder angle so the narrow-back coverage and rear fit are clearly visible while the face remains visible; relaxed shoulders, no nudity, no spread-leg pose, no sexual act, full-body visible. ${artfulPose}`;
    }
    return `pose direction: tasteful adult lingerie/swimwear try-on pose, warm inviting expression, playful teasing confidence, slight hip shift, seated lounge, or over-the-shoulder moment; sells the fit, fabric, waistband, lace, and coverage while staying non-explicit, no nudity, no spread-leg pose, full-body visible. ${artfulPose}`;
  }

  if (/\b(business|office|blazer|loafers|chinos|midi dress|pencil|tailored|button-up|button up)\b/.test(text)) {
    return `pose direction: polished business-fashion stance, tall posture, composed serious expression, one hand lightly at blazer lapel or hip, selling the tailored shape and confidence of the outfit. ${artfulPose}`;
  }

  if (/\b(goofy|holiday|crocs|clog|rain boot|bucket hat|graphic|band tee|cartoon|playful)\b/.test(text)) {
    return `pose direction: playful goofy fashion pose, bright grin, casual hand gesture, knees relaxed, selling the fun personality and comfortable weirdness of the outfit. ${artfulPose}`;
  }

  if (/\b(athletic|running|sneaker|leggings|bike shorts|track|tennis|yoga|sport|zip top)\b/.test(text)) {
    return `pose direction: energetic athletic try-on pose, confident relaxed smile, slight movement in the stance, showing stretch, comfort, and sporty fit. ${artfulPose}`;
  }

  if (/\b(hoodie|sweater|cardigan|beanie|sweatpants|pajama|thermal|waffle|fleece|cozy|cable knit)\b/.test(text)) {
    return `pose direction: cozy relaxed lounge pose, soft expression, shoulders loose, one sleeve or cuff casually held, selling warmth, softness, and everyday comfort. ${artfulPose}`;
  }

  if (/\b(cowboy|cowgirl|western|flannel|barn|country)\b/.test(text)) {
    return `pose direction: confident country-casual fashion pose, relaxed hip shift, playful steady eye contact, selling boots, denim, and western attitude. ${artfulPose}`;
  }

  if (/\b(leather|moto|club|nightlife|platform heel|knee boot|satin|black bodysuit|latex)\b/.test(text)) {
    return `pose direction: confident nightlife fashion pose, sleek posture, smoldering but tasteful expression, one leg angled to show shoes and silhouette, selling the dramatic outfit. ${artfulPose}`;
  }

  if (/\b(summer|beach|sundress|sunhat|flip flop|sandals|linen|tropical|yacht|pool)\b/.test(text)) {
    return `pose direction: sunny relaxed vacation pose, easy smile, light breezy posture, one hand near hat or hair, selling movement, comfort, and warm-weather style. ${artfulPose}`;
  }

  if (/\b(dress|skirt|heels|jewelry|earring|necklace|bracelet)\b/.test(text)) {
    return `pose direction: feminine fashion try-on pose, graceful posture, subtle smile, one hand at waist or hair, selling the outfit lines and accessories. ${artfulPose}`;
  }

  return `pose direction: confident fashion try-on pose, natural expression, subtle movement, sells what she is wearing while keeping every equipped item visible and correctly placed. ${artfulPose}`;
}

// Items the model loves to hallucinate when given a lingerie/fashion prompt.
// Maps a slot to the set of items typically associated with that slot —
// when the slot is NOT equipped, we negative-prompt those items so the model
// doesn't auto-add a garter belt or collar that the player didn't pick.
const SLOT_HALLUCINATION_RISKS: Partial<Record<EquipSlot, string[]>> = {
  hosiery: [
    'stockings', 'thigh highs', 'fishnets', 'tights',
    'garter belt', 'suspenders', 'garter straps', 'garter clips',
  ],
  accessory: [
    'necklace', 'collar', 'choker', 'body chain', 'lariat',
    'arm cuff', 'wrist cuff', 'belly chain',
  ],
  outfit: [
    'robe', 'kimono', 'shirt', 'blouse',
    'open shirt', 'unbuttoned top', 'sheer overlay', 'cape',
  ],
  layer: [
    'jacket', 'coat', 'cardigan', 'hoodie', 'flannel', 'blazer',
  ],
  pants: [
    'skirt', 'shorts', 'jeans', 'leggings', 'mini skirt',
  ],
  shoes: [
    'high heels', 'pumps', 'boots', 'thigh-high boots', 'platform shoes',
  ],
  hair: [
    'crown', 'tiara', 'headband', 'hair clip', 'hair accessory',
  ],
};

function dynamicSlotNegatives(equipped: Equipped): string[] {
  const out: string[] = [];
  for (const [slot, hallucinations] of Object.entries(SLOT_HALLUCINATION_RISKS) as [EquipSlot, string[]][]) {
    if (!equipped[slot]) out.push(...hallucinations);
  }
  return out;
}

const ANTI_PRODUCT_NEGATIVES = [
  'product photo',
  'flat lay',
  'flatlay',
  'mannequin',
  'dress form',
  'clothing without a person',
  'garment alone',
  'empty clothing',
  'catalog page',
  'unlock card',
  'card design',
  'isometric icon',
  'sticker',
];

// Stable key from the equipped item ids. Defensive against non-string callers
// (e.g. a Pressable forwarding its synthetic event into regenerate).
function promptPatchKey(promptPatch?: unknown): string {
  const clean = (typeof promptPatch === 'string' ? promptPatch : '').trim().toLowerCase();
  if (!clean) return '';
  return ':patch:' + clean.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

function dollFingerprint(doll?: DollDescriptor): string {
  if (!doll) return '';
  // Stable fingerprint of the identity-affecting fields. Two dolls with the
  // same shape but different names share a cache entry — that's intentional;
  // names don't change the gen output.
  const parts = [
    doll.age, doll.ethnicity, doll.skinTone, doll.hairStyle, doll.hairColor,
    doll.height, doll.weight, doll.bodyShape, doll.bust, doll.hips,
    doll.face, doll.vibe,
    doll.inspirationUri ? `${doll.inspirationUri.length}:${doll.inspirationUri.slice(0, 32)}:${doll.inspirationUri.slice(-32)}` : '',
  ].map(v => (typeof v === 'string' ? v.toLowerCase() : String(v ?? '')).trim());
  const blob = parts.join('|');
  if (!blob.replace(/\|/g, '').length) return '';
  // Cheap hash so we don't blow up the key length with face/vibe sentences.
  let h = 0;
  for (let i = 0; i < blob.length; i++) h = ((h << 5) - h + blob.charCodeAt(i)) | 0;
  return ':doll:' + (h >>> 0).toString(36);
}

export function genCacheKey(equipped: Equipped, promptPatch?: string, layer: LayerMode = 'full', doll?: DollDescriptor, companion?: DollDescriptor, qualityMode: 'cheap' | 'quality' = 'cheap'): string {
  const ids = Object.values(equipped)
    .filter((i): i is GlowItem => !!i)
    .map(i => i.id)
    .sort()
    .join('|');
  const layerSuffix = layer === 'full' ? '' : ':' + layer;
  const qualitySuffix = qualityMode === 'quality' ? ':quality' : ':cheap';
  const companionSuffix = companion ? ':with' + dollFingerprint(companion).replace(':doll:', '') : '';
  return CACHE_PREFIX + (ids || 'starter') + promptPatchKey(promptPatch) + layerSuffix + qualitySuffix + dollFingerprint(doll) + companionSuffix;
}

// Build positive + negative prompts by stacking item prompts on the base profile.
// Pose: the highest-weighted equipped item's poseHint wins (e.g. thong > bra > heels > sweater).
export function buildPrompts(equipped: Equipped, promptPatch?: string, layer: LayerMode = 'full', doll?: DollDescriptor, companion?: DollDescriptor) {
  const dollClause = dollIdentityClause(doll);
  const companionClause = dollIdentityClause(companion);

  // ── COMBO / TWO-PANEL DIPTYCH branch ────────────────────────────────────
  // Keep this deliberately simple: left panel = clothes, right panel =
  // no outerwear/base layers. If a companion is explicitly selected, both
  // panels include both muses being playful together.
  if (layer === 'combo') {
    const isDressingRoomShoot = isDressingRoomPrompt(promptPatch);
    const { inner, outer, neutral } = partitionEquipped(equipped);
    const allPromptItems = orderedPromptItems(Object.values(equipped).filter((i): i is GlowItem => !!i));
    const fullAttireItems = visiblePromptItems(allPromptItems);
    const hasFullAttire = fullAttireItems.some(isFullAttireItem);
    const innerItems = hasFullAttire
      ? fullAttireItems
      : orderedPromptItems(Object.values({ ...inner, ...neutral }).filter((i): i is GlowItem => !!i));
    const outerItems = hasFullAttire
      ? fullAttireItems
      : visiblePromptItems(orderedPromptItems(Object.values({ ...outer, ...neutral }).filter((i): i is GlowItem => !!i)));
    const innerWearing = builtWearingClause(innerItems);
    const outerWearing = builtWearingClause(outerItems);
    const outerWardrobeLock = selectedWardrobeLock(
      outerItems,
      hasFullAttire ? 'BOTH PANELS SELECTED FULL-ATTIRE LOOK' : 'LEFT DRESSED PANEL SELECTED LOOK',
    );
    const innerWardrobeLock = hasFullAttire
      ? null
      : selectedWardrobeLock(innerItems, 'RIGHT UNDRESSED PANEL SELECTED BASE-LAYER LOOK');
    const comboWardrobeReminder = [
      selectedWardrobeReminder(outerItems, hasFullAttire ? 'both panels' : 'left panel'),
      hasFullAttire ? null : selectedWardrobeReminder(innerItems, 'right panel'),
    ].filter(Boolean).join(' ');
    const mirrorCoverage = !hasFullAttire && isDressingRoomShoot ? pantyBackCoverageClause(inner.panty) : null;
    const outerMirrorRequirement = hasFullAttire
      ? isDressingRoomShoot
        ? 'DRESSED quadrant mirror requirement: the mirror reflection shows the same selected full costume from behind or side; the reflection must match the outfit being worn and never reveal hidden underwear'
        : 'DRESSED quadrant location rule: no mirror in this non-dressing-room scene; show the selected full costume directly in the location'
      : isDressingRoomShoot
        ? 'DRESSED quadrant mirror requirement: the full-length mirror behind her shows the same fully dressed outfit from behind or side; the reflection must show the top, pants/skirt/dress, shoes, jacket, and visible universal jewelry exactly as worn, while bra, panties, hosiery under clothing, body chains, belly rings, and intimate layers stay hidden'
        : 'DRESSED quadrant location rule: no mirror in this non-dressing-room scene; show the fully dressed outfit directly in the selected location and keep hidden underwear hidden';
    const innerPoseDirection = sellOutfitPoseClause(innerItems, 'underwear');
    const outerPoseDirection = sellOutfitPoseClause(outerItems, 'outerwear');
    const baseLayerLock = exactBaseLayerLock({ ...inner, ...neutral });
    const baseLayerOverride = baseLayerOverrideClause(promptPatch);
    const outerTopLayerRule = outerItems.some(isTopLayerDressItem)
      ? 'DRESSED quadrant top-layer dress rule: the selected sundress or dress is the final visible outer layer and covers bra, panties, hosiery, garters, body chains, belly chains, and other body accessories unless the dress prompt explicitly says peek'
      : null;
    const baseLines = STARTER_PROFILE.basePrompt.join(', ');
    const hasCompanion = !!companionClause && !hasFullAttire;
    const primaryIdentityLock = selectedMuseIdentityLock(doll, 'PRIMARY MUSE');
    const companionIdentityLock = hasCompanion ? selectedMuseIdentityLock(companion, 'COMPANION MUSE') : null;
    const identityReminder = [
      selectedMuseIdentityReminder(doll, 'primary muse'),
      hasCompanion ? selectedMuseIdentityReminder(companion, 'companion muse') : null,
    ].filter(Boolean).join(' ');
    const primaryIdentity = dollClause || 'the selected primary adult muse, age 24 or older';
    const friendIdentity = `the selected companion muse ${companion?.name ? companion.name + ', ' : ''}${companionClause}`;
    const friendStyling = `Companion muse ${companion?.name ? companion.name : ''} wears coordinated clothing inspired by ${outerWearing}: related mood, palette, and material, but NOT the same outfit, NOT the same bra, NOT the same panty, different cut, different silhouette, different pattern`;
    const subjectLine = hasFullAttire
      ? dollClause
        ? `both panels show the SAME adult muse: ${dollClause}. Same face, same hair, same body, same lighting, same selected location, same camera distance, same height and proportions`
        : 'both panels show the SAME 24-year-old adult muse with the same face, same hair, same body, same lighting, same selected location, same camera distance, same height and proportions'
      : hasCompanion
        ? `both panels show TWO DISTINCT adult muses: the primary muse ${primaryIdentity} plus ${friendIdentity}. Keep their faces, hair, body shape, and styling distinct; do not turn them into twins; no extra people`
        : `both panels show the SAME primary adult muse only: ${primaryIdentity}. Same face, same hair, same body, same lighting, same selected location, same camera distance, same height and proportions in both panels. No friend, no second person, no extra people`;

    const positive = [
      hasFullAttire
        ? 'single landscape image arranged as a clean two-panel side-by-side fashion diptych, two equal vertical portrait panels, subtle thin divider only, no thick collage border. STRICT PANEL ORDER: LEFT PANEL clothes, RIGHT PANEL second outfit pose'
        : hasCompanion
          ? 'single landscape image arranged as a clean two-panel side-by-side fashion diptych, two equal vertical portrait panels, subtle thin divider only, no thick collage border. STRICT PANEL ORDER: LEFT PANEL both muses fully clothed, RIGHT PANEL both muses in tasteful selected/coordinated base layers with no outerwear'
          : 'single landscape image arranged as a clean two-panel side-by-side fashion diptych, two equal vertical portrait panels, subtle thin divider only, no thick collage border. STRICT PANEL ORDER: LEFT PANEL fully clothed, RIGHT PANEL selected bra/panty/base layers with no outerwear',
      primaryIdentityLock,
      companionIdentityLock,
      outerWardrobeLock,
      innerWardrobeLock,
      subjectLine,
      baseLayerLock,
      baseLayerOverride,
      isDressingRoomShoot
        ? 'scene policy: this is a dressing-room mirror shoot; mirrors are allowed and important, with the front-facing muse visible in the room and her back view visible in the mirror'
        : 'scene policy: this is not a dressing-room shoot; do not include any mirror, vanity mirror, reflection wall, or mirror selfie setup',
      hasFullAttire
        ? 'full-attire exception: the selected full costume appears in both panels and is the only visible wardrobe; do not create an underwear reveal for this outfit'
        : hasCompanion
          ? 'the diptych MUST follow the story exactly: left panel both muses are fully clothed; right panel both muses are in tasteful base layers/no outerwear. They are playing around and joking together like friends behind the scenes, smiling, laughing, and teasing the camera. No kiss required, no explicit pose. Preserve exact selected clothing details on the primary muse in both panels'
          : 'the diptych MUST follow the story exactly: left panel fully clothed; right panel undressed down to the selected bra/panty/base layers with no outerwear. Preserve exact selected clothing details in both panels and do not add any other person',
      hasFullAttire
        ? `LEFT PANEL CLOTHES: the primary muse is wearing the selected full costume — ${outerWearing}. The costume visually replaces every other wardrobe layer`
        : hasCompanion
          ? `LEFT PANEL CLOTHES: primary muse wears the complete outer outfit — ${outerWearing}. ${friendStyling}. Both adult muses are fully clothed, playful, joking around together, Instagram behind-the-scenes energy. Primary muse's base layers are hidden underneath the outer clothing. No underwear over clothing`
          : `LEFT PANEL CLOTHES: the primary muse wears the complete outer outfit — ${outerWearing}. Instagram model pose, relaxed fashion confidence, full head and face visible with clean headroom. CRITICAL: base layers are hidden underneath the outer clothing. The dress/top/outfit fully covers chest, ribs, and torso — no visible bra/base top unless it is intentionally selected as the outer top, no underwire showing, no bra-shaped cleavage. Pants/skirt/dress fully covers hips — no panty or brief waistband visible. Intimate body jewelry (body chains, belly rings) is NOT visible here. Only universal jewelry (earrings, necklace, watch, ring, bracelet) may show`,
      `LEFT PANEL ${outerPoseDirection}`,
      outerMirrorRequirement,
      hasFullAttire
        ? `RIGHT PANEL SECOND COSTUME POSE: the primary muse is still wearing the selected full costume — ${outerWearing}; show a playful second pose with the same costume from a slightly different angle`
        : hasCompanion
          ? `RIGHT PANEL NO CLOTHES / BASE LAYERS: primary muse is in the exact selected bra/panty/base layers — ${innerWearing}. Companion muse is in tasteful coordinated base layers, related mood and palette but not identical clothing. Both muses are playing around and joking together like friends in a fun behind-the-scenes Instagram shoot, smiling, laughing, leaning on each other, teasing the camera. No outerwear on either muse, no shirt, no dress, no pants, no jacket unless universal shoes/jewelry are selected. Non-explicit, no nudity, no kiss required`
          : `RIGHT PANEL NO CLOTHES / BASE LAYERS: same primary muse only, undressed down to the exact selected bra/panty/base layers — ${innerWearing}. No outerwear in this panel: no shirt, no dress, no pants, no jacket unless shoes or universal jewelry are selected as styling. If the base bottom is thong or narrow-back, use a tasteful three-quarter rear or mirror angle so the backside fit can be judged while the face remains visible. Fashion-editorial, non-explicit, no nudity`,
      hasFullAttire ? null : `RIGHT PANEL ${innerPoseDirection}`,
      !hasFullAttire && mirrorCoverage ? `RIGHT PANEL mirror requirement: ${mirrorCoverage}. The mirror reflection is important because it confirms whether the panty is full-back, cheeky, tanga, thong, or string cut` : null,
      outerTopLayerRule,
      baseLines,
      comboWardrobeReminder || null,
      identityReminder || null,
      'photorealistic Instagram fashion modeling, each panel is portrait-safe with full head and hair visible, clean headroom, face centered, body visible enough to judge outfit details, consistent lighting and background across both panels',
      AVATAR_CROP_LOCK,
      'NOT product photos, NOT a flat lay, NOT a messy collage, NOT headless, NOT cropped at the forehead — both panels show the real adult subject clearly',
      promptPatch?.trim() ? `adjust: ${promptPatch.trim()}` : null,
    ].filter(Boolean);

    const negative = [
      ...ANTI_PRODUCT_NEGATIVES,
      ...(hasFullAttire
        ? ['extra people', 'random second person']
        : hasCompanion
          ? ['random third person', 'extra people beyond two muses', 'identical twins', 'same face copied onto friend', 'same outfit copied onto friend', 'friend wearing the exact same bra', 'friend wearing the exact same panty', 'kissing', 'making out']
          : ['second person', 'friend', 'companion', 'two muses', 'duo', 'kiss', 'making out', 'identical twins', 'different faces', 'different hair', 'different body type']),
      'thick frame',
      'magazine spread',
      'forced kiss',
      'non-consensual',
      'aggressive grabbing',
      // Layering hallucination guards
      'bra worn over shirt',
      'bra over dress',
      'bra over top',
      'bra outside clothing',
      'lingerie worn outside outerwear',
      'visible bra strap in dressed quadrant',
      'panties visible over pants',
      'panties visible over skirt',
      'underwear on top of clothing',
      'belly chain visible in dressed quadrant',
      'body chain visible over dress',
      ...STARTER_PROFILE.negativePrompt,
    ];

    return { positive: positive.join(', '), negative: negative.join(', ') };
  }

  const layerEquipped = filterEquippedForLayer(equipped, layer);
  const equippedItems = visiblePromptItems(orderedPromptItems(Object.values(layerEquipped).filter((i): i is GlowItem => !!i)));

  // adds (raw item.addPrompt) is no longer poured into the prompt directly —
  // those lines often contained meta-instruction noise. We now only use the
  // visual subset via conciseItemPrompt → builtWearingClause.
  const removals = new Set(equippedItems.flatMap(i => i.removePrompt));
  const negs = equippedItems.flatMap(i => i.negativePrompt);
  const hasBaseLayer = equippedItems.some(i => ['bra', 'panty', 'hosiery'].includes(i.slot));
  const hasOuterLayer = equippedItems.some(i => ['pants', 'outfit', 'swim'].includes(i.slot) || hasAnyToken(i, OUTER_LAYER_TOKENS));
  const hasJacketLayer = equippedItems.some(i => hasAnyToken(i, JACKET_TOKENS));
  const hasTopLayerDress = equippedItems.some(isTopLayerDressItem);
  const isDressingRoomShoot = isDressingRoomPrompt(promptPatch);
  const mirrorCoverage = isDressingRoomShoot && (!hasOuterLayer || layer === 'underwear')
    ? pantyBackCoverageClause(layerEquipped.panty)
    : null;
  const mirrorPolicy = isDressingRoomShoot
    ? 'dressing-room mirror policy: mirrors are allowed only because this is a dressing-room/fitting-room scene; she faces the camera/front while the mirror behind her shows the rear fit and coverage'
    : 'non-dressing-room location policy: do not include mirrors, vanity mirrors, reflection walls, or mirror selfie setups; show the pose directly in the selected location';
  const layeringRules = [
    equippedItems.some(isFullAttireItem)
      ? 'full-attire rule: the selected full costume is the only visible wardrobe; it visually replaces and hides separate underwear, hosiery, pants, shoes, and accessories'
      : null,
    hasBaseLayer && hasOuterLayer
      ? 'wardrobe layering order is strict: hosiery, bra, and panties are base layers; pants, skirts, shorts, shirts, tops, dresses, jackets, costumes, and swim layers are worn over those base layers'
      : null,
    hasOuterLayer
      ? 'outer clothing sits on top of underwear and hosiery; underwear only peeks out when the equipped item explicitly says visible or peek, otherwise keep it covered by the outer layer'
      : null,
    hasTopLayerDress
      ? 'top-layer dress rule: the selected sundress or dress is the final visible outer layer over bra, panties, hosiery, and body accessories; body chains, belly chains, garters, and underwear stay hidden under the dress unless the dress prompt explicitly says peek'
      : null,
    hasJacketLayer
      ? 'jacket, cardigan, hoodie, coat, or blazer layers must be buttoned, zipped, closed enough, or worn over a visible shirt or top; no bare open jacket over lingerie'
      : null,
  ].filter(Boolean);

  // Catalog poseHints often contain product-shot phrasing
  // ("garment clearly visible", "boutique lighting") that pulls the gen toward
  // flat-lay style. Strip those phrases before using the highest-weighted hint.
  const POSE_HINT_NOISE = [
    /garment clearly visible/gi,
    /\bclearly visible\b/gi,
    /boutique lighting/gi,
    /editorial styling/gi,
    /unlock[- ]card/gi,
    /\bcard\b/gi,
    /\bicon\b/gi,
  ];
  function sanitizePoseHint(hint: string): string {
    let cleaned = hint;
    for (const re of POSE_HINT_NOISE) cleaned = cleaned.replace(re, '');
    return cleaned.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim();
  }
  const posed = equippedItems
    .filter(i => i.poseHint)
    .sort((a, b) => (b.poseWeight ?? 0) - (a.poseWeight ?? 0));
  const rawPose = posed[0]?.poseHint;
  const pose = (rawPose ? sanitizePoseHint(rawPose) : '') ||
    'standing, full body, head to toe, natural pose, photorealistic';
  const outfitPoseDirection = sellOutfitPoseClause(equippedItems, layer);

  // Drop base lines that an equipped item explicitly removed
  const baseLines = STARTER_PROFILE.basePrompt.filter(line => !removals.has(line));
  const wearingClause = builtWearingClause(equippedItems);
  const identityLock = selectedMuseIdentityLock(doll, 'PRIMARY MUSE');
  const identityReminder = selectedMuseIdentityReminder(doll, 'primary muse');
  const wardrobeLock = selectedWardrobeLock(
    equippedItems,
    layer === 'underwear'
      ? 'SELECTED UNDERWEAR / BASE-LAYER LOOK'
      : layer === 'outerwear'
        ? 'SELECTED FULLY DRESSED LOOK'
        : 'SELECTED LOOK',
  );
  const wardrobeReminder = selectedWardrobeReminder(equippedItems, 'final selected look');
  const baseLayerLock = exactBaseLayerLock(layerEquipped);
  const baseLayerOverride = baseLayerOverrideClause(promptPatch);

  // xAI's Grok Imagine (and most consumer image APIs) don't honor a separate
  // negative_prompt field — only the positive prompt has weight. So we inline
  // the "do not include" list as a sentence the model will actually read.
  // Use the LAYER-FILTERED equipped state so we forbid items that are absent
  // from the layer being rendered, not the underlying full outfit.
  const slotNegs = dynamicSlotNegatives(layerEquipped);
  const exhaustiveLock = slotNegs.length
    ? `she wears EXACTLY the items listed above and nothing else. Do NOT include: ${slotNegs.slice(0, 18).join(', ')}.`
    : `she wears EXACTLY the items listed above and nothing else — no extra layers, no extra accessories.`;

  // Layer-specific scene framing. The model needs to know whether this is
  // an undergarments-only intimate scene or a fully-dressed going-out look.
  const layerScene =
    layer === 'underwear'
      ? 'this is an intimate fitting-room scene — she is in her underwear only, no outerwear, no top, no pants, no skirt, no dress, no jacket, no robe, no shirt'
      : layer === 'outerwear'
      ? 'this is a fully-dressed going-out look — outerwear COMPLETELY covers her torso and hips, the bra and panties are 100% hidden underneath, no bra visible, no bra strap visible, no underwire showing, no panty waistband visible, no underwear peeking through, no lingerie worn outside the clothing'
      : null;

  // Order matters: the FIRST tokens anchor the scene. Subject + composition
  // first so the model commits to "person standing, full body, items on correct
  // body parts". Then per-item placement clauses, then identity, then pose.
  const positive = [
    ...SUBJECT_LEAD,
    identityLock,
    wardrobeLock,
    dollClause ? `she is ${dollClause}` : null,
    layerScene,
    COMPOSITION_LOCK,
    AVATAR_CROP_LOCK,
    wearingClause,
    baseLayerLock,
    baseLayerOverride,
    exhaustiveLock,
    mirrorPolicy,
    mirrorCoverage,
    ...baseLines,
    ...layeringRules,
    identityReminder,
    wardrobeReminder,
    promptPatch?.trim() ? `adjust: ${promptPatch.trim()}` : null,
    pose,
    outfitPoseDirection,
  ].filter(Boolean);

  const negative = [
    ...ANTI_PRODUCT_NEGATIVES,
    'floating clothing',
    'displaced garment',
    'clothing not on body',
    'partial garment',
    'half a garment',
    'fragmented clothing',
    'clothing fragments',
    'cropped garment',
    'duplicate clothing',
    'extra garments not equipped',
    'unrequested clothing',
    'additional clothing',
    'item collage',
    'clothing montage',
    'multiple outfits',
    // Per-slot hallucination guards — items typical for empty slots
    // get explicitly forbidden so the model doesn't auto-add them.
    ...dynamicSlotNegatives(equipped),
    ...STARTER_PROFILE.negativePrompt,
    ...negs,
  ];

  return {
    positive: positive.join(', '),
    negative: negative.join(', '),
  };
}

type GenResult =
  | { status: 'cached' | 'generated'; uri: string }
  | { status: 'error'; reason: string };

type ProviderResult =
  | { ok: true; uri: string }
  | { ok: false; reason: string; recoverable?: boolean };

async function readCache(key: string): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v;
  } catch {
    return null;
  }
}

async function writeCache(key: string, uri: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, uri);
  } catch {/* ignore */}
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function resultImageUrl(output: unknown): string | null {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) {
    const first = output.find(item => typeof item === 'string');
    return typeof first === 'string' ? first : null;
  }
  if (output && typeof output === 'object') {
    const maybe = output as Record<string, unknown>;
    for (const key of ['url', 'image', 'image_url', 'output']) {
      const found = resultImageUrl(maybe[key]);
      if (found) return found;
    }
  }
  return null;
}

function providerSafeFashionPrompt(prompt: string): string {
  return [
    prompt
      .replace(/\bpanties\b/gi, 'bikini bottoms')
      .replace(/\bpanty\b/gi, 'bikini bottom')
      .replace(/\bthongs\b/gi, 'narrow-back bikini bottoms')
      .replace(/\bthong\b/gi, 'narrow-back bikini bottom')
      .replace(/\bbra\b/gi, 'bikini top')
      .replace(/\blingerie\b/gi, 'swimwear')
      .replace(/\bunderwear\b/gi, 'swimwear')
      .replace(/\bbooty\b/gi, 'rear fit')
      .replace(/\bsexy\b/gi, 'glamorous')
      .replace(/\bsexier\b/gi, 'more glamorous')
      .replace(/\bgarter\b/gi, 'decorative strap')
      .replace(/\bgarters\b/gi, 'decorative straps'),
    'non-explicit adult swimwear fashion catalog photo, fully clothed, no nudity, no see-through nudity, no explicit pose',
  ].join(' ');
}

function compactProviderPrompt(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').replace(/,\s*,/g, ',').trim();
  if (clean.length <= PROVIDER_PROMPT_CHAR_LIMIT) return clean;

  const locks = Array.from(new Set(clean.match(PRESERVED_PROMPT_LOCK_RE) || []))
    .join(' ')
    .slice(0, 2400)
    .replace(/[,;\s]+$/, '');
  const body = locks
    ? clean.replace(PRESERVED_PROMPT_LOCK_RE, ' ').replace(/\s+/g, ' ').trim()
    : clean;
  const lockBudget = locks ? locks.length + 80 : 0;
  const available = Math.max(1400, PROVIDER_PROMPT_CHAR_LIMIT - lockBudget);
  const headBudget = Math.min(3600, Math.floor(available * 0.72));
  const tailBudget = Math.max(500, available - headBudget - 120);
  const head = body.slice(0, headBudget).replace(/[,;\s]+$/, '');
  const tail = body.slice(-tailBudget).replace(/^[,;\s]+/, '');
  return [
    locks || null,
    head,
    'Compacted: keep exact wardrobe, scene, same adult muse, portrait crop, no extra clothing.',
    tail,
  ].filter(Boolean).join(', ');
}

function referenceItemIds(equipped: Equipped): string[] {
  const priority: EquipSlot[] = [
    'panty',
    'bra',
    'swim',
    'outfit',
    'layer',
    'pants',
    'hosiery',
    'hair',
    'hairColor',
    'makeup',
    'nails',
    'shoes',
    'accessory',
  ];
  return priority
    .map(slot => equipped[slot]?.id)
    .filter((id): id is string => !!id);
}

function xaiResult(json: any, log: (...a: unknown[]) => void): ProviderResult {
  log('xai json parsed', 'has data?', Array.isArray(json?.data), 'count', json?.data?.length);
  const item = Array.isArray(json?.data) ? json.data[0] : null;
  const b64 = item?.b64_json as string | undefined;
  const url = item?.url as string | undefined;
  log('xai item keys', item ? Object.keys(item) : 'null', 'b64?', !!b64, 'url?', !!url);

  if (b64) return { ok: true, uri: `data:image/png;base64,${b64}` };
  if (url) return { ok: true, uri: url };

  log('xai no image data in response');
  return { ok: false, reason: 'xAI returned no image data. Try again.', recoverable: true };
}

async function generateWithXai(prompt: string, log: (...a: unknown[]) => void, referenceImageUri?: string, aspectRatio = '3:4', resolution = '1k', qualityMode: 'cheap' | 'quality' = 'cheap'): Promise<ProviderResult> {
  if (!TOKEN) {
    log('xai no token');
    return { ok: false, reason: 'No EXPO_PUBLIC_XAI_API_KEY set in .env.local', recoverable: true };
  }

  const useReference = typeof referenceImageUri === 'string' && referenceImageUri.startsWith('data:image/');
  const compactPrompt = compactProviderPrompt(prompt);
  const xaiModel = xaiModelForQuality(qualityMode);
  if (compactPrompt.length !== prompt.length) {
    log('xai prompt compacted', prompt.length, '->', compactPrompt.length);
  }
  const requestBody = (includeResolution: boolean) => JSON.stringify(useReference
      ? {
        model: xaiModel,
        prompt: [
          'Use the provided image ONLY as the identity reference for the same adult woman.',
          'Preserve face, skin tone, eye spacing, facial proportions, and adult identity only; the IDENTITY_LOCK controls exact hair, age, height, weight/build, bust, and hips.',
          'Ignore and replace every garment, accessory, old hair styling that conflicts with IDENTITY_LOCK, pose, camera angle, and background from the reference image.',
          'The IDENTITY_LOCK and WARDROBE_LOCK text below are mandatory and override the reference photo.',
          'Selected clothing details must be worn exactly; no random outfit substitutions.',
          compactPrompt,
        ].join(' '),
        image: { type: 'image_url', url: referenceImageUri },
        ...(includeResolution ? { resolution } : {}),
        n: 1,
        response_format: 'b64_json',
      }
    : {
        model: xaiModel,
        prompt: compactPrompt,
        aspect_ratio: aspectRatio,
        resolution,
        n: 1,
        response_format: 'b64_json',
      });

  log(useReference ? 'xai edit fetch start' : 'xai fetch start');
  let res = await fetchWithTimeout(useReference ? XAI_IMAGE_EDIT_URL : XAI_IMAGE_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: requestBody(true),
  }, 60000);
  log(useReference ? 'xai edit fetch done' : 'xai fetch done', 'status=' + res.status);

  if (!res.ok) {
    let body = await res.text();
    if (useReference && resolution !== '1k' && /resolution|unsupported|unknown|unrecognized|extra/i.test(body)) {
      log('xai edit rejected resolution; retrying reference edit without resolution');
      res = await fetchWithTimeout(XAI_IMAGE_EDIT_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: requestBody(false),
      }, 60000);
      log('xai edit retry done', 'status=' + res.status);
      if (res.ok) return xaiResult(await res.json(), log);
      body = await res.text();
    }
    log('xai error body', body.slice(0, 300));
    const quotaBlocked = res.status === 429 && /credits|spending limit|resource has been exhausted/i.test(body);
    return {
      ok: false,
      recoverable: quotaBlocked,
      reason: quotaBlocked
        ? 'xAI is rejecting requests because the account has exhausted credits or hit the monthly spend limit.'
        : `xAI API ${res.status}: ${body.slice(0, 300)}`,
    };
  }

  return xaiResult(await res.json(), log);
}

async function generateWithReplicate(prompt: string, log: (...a: unknown[]) => void, aspectRatio = '3:4'): Promise<ProviderResult> {
  if (!REPLICATE_TOKEN) {
    log('replicate no token');
    return { ok: false, reason: 'No EXPO_PUBLIC_REPLICATE_TOKEN set in .env.local' };
  }

  const requestBody = JSON.stringify({
    input: {
      prompt: providerSafeFashionPrompt(compactProviderPrompt(prompt)),
      go_fast: false,
      num_outputs: 1,
      aspect_ratio: aspectRatio,
      output_format: 'webp',
      output_quality: 90,
      num_inference_steps: 4,
    },
  });

  log('replicate fetch start');
  const createRes = await fetchWithTimeout(REPLICATE_IMAGE_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
      'Prefer': 'wait=5',
    },
    body: requestBody,
  }, 20000);
  log('replicate create done', 'status=' + createRes.status);

  const createText = await createRes.text();
  let prediction: any;
  try {
    prediction = JSON.parse(createText);
  } catch {
    prediction = null;
  }

  if (!createRes.ok) {
    log('replicate error body', createText.slice(0, 300));
    return { ok: false, reason: `Replicate API ${createRes.status}: ${createText.slice(0, 300)}` };
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const status = prediction?.status;
    log('replicate status', status || 'unknown', 'attempt=' + attempt);

    if (status === 'succeeded') {
      const uri = resultImageUrl(prediction?.output);
      if (uri) return { ok: true, uri };
      return { ok: false, reason: 'Replicate finished but returned no image URL.' };
    }

    if (status === 'failed' || status === 'canceled') {
      const err = typeof prediction?.error === 'string' ? prediction.error : JSON.stringify(prediction?.error ?? {});
      return { ok: false, reason: `Replicate ${status}: ${err}` };
    }

    const getUrl = prediction?.urls?.get;
    if (!getUrl) {
      return { ok: false, reason: 'Replicate did not return a polling URL.' };
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
    const pollRes = await fetchWithTimeout(getUrl, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${REPLICATE_TOKEN}` },
    }, 10000);
    const pollText = await pollRes.text();
    try {
      prediction = JSON.parse(pollText);
    } catch {
      return { ok: false, reason: `Replicate poll returned invalid JSON: ${pollText.slice(0, 120)}` };
    }

    if (!pollRes.ok) {
      return { ok: false, reason: `Replicate poll API ${pollRes.status}: ${pollText.slice(0, 300)}` };
    }
  }

  return { ok: false, reason: 'Replicate generation timed out while polling. Try again.' };
}

async function generateWithLocalProxy(prompt: string, equipped: Equipped, log: (...a: unknown[]) => void, doll?: DollDescriptor, aspectRatio = '3:4', resolution = '1k', qualityMode: 'cheap' | 'quality' = 'cheap'): Promise<ProviderResult> {
  log('local proxy fetch start', LOCAL_IMAGE_PROXY_URL);
  let res: Response;
  try {
    let reference = doll?.inspirationUri;
    if (reference && !reference.startsWith('data:')) {
      const photo = await fetchWithTimeout(reference, {}, 10000);
      if (!photo.ok) throw new Error('Reference photo unavailable');
      const blob = await photo.blob();
      reference = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Reference photo unavailable'));
        reader.readAsDataURL(blob);
      });
    }
    res = await fetchWithTimeout(LOCAL_IMAGE_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        referenceItemIds: referenceItemIds(equipped),
        dollReferenceImageUri: reference,
        aspectRatio,
        resolution,
        qualityMode,
      }),
    }, 90000);
  } catch (error: any) {
    const message = error?.name === 'AbortError'
      ? 'The photo request timed out. Check before trying again.'
      : 'The photo service or reference image could not be reached. Refresh the page and sign in if asked.';
    return { ok: false, reason: message, recoverable: true };
  }
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  log('local proxy fetch done', 'status=' + res.status, 'provider=' + (json?.provider || 'none'));

  if (!res.ok) {
    return { ok: false, reason: json?.error || text.slice(0, 300) || `Local image proxy API ${res.status}` };
  }

  const uri = typeof json?.uri === 'string' ? json.uri : null;
  if (!uri) return { ok: false, reason: 'Local image proxy returned no image URI.' };
  return { ok: true, uri };
}

// Generate an avatar for the current equipped state.
// Try xAI first for Grok Imagine; fall back to Replicate/Flux when xAI is blocked
// by account limits, missing keys, or empty image responses.
// Cached by the equipped combo, so each unique outfit only ever costs one API call.
export async function generateAvatar(equipped: Equipped, options: GenOptions = {}): Promise<GenResult> {
  const t0 = Date.now();
  const layer: LayerMode = options.layer || 'full';
  const qualityMode = options.qualityMode || 'cheap';
  const log = (...a: unknown[]) => console.log('[gen]', `+${Date.now() - t0}ms`, '[' + layer + '/' + qualityMode + ']', ...a);

  const key = genCacheKey(equipped, options.promptPatch, layer, options.doll, options.companion, qualityMode);
  if (!options.force) {
    const cached = await readCache(key);
    if (cached) {
      log('cache hit', key);
      return { status: 'cached', uri: cached };
    }
  }

  const providerAspectRatio = layer === 'combo' ? '4:3' : '3:4';
  const providerResolution = process.env.EXPO_PUBLIC_XAI_IMAGE_RESOLUTION || '1k';
  const { positive } = buildPrompts(equipped, options.promptPatch, layer, options.doll, options.companion);
  log('prompt', positive.slice(0, 120) + (positive.length > 120 ? '…' : ''));

  try {
    if (Platform.OS === 'web') {
      const proxy = await generateWithLocalProxy(positive, equipped, log, options.doll, providerAspectRatio, providerResolution, qualityMode);
      if (proxy.ok) {
        log('writing cache from local proxy', 'uri size', proxy.uri.length);
        writeCache(key, proxy.uri);
        log('done — returning local proxy generated');
        return { status: 'generated', uri: proxy.uri };
      }
      log('local proxy failed on web', proxy.reason);
      return { status: 'error', reason: proxy.reason };
    }

    const xai = await generateWithXai(positive, log, options.doll?.inspirationUri, providerAspectRatio, providerResolution, qualityMode);
    if (xai.ok) {
      log('writing cache from xai', 'uri size', xai.uri.length);
      writeCache(key, xai.uri);
      log('done — returning xai generated');
      return { status: 'generated', uri: xai.uri };
    }

    if (!xai.recoverable) return { status: 'error', reason: xai.reason };

    log('xai recoverable failure; trying replicate fallback', xai.reason);
    const replicate = await generateWithReplicate(positive, log, providerAspectRatio);
    if (replicate.ok) {
      log('writing cache from replicate', 'uri size', replicate.uri.length);
      writeCache(key, replicate.uri);
      log('done — returning replicate generated');
      return { status: 'generated', uri: replicate.uri };
    }

    return { status: 'error', reason: `${xai.reason} Replicate fallback also failed: ${replicate.reason}` };
  } catch (e: any) {
    log('threw', e?.name, e?.message);
    return {
      status: 'error',
      reason: e?.name === 'AbortError'
        ? 'Generation timed out after 60 seconds. The app is responsive; try again.'
        : e?.message || 'Network error',
    };
  }
}

// Clear all cached gens — call from a "regenerate" button if you want fresh art.
export async function clearGenCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter(k => k.startsWith(CACHE_PREFIX));
    await AsyncStorage.multiRemove(ours);
  } catch {/* ignore */}
}

// Force-regenerate this exact equipped combo + layer (delete just its cache entry).
export async function invalidateGen(equipped: Equipped, promptPatch?: string, layer: LayerMode = 'full'): Promise<void> {
  try {
    await AsyncStorage.removeItem(genCacheKey(equipped, promptPatch, layer));
  } catch {/* ignore */}
}

// For listing cached looks elsewhere if needed
export async function listCachedKeys(): Promise<string[]> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    return keys.filter(k => k.startsWith(CACHE_PREFIX));
  } catch {
    return [];
  }
}

// Sanity: make all equipped item refs resolvable from ids when restoring from cache
export function findItemById(id: string): GlowItem | undefined {
  return GLOW_ITEMS.find(i => i.id === id);
}
