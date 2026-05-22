import type { GlowItem, ItemSlot } from './gameContent';

export type MaterialId = 'denim' | 'cotton' | 'thread' | 'rhinestone' | 'flannel' | 'leather';

export type MaterialDef = {
  id: MaterialId;
  name: string;
  short: string;
  color: string;
  description: string;
};

export type MaterialWallet = Partial<Record<MaterialId, number>>;

export type CampaignLog = {
  id: string;
  itemId: string;
  itemName: string;
  likes: number;
  sales: number;
  hype: number;
  note: string;
  createdAt: string;
};

export type EconomyState = {
  coins: number;
  hype: number;
  materials: MaterialWallet;
  craftedItemIds: string[];
  completedMatchLevelIds: number[];
  campaignLog: CampaignLog[];
};

export type EconomyReward = {
  coins: number;
  hype: number;
  materials: MaterialWallet;
};

export type StudioRecipe = {
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: GlowItem['rarity'];
  pullWeight?: number;
  levelUnlock?: number;
  stage: string;
  vibe: string;
  cost: MaterialWallet;
  coinCost: number;
  campaignTier: number;
  tags: string[];
  prompt: string;
  cutId?: string;
  materialId?: string;
  unlockFormula?: string;
};

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  denim: {
    id: 'denim',
    name: 'Denim Swatch',
    short: 'DEN',
    color: '#4F78A5',
    description: 'Blue jean fabric used for shorts, jackets, skirts, and western basics.',
  },
  cotton: {
    id: 'cotton',
    name: 'Cotton Roll',
    short: 'COT',
    color: '#F7F4E8',
    description: 'Simple base fabric for tees, tanks, socks, and starter pieces.',
  },
  thread: {
    id: 'thread',
    name: 'Thread Spool',
    short: 'THR',
    color: '#D86BA7',
    description: 'Universal construction material. Every studio recipe needs some thread.',
  },
  rhinestone: {
    id: 'rhinestone',
    name: 'Rhinestones',
    short: 'RHI',
    color: '#F2D36B',
    description: 'Sparkle trim for western, glam, and campaign-ready variants.',
  },
  flannel: {
    id: 'flannel',
    name: 'Flannel Bolt',
    short: 'FLA',
    color: '#B9415F',
    description: 'Cozy patterned cloth for shirts, pajamas, and punky casual pieces.',
  },
  leather: {
    id: 'leather',
    name: 'Leather Panel',
    short: 'LEA',
    color: '#3A2721',
    description: 'Higher-tier material for jackets, boots, belts, and bolder campaigns.',
  },
};

export const DENIM_STAGE_REWARD: EconomyReward = {
  coins: 35,
  hype: 8,
  materials: {
    denim: 4,
    cotton: 2,
    thread: 3,
    rhinestone: 1,
  },
};

const WESTERN_RECIPE_SEEDS: Array<Pick<StudioRecipe, 'name' | 'slot' | 'rarity' | 'levelUnlock' | 'campaignTier' | 'cost' | 'coinCost' | 'vibe' | 'prompt'>> = [
  { name: 'Cowboy Hat', slot: 'accessory', rarity: 'common', levelUnlock: 1, campaignTier: 1, cost: { cotton: 2, thread: 2 }, coinCost: 20, vibe: 'easy western accessory', prompt: 'clean tan cowboy hat, boutique western accessory, simple readable fashion styling' },
  { name: 'Western Badge', slot: 'accessory', rarity: 'common', levelUnlock: 1, campaignTier: 1, cost: { rhinestone: 1, thread: 1 }, coinCost: 22, vibe: 'tiny sparkle accessory', prompt: 'gold western star badge accessory, polished boutique styling' },
  { name: 'Cowboy Boot', slot: 'shoes', rarity: 'common', levelUnlock: 1, campaignTier: 2, cost: { leather: 1, thread: 2 }, coinCost: 34, vibe: 'starter cowgirl boot', prompt: 'brown cowboy boots, clean western fashion styling, readable full outfit detail' },
  { name: 'Red Bandana', slot: 'accessory', rarity: 'common', levelUnlock: 1, campaignTier: 1, cost: { cotton: 2, thread: 1 }, coinCost: 18, vibe: 'classic neck scarf', prompt: 'red western bandana neck scarf, simple boutique accessory styling' },
  { name: 'Red Flannel Shirt', slot: 'outfit', rarity: 'common', levelUnlock: 1, campaignTier: 2, cost: { flannel: 3, cotton: 1, thread: 2 }, coinCost: 36, vibe: 'cozy western basic', prompt: 'red plaid flannel shirt, casual western boutique outfit, broad generation-friendly garment' },
  { name: 'Daisy Dukes', slot: 'pants', rarity: 'common', levelUnlock: 1, campaignTier: 2, cost: { denim: 4, thread: 2 }, coinCost: 40, vibe: 'denim shorts staple', prompt: 'blue denim daisy duke shorts, tasteful summer western styling, clear denim shorts' },
  { name: 'Aviator Sunglasses', slot: 'accessory', rarity: 'common', levelUnlock: 2, campaignTier: 2, cost: { rhinestone: 1, thread: 1 }, coinCost: 32, vibe: 'cool western styling', prompt: 'classic aviator sunglasses accessory, cowgirl western fashion campaign styling' },
  { name: 'Cow Print Mini Skirt', slot: 'pants', rarity: 'uncommon', levelUnlock: 2, campaignTier: 3, cost: { cotton: 3, thread: 2, rhinestone: 1 }, coinCost: 58, vibe: 'playful cow print piece', prompt: 'cow print mini skirt, boutique western fashion, bold clean pattern' },
  { name: 'Rhinestone Belt Buckle', slot: 'accessory', rarity: 'uncommon', levelUnlock: 2, campaignTier: 3, cost: { rhinestone: 3, leather: 1, thread: 1 }, coinCost: 70, vibe: 'sparkly rodeo trim', prompt: 'large rhinestone western belt buckle, glam cowgirl accessory' },
  { name: 'Denim Jacket', slot: 'outfit', rarity: 'uncommon', levelUnlock: 2, campaignTier: 3, cost: { denim: 7, thread: 3 }, coinCost: 72, vibe: 'denim layer staple', prompt: 'blue denim jacket, clean western boutique styling, generation-friendly jacket' },
  { name: 'Caramel Cowboy Boot', slot: 'shoes', rarity: 'uncommon', levelUnlock: 2, campaignTier: 3, cost: { leather: 2, thread: 2, rhinestone: 1 }, coinCost: 68, vibe: 'upgraded boot styling', prompt: 'caramel cowboy boots with subtle stitching, western fashion shoes' },
  { name: 'Silk Cowgirl Bandana', slot: 'accessory', rarity: 'uncommon', levelUnlock: 2, campaignTier: 3, cost: { cotton: 3, thread: 2, rhinestone: 1 }, coinCost: 55, vibe: 'polished scarf detail', prompt: 'silk cowgirl bandana scarf, polished western boutique accessory' },
  { name: 'Pearl Snap Shirt', slot: 'outfit', rarity: 'uncommon', levelUnlock: 3, campaignTier: 4, cost: { flannel: 5, cotton: 2, thread: 3 }, coinCost: 86, vibe: 'polished western shirt', prompt: 'cream pearl snap western shirt, boutique cowgirl styling, clear shirt silhouette' },
  { name: 'Jean Pocket Shorts', slot: 'pants', rarity: 'uncommon', levelUnlock: 3, campaignTier: 4, cost: { denim: 6, thread: 3, rhinestone: 1 }, coinCost: 82, vibe: 'detailed denim bottom', prompt: 'denim shorts with visible jean pocket stitching, western boutique styling' },
  { name: 'Bolo Tie', slot: 'accessory', rarity: 'uncommon', levelUnlock: 3, campaignTier: 4, cost: { leather: 1, rhinestone: 2, thread: 1 }, coinCost: 76, vibe: 'western jewelry detail', prompt: 'black bolo tie with polished stone, western fashion accessory' },
  { name: 'Fringed Suede Jacket', slot: 'outfit', rarity: 'rare', levelUnlock: 3, campaignTier: 5, cost: { leather: 4, thread: 4, rhinestone: 2 }, coinCost: 128, vibe: 'premium rodeo layer', prompt: 'fringed suede jacket, premium western boutique campaign styling' },
  { name: 'Cow Print Purse', slot: 'accessory', rarity: 'rare', levelUnlock: 3, campaignTier: 5, cost: { leather: 2, cotton: 3, thread: 3 }, coinCost: 108, vibe: 'statement bag', prompt: 'cow print purse handbag, polished western fashion accessory' },
  { name: 'Blue Aviator Look', slot: 'accessory', rarity: 'rare', levelUnlock: 3, campaignTier: 5, cost: { rhinestone: 2, thread: 2 }, coinCost: 96, vibe: 'editorial sunglass pull', prompt: 'blue reflective aviator sunglasses, western editorial styling' },
  { name: 'Denim Vest', slot: 'outfit', rarity: 'rare', levelUnlock: 4, campaignTier: 5, cost: { denim: 8, thread: 4, rhinestone: 2 }, coinCost: 118, vibe: 'campaign-ready denim layer', prompt: 'blue denim vest, fitted western boutique styling, clear garment' },
  { name: 'Lace Western Cami', slot: 'outfit', rarity: 'rare', levelUnlock: 4, campaignTier: 6, cost: { cotton: 4, thread: 4, rhinestone: 3 }, coinCost: 130, vibe: 'soft glam western top', prompt: 'lace-trim western cami top, tasteful boutique cowgirl styling' },
  { name: 'Studded Black Boots', slot: 'shoes', rarity: 'rare', levelUnlock: 4, campaignTier: 6, cost: { leather: 5, thread: 3, rhinestone: 3 }, coinCost: 146, vibe: 'high-value boot drop', prompt: 'black studded cowboy boots, glam western fashion shoes' },
  { name: 'Cow Print Dress', slot: 'outfit', rarity: 'epic', levelUnlock: 4, campaignTier: 7, cost: { cotton: 6, thread: 5, rhinestone: 4, leather: 2 }, coinCost: 190, vibe: 'rare statement dress', prompt: 'cow print mini dress, premium western boutique campaign look, bold clean pattern' },
  { name: 'Rhinestone Star Badge', slot: 'accessory', rarity: 'rare', levelUnlock: 4, campaignTier: 6, cost: { rhinestone: 5, thread: 2 }, coinCost: 140, vibe: 'sparkly rodeo accessory', prompt: 'rhinestone western star badge accessory, glam cowgirl styling' },
  { name: 'Glam Western Buckle', slot: 'accessory', rarity: 'epic', levelUnlock: 4, campaignTier: 7, cost: { rhinestone: 6, leather: 2, thread: 2 }, coinCost: 175, vibe: 'premium belt centerpiece', prompt: 'oversized rhinestone western belt buckle, premium rodeo glam accessory' },
  { name: 'Cow Print Shoulder Bag', slot: 'accessory', rarity: 'epic', levelUnlock: 4, campaignTier: 7, cost: { leather: 3, cotton: 4, thread: 4, rhinestone: 2 }, coinCost: 180, vibe: 'rare statement purse', prompt: 'cow print shoulder bag, premium western boutique accessory, polished campaign styling' },
];

export const WESTERN_STUDIO_RECIPES: StudioRecipe[] = WESTERN_RECIPE_SEEDS.map(seed => {
  const id = `western-${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const rarityWeight: Record<GlowItem['rarity'], number> = {
    starter: 48,
    common: 42,
    uncommon: 24,
    rare: 10,
    epic: 4,
    legendary: 1,
  };
  return {
    ...seed,
    id,
    stage: seed.levelUnlock === 1 ? 'Western Basics' : seed.levelUnlock === 2 ? 'Cow Print Drop' : seed.levelUnlock === 3 ? 'Pearl Snap Studio' : 'Rhinestone Rodeo',
    pullWeight: rarityWeight[seed.rarity],
    tags: ['studio-crafted', 'western-capsule', `western-level-${seed.levelUnlock}`, seed.rarity],
  };
});

export const WESTERN_LEVEL_RECIPE_IDS: Record<number, string[]> = WESTERN_STUDIO_RECIPES.reduce<Record<number, string[]>>((acc, recipe) => {
  const level = recipe.levelUnlock || 1;
  acc[level] = [...(acc[level] || []), recipe.id];
  return acc;
}, {});

export const STARTER_STUDIO_TEST_CRAFTED_IDS = [
  'western-cowboy-hat',
  'western-red-flannel-shirt',
  'western-daisy-dukes',
  'western-denim-jacket',
  'western-cowboy-boot',
  'western-cow-print-dress',
];

type StudioTemplateRecipeSeed = {
  name: string;
  slot: ItemSlot;
  rarity: GlowItem['rarity'];
  cutId: string;
  cutLabel: string;
  materialId: string;
  materialLabel: string;
  materialCost: MaterialWallet;
  coinCost: number;
  campaignTier: number;
  prompt: string;
};

const STUDIO_TEMPLATE_RECIPE_SEEDS: StudioTemplateRecipeSeed[] = [
  { name: 'Red Plaid Mini Dress', slot: 'outfit', rarity: 'uncommon', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'red-plaid', materialLabel: 'Red Plaid', materialCost: { flannel: 4, cotton: 2 }, coinCost: 64, campaignTier: 3, prompt: 'red plaid mini dress, fitted western boutique silhouette, clean readable garment' },
  { name: 'Denim Mini Dress', slot: 'outfit', rarity: 'uncommon', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'denim', materialLabel: 'Denim', materialCost: { denim: 6, cotton: 1 }, coinCost: 68, campaignTier: 3, prompt: 'denim mini dress, fitted western boutique silhouette, clear denim texture' },
  { name: 'Black Leather Mini Dress', slot: 'outfit', rarity: 'rare', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'black-leather', materialLabel: 'Black Leather', materialCost: { leather: 5, cotton: 1 }, coinCost: 120, campaignTier: 5, prompt: 'black leather mini dress, glossy fitted boutique silhouette, premium night campaign styling' },
  { name: 'Pink Satin Mini Dress', slot: 'outfit', rarity: 'rare', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'satin-pink', materialLabel: 'Pink Satin', materialCost: { cotton: 5, thread: 2, rhinestone: 1 }, coinCost: 104, campaignTier: 5, prompt: 'pink satin mini dress, glossy fitted boutique silhouette, soft western glam styling' },
  { name: 'Rhinestone Mini Dress', slot: 'outfit', rarity: 'epic', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { cotton: 4, rhinestone: 6 }, coinCost: 168, campaignTier: 7, prompt: 'rhinestone mini dress, sparkling fitted boutique silhouette, rodeo glam campaign piece' },
  { name: 'Floral Embroidered Mini Dress', slot: 'outfit', rarity: 'rare', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'floral', materialLabel: 'Embroidered Floral', materialCost: { cotton: 5, flannel: 2, rhinestone: 1 }, coinCost: 112, campaignTier: 5, prompt: 'floral embroidered mini dress, western rose stitching, fitted boutique silhouette' },
  { name: 'Silver Metallic Mini Dress', slot: 'outfit', rarity: 'epic', cutId: 'mini-dress', cutLabel: 'Mini Dress Cut', materialId: 'metallic-silver', materialLabel: 'Metallic Silver', materialCost: { cotton: 5, rhinestone: 5 }, coinCost: 174, campaignTier: 7, prompt: 'silver metallic mini dress, shiny fitted boutique silhouette, stage-ready campaign styling' },

  { name: 'Denim Tied Long Sleeve', slot: 'outfit', rarity: 'common', cutId: 'tied-long-sleeve', cutLabel: 'Tied Long Sleeve Cut', materialId: 'denim', materialLabel: 'Denim', materialCost: { denim: 4, cotton: 1 }, coinCost: 48, campaignTier: 2, prompt: 'denim tied long sleeve shirt, cropped knot front, western boutique styling' },
  { name: 'White Lace Tied Long Sleeve', slot: 'outfit', rarity: 'uncommon', cutId: 'tied-long-sleeve', cutLabel: 'Tied Long Sleeve Cut', materialId: 'white-lace', materialLabel: 'White Lace', materialCost: { cotton: 4, rhinestone: 1 }, coinCost: 72, campaignTier: 3, prompt: 'white lace tied long sleeve shirt, soft sheer boutique western styling' },
  { name: 'Black Satin Tied Long Sleeve', slot: 'outfit', rarity: 'rare', cutId: 'tied-long-sleeve', cutLabel: 'Tied Long Sleeve Cut', materialId: 'midnight', materialLabel: 'Midnight Black', materialCost: { cotton: 4, leather: 1, rhinestone: 1 }, coinCost: 96, campaignTier: 4, prompt: 'black satin tied long sleeve shirt, glossy western night styling' },
  { name: 'Floral Tied Long Sleeve', slot: 'outfit', rarity: 'uncommon', cutId: 'tied-long-sleeve', cutLabel: 'Tied Long Sleeve Cut', materialId: 'floral', materialLabel: 'Embroidered Floral', materialCost: { cotton: 4, flannel: 2 }, coinCost: 80, campaignTier: 3, prompt: 'floral tied long sleeve shirt, western rose embroidery, clean boutique styling' },
  { name: 'Rhinestone Tied Long Sleeve', slot: 'outfit', rarity: 'rare', cutId: 'tied-long-sleeve', cutLabel: 'Tied Long Sleeve Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { cotton: 3, rhinestone: 4 }, coinCost: 112, campaignTier: 5, prompt: 'rhinestone tied long sleeve shirt, sparkling rodeo glam top, boutique styling' },

  { name: 'Black Leather Daisy Dukes', slot: 'pants', rarity: 'rare', cutId: 'daisy-dukes', cutLabel: 'Daisy Dukes Cut', materialId: 'black-leather', materialLabel: 'Black Leather', materialCost: { leather: 4, thread: 2 }, coinCost: 106, campaignTier: 5, prompt: 'black leather daisy duke shorts, fitted western boutique bottom, clean silhouette' },
  { name: 'Cow Print Daisy Dukes', slot: 'pants', rarity: 'rare', cutId: 'daisy-dukes', cutLabel: 'Daisy Dukes Cut', materialId: 'cow-print', materialLabel: 'Cow Print', materialCost: { cotton: 4, thread: 2, rhinestone: 1 }, coinCost: 96, campaignTier: 5, prompt: 'cow print daisy duke shorts, playful western boutique bottom, bold pattern' },
  { name: 'Rhinestone Daisy Dukes', slot: 'pants', rarity: 'epic', cutId: 'daisy-dukes', cutLabel: 'Daisy Dukes Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { denim: 4, rhinestone: 5 }, coinCost: 146, campaignTier: 7, prompt: 'rhinestone daisy duke shorts, sparkling denim western shorts, premium rodeo styling' },
  { name: 'Floral Daisy Dukes', slot: 'pants', rarity: 'uncommon', cutId: 'daisy-dukes', cutLabel: 'Daisy Dukes Cut', materialId: 'floral', materialLabel: 'Embroidered Floral', materialCost: { denim: 4, flannel: 1, thread: 2 }, coinCost: 78, campaignTier: 3, prompt: 'floral embroidered daisy duke shorts, western rose stitching, clear denim shorts' },
  { name: 'Pink Satin Mini Skirt', slot: 'pants', rarity: 'rare', cutId: 'mini-skirt', cutLabel: 'Mini Skirt Cut', materialId: 'satin-pink', materialLabel: 'Pink Satin', materialCost: { cotton: 4, rhinestone: 1 }, coinCost: 92, campaignTier: 4, prompt: 'pink satin mini skirt, glossy western boutique bottom, clean silhouette' },
  { name: 'Black Leather Mini Skirt', slot: 'pants', rarity: 'rare', cutId: 'mini-skirt', cutLabel: 'Mini Skirt Cut', materialId: 'black-leather', materialLabel: 'Black Leather', materialCost: { leather: 4, thread: 2 }, coinCost: 108, campaignTier: 5, prompt: 'black leather mini skirt, fitted western boutique bottom, premium night styling' },
  { name: 'Cow Print Mini Skirt', slot: 'pants', rarity: 'rare', cutId: 'mini-skirt', cutLabel: 'Mini Skirt Cut', materialId: 'cow-print', materialLabel: 'Cow Print', materialCost: { cotton: 4, thread: 2, rhinestone: 1 }, coinCost: 98, campaignTier: 5, prompt: 'cow print mini skirt, bold western boutique bottom, clean pattern' },
  { name: 'Rhinestone Bootcut Jeans', slot: 'pants', rarity: 'epic', cutId: 'bootcut-pants', cutLabel: 'Bootcut Pants Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { denim: 7, rhinestone: 5 }, coinCost: 162, campaignTier: 7, prompt: 'rhinestone bootcut jeans, dark denim western pants, sparkling stage styling' },
  { name: 'Black Bootcut Jeans', slot: 'pants', rarity: 'uncommon', cutId: 'bootcut-pants', cutLabel: 'Bootcut Pants Cut', materialId: 'midnight', materialLabel: 'Midnight Black', materialCost: { denim: 6, leather: 1 }, coinCost: 84, campaignTier: 4, prompt: 'black bootcut jeans, fitted thigh with clean flare hem, western boutique styling' },
  { name: 'Denim Mini Skirt', slot: 'pants', rarity: 'common', cutId: 'mini-skirt', cutLabel: 'Mini Skirt Cut', materialId: 'denim', materialLabel: 'Denim', materialCost: { denim: 4, thread: 2 }, coinCost: 52, campaignTier: 2, prompt: 'denim mini skirt, clean western boutique bottom, clear denim texture' },

  { name: 'White Sport Bra', slot: 'bra', rarity: 'common', cutId: 'sport-bra', cutLabel: 'Sport Bra Cut', materialId: 'white-lace', materialLabel: 'White Lace', materialCost: { cotton: 3 }, coinCost: 36, campaignTier: 2, prompt: 'white sport bra, clean fitted soft cotton activewear shape' },
  { name: 'Rose Sport Bra', slot: 'bra', rarity: 'common', cutId: 'sport-bra', cutLabel: 'Sport Bra Cut', materialId: 'rose-lace', materialLabel: 'Rose Lace', materialCost: { cotton: 3, rhinestone: 1 }, coinCost: 42, campaignTier: 2, prompt: 'rose sport bra, soft fitted activewear shape, boutique styling' },
  { name: 'Cow Print Sport Bra', slot: 'bra', rarity: 'rare', cutId: 'sport-bra', cutLabel: 'Sport Bra Cut', materialId: 'cow-print', materialLabel: 'Cow Print', materialCost: { cotton: 4, rhinestone: 1 }, coinCost: 84, campaignTier: 4, prompt: 'cow print sport bra, clean fitted activewear shape, western print' },
  { name: 'Rhinestone Sport Bra', slot: 'bra', rarity: 'epic', cutId: 'sport-bra', cutLabel: 'Sport Bra Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { cotton: 3, rhinestone: 5 }, coinCost: 138, campaignTier: 6, prompt: 'rhinestone sport bra, sparkling fitted activewear shape, rodeo glam styling' },
  { name: 'White Lace Balconette', slot: 'bra', rarity: 'uncommon', cutId: 'lace-balconette', cutLabel: 'Lace Bra Cut', materialId: 'white-lace', materialLabel: 'White Lace', materialCost: { cotton: 4, rhinestone: 1 }, coinCost: 58, campaignTier: 3, prompt: 'white lace balconette bra, delicate fitted lace shape, boutique lingerie styling' },
  { name: 'Rose Lace Balconette', slot: 'bra', rarity: 'uncommon', cutId: 'lace-balconette', cutLabel: 'Lace Bra Cut', materialId: 'rose-lace', materialLabel: 'Rose Lace', materialCost: { cotton: 4, rhinestone: 1 }, coinCost: 62, campaignTier: 3, prompt: 'rose lace balconette bra, delicate fitted lace shape, boutique lingerie styling' },
  { name: 'Black Lace Balconette', slot: 'bra', rarity: 'rare', cutId: 'lace-balconette', cutLabel: 'Lace Bra Cut', materialId: 'midnight', materialLabel: 'Midnight Black', materialCost: { cotton: 4, leather: 1, rhinestone: 2 }, coinCost: 94, campaignTier: 5, prompt: 'black lace balconette bra, delicate fitted lace shape, boutique lingerie styling' },
  { name: 'White Boyshort Panty', slot: 'panty', rarity: 'common', cutId: 'boyshort-panty', cutLabel: 'Boyshort Panty Cut', materialId: 'white-lace', materialLabel: 'White Lace', materialCost: { cotton: 3 }, coinCost: 34, campaignTier: 2, prompt: 'white boyshort panty, soft fitted cotton underwear, clean boutique styling' },
  { name: 'Rose Boyshort Panty', slot: 'panty', rarity: 'common', cutId: 'boyshort-panty', cutLabel: 'Boyshort Panty Cut', materialId: 'rose-lace', materialLabel: 'Rose Lace', materialCost: { cotton: 3, rhinestone: 1 }, coinCost: 40, campaignTier: 2, prompt: 'rose boyshort panty, soft fitted underwear, boutique styling' },
  { name: 'Cow Print Boyshort Panty', slot: 'panty', rarity: 'rare', cutId: 'boyshort-panty', cutLabel: 'Boyshort Panty Cut', materialId: 'cow-print', materialLabel: 'Cow Print', materialCost: { cotton: 4, thread: 1 }, coinCost: 78, campaignTier: 4, prompt: 'cow print boyshort panty, soft fitted underwear, western print' },
  { name: 'Black String Panty', slot: 'panty', rarity: 'rare', cutId: 'string-panty', cutLabel: 'String Panty Cut', materialId: 'midnight', materialLabel: 'Midnight Black', materialCost: { cotton: 3, leather: 1 }, coinCost: 76, campaignTier: 4, prompt: 'black string panty, minimal fitted underwear, boutique styling' },
  { name: 'Rose String Panty', slot: 'panty', rarity: 'uncommon', cutId: 'string-panty', cutLabel: 'String Panty Cut', materialId: 'rose-lace', materialLabel: 'Rose Lace', materialCost: { cotton: 3, rhinestone: 1 }, coinCost: 56, campaignTier: 3, prompt: 'rose string panty, minimal fitted underwear, soft boutique styling' },
  { name: 'Rhinestone String Panty', slot: 'panty', rarity: 'epic', cutId: 'string-panty', cutLabel: 'String Panty Cut', materialId: 'rhinestone', materialLabel: 'Rhinestone', materialCost: { cotton: 3, rhinestone: 4 }, coinCost: 124, campaignTier: 6, prompt: 'rhinestone string panty, minimal fitted underwear, sparkling boutique styling' },
];

const STUDIO_TEMPLATE_RECIPES: StudioRecipe[] = STUDIO_TEMPLATE_RECIPE_SEEDS.map(seed => ({
  id: `studio-${seed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
  name: seed.name,
  slot: seed.slot,
  rarity: seed.rarity,
  stage: 'Template Atelier',
  vibe: `${seed.cutLabel} with ${seed.materialLabel}`,
  cost: { ...seed.materialCost, thread: (seed.materialCost.thread || 0) + (seed.rarity === 'epic' ? 5 : seed.rarity === 'rare' ? 4 : seed.rarity === 'uncommon' ? 3 : 2) },
  coinCost: seed.coinCost,
  campaignTier: seed.campaignTier,
  tags: ['studio-crafted', 'template-recipe', seed.cutId, seed.materialId, seed.rarity],
  prompt: seed.prompt,
  cutId: seed.cutId,
  materialId: seed.materialId,
  unlockFormula: `${seed.cutLabel} + ${seed.materialLabel} + Thread`,
}));

export const STARTER_STUDIO_QUEUE_TEST_CRAFTED_IDS = [
  ...STUDIO_TEMPLATE_RECIPES.map(recipe => recipe.id),
  'western-pearl-snap-shirt',
  'western-lace-western-cami',
  'western-fringed-suede-jacket',
  'western-studded-black-boots',
];

export const STUDIO_RECIPES: StudioRecipe[] = [
  ...WESTERN_STUDIO_RECIPES,
  ...STUDIO_TEMPLATE_RECIPES,
  {
    id: 'studio-white-pocket-tee',
    name: 'White Pocket Tee',
    slot: 'outfit',
    rarity: 'common',
    stage: 'Starter Cotton',
    vibe: 'clean everyday basics',
    cost: { cotton: 4, thread: 2 },
    coinCost: 20,
    campaignTier: 1,
    tags: ['studio-crafted', 'cotton', 'tee', 'basic', 'everyday'],
    prompt: 'clean white cotton pocket t-shirt, simple everyday fit, soft boutique styling',
  },
  {
    id: 'studio-denim-cutoff-shorts',
    name: 'Denim Cutoff Shorts',
    slot: 'pants',
    rarity: 'common',
    stage: 'Denim Western',
    vibe: 'sunny western casual',
    cost: { denim: 6, thread: 3 },
    coinCost: 35,
    campaignTier: 2,
    tags: ['studio-crafted', 'denim', 'shorts', 'western', 'summer'],
    prompt: 'blue denim cutoff shorts, clean frayed hem, sunny western casual styling',
  },
  {
    id: 'studio-rhinestone-denim-jacket',
    name: 'Rhinestone Denim Jacket',
    slot: 'outfit',
    rarity: 'uncommon',
    stage: 'Denim Western',
    vibe: 'sparkly cowgirl editorial',
    cost: { denim: 10, thread: 4, rhinestone: 3 },
    coinCost: 80,
    campaignTier: 4,
    tags: ['studio-crafted', 'denim', 'jacket', 'rhinestone', 'western', 'uncommon'],
    prompt: 'blue denim jacket with tasteful rhinestone trim, sparkly cowgirl editorial styling',
  },
  {
    id: 'studio-red-flannel-capris',
    name: 'Red Flannel Capris',
    slot: 'pants',
    rarity: 'uncommon',
    stage: 'Flannel Prep',
    vibe: 'punky boutique casual',
    cost: { flannel: 8, cotton: 2, thread: 4 },
    coinCost: 70,
    campaignTier: 3,
    tags: ['studio-crafted', 'flannel', 'pants', 'capri', 'punk', 'uncommon'],
    prompt: 'red flannel capri pants, fitted casual cut, punky boutique styling',
  },
  {
    id: 'studio-black-leather-jacket',
    name: 'Black Leather Jacket',
    slot: 'outfit',
    rarity: 'rare',
    stage: 'Leather Afterparty',
    vibe: 'night campaign hero piece',
    cost: { leather: 12, thread: 5, rhinestone: 2 },
    coinCost: 140,
    campaignTier: 6,
    tags: ['studio-crafted', 'leather', 'jacket', 'nightlife', 'rare'],
    prompt: 'black leather jacket, sleek fitted cut, premium nightlife campaign styling',
  },
];

export function createInitialEconomyState(): EconomyState {
  return {
    coins: 90,
    hype: 0,
    materials: { cotton: 12, thread: 10, denim: 8, rhinestone: 4, flannel: 4, leather: 2 },
    craftedItemIds: Array.from(new Set([
      ...STARTER_STUDIO_TEST_CRAFTED_IDS,
      ...STARTER_STUDIO_QUEUE_TEST_CRAFTED_IDS,
    ])),
    completedMatchLevelIds: [],
    campaignLog: [],
  };
}

export function normalizeEconomyState(raw: unknown): EconomyState {
  const base = createInitialEconomyState();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<EconomyState>;
  return {
    coins: typeof value.coins === 'number' ? value.coins : base.coins,
    hype: typeof value.hype === 'number' ? value.hype : base.hype,
    materials: { ...base.materials, ...(value.materials || {}) },
    craftedItemIds: Array.from(new Set([
      ...base.craftedItemIds,
      ...(Array.isArray(value.craftedItemIds) ? value.craftedItemIds.filter(id => typeof id === 'string') : []),
    ])),
    completedMatchLevelIds: Array.isArray(value.completedMatchLevelIds) ? value.completedMatchLevelIds.filter(id => typeof id === 'number') : [],
    campaignLog: Array.isArray(value.campaignLog) ? value.campaignLog.slice(0, 10) : [],
  };
}

export function addEconomyReward(state: EconomyState, reward: EconomyReward): EconomyState {
  const materials = { ...state.materials };
  for (const [id, amount] of Object.entries(reward.materials) as [MaterialId, number][]) {
    materials[id] = (materials[id] || 0) + amount;
  }
  return {
    ...state,
    coins: state.coins + reward.coins,
    hype: state.hype + reward.hype,
    materials,
  };
}

export function canCraftRecipe(state: EconomyState, recipe: StudioRecipe) {
  if (state.craftedItemIds.includes(recipe.id)) return false;
  if (state.coins < recipe.coinCost) return false;
  return Object.entries(recipe.cost).every(([id, amount]) => (state.materials[id as MaterialId] || 0) >= (amount || 0));
}

export function craftRecipe(state: EconomyState, recipe: StudioRecipe): EconomyState {
  if (!canCraftRecipe(state, recipe)) return state;
  const materials = { ...state.materials };
  for (const [id, amount] of Object.entries(recipe.cost) as [MaterialId, number][]) {
    materials[id] = Math.max(0, (materials[id] || 0) - amount);
  }
  return {
    ...state,
    coins: state.coins - recipe.coinCost,
    materials,
    craftedItemIds: [...state.craftedItemIds, recipe.id],
  };
}

export function campaignForRecipe(state: EconomyState, recipe: StudioRecipe): EconomyState {
  if (!state.craftedItemIds.includes(recipe.id)) return state;
  const seed = state.campaignLog.length + recipe.campaignTier * 17 + state.hype;
  const likes = 18 + recipe.campaignTier * 16 + (seed % 19);
  const sales = 8 + recipe.campaignTier * 7 + (seed % 8);
  const hype = Math.max(4, Math.round(likes / 8));
  const log: CampaignLog = {
    id: `campaign-${recipe.id}-${Date.now()}`,
    itemId: recipe.id,
    itemName: recipe.name,
    likes,
    sales,
    hype,
    note: `${recipe.vibe} campaign moved ${sales} orders and added ${hype} hype.`,
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    coins: state.coins + sales,
    hype: state.hype + hype,
    campaignLog: [log, ...state.campaignLog].slice(0, 8),
  };
}

export function recipeToGlowItem(recipe: StudioRecipe): GlowItem {
  return {
    id: recipe.id,
    name: recipe.name,
    slot: recipe.slot,
    rarity: recipe.rarity,
    requiresLevel: 1,
    collection: `Studio Crafted: ${recipe.stage}`,
    flavor: `${recipe.name}. Crafted from broad studio materials so ad campaigns can generate it reliably.`,
    boostLabel: `Campaign tier ${recipe.campaignTier}`,
    tags: ['doll-studio', 'catalog-card', ...recipe.tags],
    addPrompt: [recipe.prompt, `generation-friendly studio garment: ${recipe.name}`, recipe.vibe],
    removePrompt: [`wrong ${recipe.slot} styling`, 'missing crafted garment'],
    negativePrompt: ['hyper-specific tiny details', 'wrong fabric family', 'cartoon', 'cheap costume', 'text watermark'],
    poseHint: 'tasteful adult fashion campaign, full body boutique pose, crafted garment clearly visible',
    poseWeight: 5 + recipe.campaignTier,
    boosts: { reputation: recipe.campaignTier, fame: Math.max(1, Math.floor(recipe.campaignTier / 2)) },
    unlocksCards: [`${recipe.id}-campaign-post`],
  };
}
