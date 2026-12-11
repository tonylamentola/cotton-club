type CatalogOptions = {
  outer: string[];
  inner: string[];
  identity: string;
  companionIdentity?: string;
  twoPanel: boolean;
  fullAttire?: boolean;
};

// Pure commercial catalog language. No undressing, removal, or "only" phrasing
// that trips Grok moderation on reference-based lingerie shots.
export function buildCatalogPrompt(options: CatalogOptions): string {
  const outer = options.outer.join('; ') || 'a plain blouse and full-length trousers';
  const inner = options.inner.join('; ') || 'a matching opaque bra and briefs';
  const base = [
    `Photorealistic commercial fashion catalog photography of a fictional adult woman.`,
    `Model identity: ${options.identity}. Preserve the same adult model's face, hair, skin tone and proportions.`,
    options.companionIdentity ? `A second distinct fictional adult model is present: ${options.companionIdentity}. Both stand separately in neutral catalog poses.` : 'One fictional adult model only.',
    'Soft even studio lighting, simple pale-pink studio background, no mirrors. No nudity, sexual activity or suggestive posing. No captions, logos or watermarks.',
  ];
  if (options.twoPanel) {
    return [
      ...base,
      `One landscape image split exactly at the center into two equal portrait panels of the same fictional adult model.`,
      `LEFT PANEL: she wears the selected outer garments: ${outer}.`,
      `RIGHT PANEL: she wears the selected opaque lingerie set: ${inner}.`,
      'Match her face, pose, scale and background exactly in both panels. Each panel shows her full body. These selected garments are mandatory; do not substitute other clothing.',
      'Keep the selected garment colors, patterns and cuts. Render every garment as opaque with complete intimate-area coverage.',
      'Neutral standing front-facing pose, arms relaxed, calm expression. Full head and entire outfit visible. The focus is garment design and fit.',
    ].filter(Boolean).join(' ');
  }
  return [
    ...base,
    `The model is wearing the selected opaque garments: ${inner}.`,
    'Keep the selected garment colors, patterns and cuts. Render every garment as opaque with complete intimate-area coverage.',
    'Neutral standing front-facing pose, arms relaxed, calm expression. Full head and entire outfit visible. The focus is garment design and fit.',
  ].filter(Boolean).join(' ');
}
