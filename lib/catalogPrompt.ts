type CatalogOptions = {
  outer: string[];
  inner: string[];
  identity: string;
  companionIdentity?: string;
  twoPanel: boolean;
  fullAttire?: boolean;
};

// Describe a finished, non-explicit catalog scene rather than a clothing-removal
// sequence. Deliberately excludes legacy pose hints and dressing-room patches.
export function buildCatalogPrompt(options: CatalogOptions): string {
  const outer = options.outer.join('; ') || 'a plain blouse and full-length trousers';
  const inner = options.inner.join('; ') || 'a matching opaque bra and briefs';
  return [
    `Photorealistic, non-explicit adult ${options.fullAttire ? 'fashion' : 'fashion and lingerie'} retail catalog photography.`,
    `Model identity: ${options.identity}. Preserve the same adult model's face, hair, skin tone and proportions throughout.`,
    options.companionIdentity ? `A second distinct adult model is present: ${options.companionIdentity}. Both stand separately in neutral catalog poses, with coordinated clothing.` : 'One adult model only.',
    options.twoPanel
      ? `One landscape image split exactly at the center into two equal portrait panels. LEFT PANEL: the woman wears ${outer}. RIGHT PANEL: the same woman wears only ${inner}, without the outer shirt or bottoms. Match her face, pose, scale and background exactly in both panels. Each panel shows her full body. These selected garments are mandatory; do not substitute other clothing.`
      : `The model is wearing: ${inner}.`,
    'Keep the selected garment colors, patterns and cuts. Render every garment as opaque with complete intimate-area coverage.',
    'Neutral standing front-facing pose, arms relaxed, calm expression. Full head and entire outfit visible. The focus is garment design and fit.',
    'Soft even studio lighting, simple pale-pink studio background, no mirrors. No nudity, sexual activity or suggestive posing. No captions, logos or watermarks.',
  ].filter(Boolean).join(' ');
}
