export type UnderwearSlot = 'bra' | 'panty';

export type UnderwearPattern = {
  id: string;
  label: string;
  prompt: string;
  rarityHint: string;
};

export type UnderwearCut = {
  id: string;
  slot: UnderwearSlot;
  label: string;
  prompt: string;
};

export const UNDERWEAR_PATTERNS: UnderwearPattern[] = [
  {
    id: 'black-lace',
    label: 'Black Lace',
    prompt: 'black floral lace, delicate scalloped edges, nightlife rare collection, dark satin luxury styling',
    rarityHint: 'rare',
  },
  {
    id: 'white-cotton',
    label: 'White Cotton',
    prompt: 'plain white cotton, soft everyday fabric, starter drawer collection, clean realistic texture',
    rarityHint: 'starter',
  },
  {
    id: 'pink-heart',
    label: 'Pink Heart',
    prompt: 'light pink fabric with tiny red heart print pattern, valentine drop collection, cute glossy styling',
    rarityHint: 'uncommon',
  },
  {
    id: 'red-satin',
    label: 'Red Satin',
    prompt: 'deep red satin, smooth reflective fabric, dramatic date-night collection, rose-gold highlights',
    rarityHint: 'rare',
  },
  {
    id: 'emerald-sport',
    label: 'Emerald Sport',
    prompt: 'emerald green athletic performance fabric, revenge body collection, clean gym-luxe styling',
    rarityHint: 'common',
  },
  {
    id: 'leopard-mesh',
    label: 'Leopard Mesh',
    prompt: 'leopard print mesh, adventurous nightlife collection, glossy dark rose satin, gold sparkle accents',
    rarityHint: 'epic',
  },
];

export const UNDERWEAR_CUTS: UnderwearCut[] = [
  { id: 'balconette', slot: 'bra', label: 'Balconette Bra', prompt: 'balconette bra cut, structured cups, delicate straps' },
  { id: 'plunge', slot: 'bra', label: 'Plunge Bra', prompt: 'plunge bra cut, elegant deep front shape, slim straps' },
  { id: 'bralette', slot: 'bra', label: 'Bralette', prompt: 'soft bralette cut, relaxed triangle shape, delicate band' },
  { id: 'sports', slot: 'bra', label: 'Sports Bra', prompt: 'athletic sports bra cut, supportive band, clean performance silhouette' },
  { id: 'bikini', slot: 'panty', label: 'Bikini Panty', prompt: 'bikini panty cut, classic side seams, tasteful flat lay' },
  { id: 'brief', slot: 'panty', label: 'Brief Panty', prompt: 'high-waisted brief panty cut, fuller coverage, clean waistband' },
  { id: 'cheeky', slot: 'panty', label: 'Cheeky Panty', prompt: 'cheeky panty cut, curved back edge, playful shape' },
  { id: 'string', slot: 'panty', label: 'String Panty', prompt: 'string panty cut, thin side straps, elegant minimal shape' },
  { id: 'thong', slot: 'panty', label: 'Thong', prompt: 'thong cut, narrow back silhouette, delicate straps' },
];

export function underwearAssetId(patternId: string, cutId: string) {
  return `${patternId}-${cutId}`;
}

