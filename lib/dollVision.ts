// Take an inspiration photo (base64 data URI) and ask xAI's vision model to
// describe the woman shown, returning a structured analysis that maps directly
// onto the DollProfile chip vocabularies. ~$0.005 per analysis.
//
// Designed to fail gracefully — partial results are better than nothing, so
// callers should merge the returned fields into a draft and let the user tweak.

const TOKEN = process.env.EXPO_PUBLIC_XAI_API_KEY;
const VISION_URL = 'https://api.x.ai/v1/chat/completions';
const VISION_MODEL = 'grok-4-fast-non-reasoning';

// Mirror DollEditor's chip vocabularies so the model returns values we can
// actually use without normalization. Keep these in lockstep with App.tsx.
export const VISION_VOCAB = {
  skinTone: ['fair', 'light olive', 'tan', 'deep brown', 'rich dark'],
  hairStyle: ['soft waves', 'messy bun', 'sleek bob', 'high ponytail', 'long curls', 'braids'],
  hairColor: ['brunette', 'black', 'blonde', 'copper red', 'pastel pink', 'lavender'],
  height: ['petite', 'average height', 'tall', 'statuesque'],
  weight: ['slim', 'soft curvy', 'athletic', 'thick curvy', 'plus curvy'],
  bust: ['small bust', 'medium bust', 'full bust', 'very full bust'],
  hips: ['small hips', 'curvy hips', 'full hips', 'very full hips'],
};

// Granular facial-feature fields. Each one is a short descriptive token
// (e.g. eyeColor: "warm hazel with green flecks") so they can be inlined into
// every gen's prompt and the model has anchors for face consistency.
export type FaceFeatures = {
  faceShape?: string;       // "soft heart shape with a delicate jawline"
  eyeShape?: string;        // "almond, slightly upturned outer corners"
  eyeColor?: string;        // "warm hazel with green flecks near the pupil"
  eyeSpacing?: string;      // "average spacing, about one eye-width apart"
  eyebrows?: string;        // "softly arched, medium thickness, brunette"
  nose?: string;            // "narrow bridge, slightly upturned tip, small nostrils"
  lips?: string;            // "fuller lower lip, defined cupid's bow, neutral pink"
  cheekbones?: string;      // "high, soft, blushed naturally on the apples"
  jawline?: string;         // "soft and rounded, no sharp angles"
  skinTexture?: string;     // "smooth, light freckles across nose bridge, no acne"
  smile?: string;           // "closed-mouth subtle, slight asymmetry on left"
  distinguishing?: string;  // "small beauty mark below right eye; double pierced ears"
};

export type DollVisionAnalysis = {
  nameSuggestion?: string;
  age?: number;
  skinTone?: string;
  hairStyle?: string;
  hairColor?: string;
  hairLength?: string;      // "shoulder-length", "below the waist", etc.
  hairTexture?: string;     // "fine and straight", "thick wavy", etc.
  height?: string;
  weight?: string;
  bust?: string;
  hips?: string;
  features?: FaceFeatures;
  vibe?: string;            // short energy descriptor
  // Back-compat: a one-line aggregated face description, derived if features present.
  face?: string;
};

type Result =
  | { ok: true; profile: DollVisionAnalysis }
  | { ok: false; reason: string };

const SYSTEM_PROMPT =
  'You are a forensic-level visual analyst for a fashion-doll character builder. ' +
  'Return ONLY a single JSON object — no markdown, no commentary, no code fences. ' +
  'Only describe the woman in the photo. Pick the closest value from each enum. ' +
  'Age must be at least 24 (the app does not allow younger). ' +
  'For facial features, be MEASURABLE and SPECIFIC, not poetic — describe what you ' +
  'observe like a passport-photo analyst: distance between the eyes (close-set / ' +
  'average / wide-set), eye shape, eye color WITH detail (e.g. warm hazel with green ' +
  'flecks not just hazel), eyebrow shape and thickness, nose bridge width and tip ' +
  'angle, lip fullness top vs bottom, cupid\'s bow definition, jaw softness vs sharp, ' +
  'cheekbone height and prominence, freckles or beauty marks WITH location. ' +
  'These features will be reused across every generated photo to keep the same ' +
  'identity, so precision matters more than flattery.';

const USER_TEMPLATE =
  'Analyze the woman shown and return JSON with these EXACT keys:\n' +
  '{\n' +
  '  "nameSuggestion": string (one short first name that fits her vibe),\n' +
  `  "age": integer 24-45,\n` +
  `  "skinTone": one of ${JSON.stringify(VISION_VOCAB.skinTone)},\n` +
  `  "hairStyle": one of ${JSON.stringify(VISION_VOCAB.hairStyle)},\n` +
  `  "hairColor": one of ${JSON.stringify(VISION_VOCAB.hairColor)},\n` +
  '  "hairLength": short phrase (e.g. "below shoulders", "to mid-back", "chin-length bob"),\n' +
  '  "hairTexture": short phrase (e.g. "fine and straight", "thick natural waves", "tight coils"),\n' +
  `  "height": one of ${JSON.stringify(VISION_VOCAB.height)},\n` +
  `  "weight": one of ${JSON.stringify(VISION_VOCAB.weight)},\n` +
  `  "bust": one of ${JSON.stringify(VISION_VOCAB.bust)},\n` +
  `  "hips": one of ${JSON.stringify(VISION_VOCAB.hips)},\n` +
  '  "features": {\n' +
  '    "faceShape": "(oval / round / heart / square / long / diamond) plus jaw-softness note",\n' +
  '    "eyeShape": "(almond / round / hooded / monolid / upturned / downturned)",\n' +
  '    "eyeColor": "specific color phrase incl. flecks/rim if visible",\n' +
  '    "eyeSpacing": "(close-set / average / wide-set) with quick rationale",\n' +
  '    "eyebrows": "shape (straight/soft-arch/high-arch), thickness, color",\n' +
  '    "nose": "bridge width, tip angle, nostril shape",\n' +
  '    "lips": "fullness top vs bottom, cupid\'s bow, color/tone",\n' +
  '    "cheekbones": "height, prominence, softness",\n' +
  '    "jawline": "softness vs sharpness, chin shape",\n' +
  '    "skinTexture": "smoothness, freckles, beauty marks, scars, asymmetries",\n' +
  '    "smile": "open or closed, asymmetry, dimples",\n' +
  '    "distinguishing": "anything memorable that anchors identity (gap teeth, ear shape, etc.)"\n' +
  '  },\n' +
  '  "vibe": short adjective phrase capturing her energy\n' +
  '}\n' +
  'Return ONLY the JSON object. Every features field must be a concrete observation, not "n/a".';

function pickFromVocab(value: unknown, vocab: string[]): string | undefined {
  if (typeof value !== 'string') return undefined;
  const lower = value.toLowerCase().trim();
  // Exact match first
  const exact = vocab.find(v => v.toLowerCase() === lower);
  if (exact) return exact;
  // Token containment fallback ("very full" matches "very full bust")
  const fuzzy = vocab.find(v => lower.includes(v.toLowerCase()) || v.toLowerCase().includes(lower));
  return fuzzy;
}

function pickStr(v: unknown, max = 200): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

function normalize(raw: any): DollVisionAnalysis {
  const out: DollVisionAnalysis = {};
  out.nameSuggestion = pickStr(raw?.nameSuggestion, 24);
  if (typeof raw?.age === 'number' && raw.age >= 24 && raw.age <= 60) out.age = Math.round(raw.age);
  out.skinTone   = pickFromVocab(raw?.skinTone,  VISION_VOCAB.skinTone);
  out.hairStyle  = pickFromVocab(raw?.hairStyle, VISION_VOCAB.hairStyle);
  out.hairColor  = pickFromVocab(raw?.hairColor, VISION_VOCAB.hairColor);
  out.hairLength  = pickStr(raw?.hairLength,  60);
  out.hairTexture = pickStr(raw?.hairTexture, 60);
  out.height     = pickFromVocab(raw?.height,    VISION_VOCAB.height);
  out.weight     = pickFromVocab(raw?.weight,    VISION_VOCAB.weight);
  out.bust       = pickFromVocab(raw?.bust,      VISION_VOCAB.bust);
  out.hips       = pickFromVocab(raw?.hips,      VISION_VOCAB.hips);
  out.vibe       = pickStr(raw?.vibe, 100);

  const f = raw?.features;
  if (f && typeof f === 'object') {
    out.features = {
      faceShape:      pickStr(f.faceShape, 120),
      eyeShape:       pickStr(f.eyeShape, 80),
      eyeColor:       pickStr(f.eyeColor, 100),
      eyeSpacing:     pickStr(f.eyeSpacing, 80),
      eyebrows:       pickStr(f.eyebrows, 100),
      nose:           pickStr(f.nose, 120),
      lips:           pickStr(f.lips, 120),
      cheekbones:     pickStr(f.cheekbones, 100),
      jawline:        pickStr(f.jawline, 100),
      skinTexture:    pickStr(f.skinTexture, 200),
      smile:          pickStr(f.smile, 100),
      distinguishing: pickStr(f.distinguishing, 200),
    };
  }

  // Back-compat aggregate `face` string built from features for callers that
  // only know about the old field. Models often skip detail when given a
  // single field, but we already have detail above so just join it.
  const featureBits = out.features
    ? Object.values(out.features).filter((v): v is string => !!v).slice(0, 6)
    : [];
  out.face = pickStr(raw?.face, 280) || (featureBits.length ? featureBits.join('; ') : undefined);

  return out;
}

export async function analyzeDollFromImage(imageDataUri: string): Promise<Result> {
  if (!TOKEN) return { ok: false, reason: 'No EXPO_PUBLIC_XAI_API_KEY set' };
  if (!imageDataUri.startsWith('data:image/')) {
    return { ok: false, reason: 'Inspiration photo is not a base64 image data URI.' };
  }

  try {
    const res = await fetch(VISION_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: VISION_MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: USER_TEMPLATE },
              { type: 'image_url', image_url: { url: imageDataUri, detail: 'high' } },
            ],
          },
        ],
        max_tokens: 500,
        temperature: 0.2,
        response_format: { type: 'json_object' },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      return { ok: false, reason: `xAI vision ${res.status}: ${body.slice(0, 240)}` };
    }

    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      return { ok: false, reason: 'Vision API returned no message content.' };
    }

    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      // Sometimes the model wraps the JSON in stray prose despite the system
      // prompt. Try to extract the first {...} block.
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) return { ok: false, reason: 'Vision response was not valid JSON.' };
      try { parsed = JSON.parse(match[0]); }
      catch { return { ok: false, reason: 'Vision response JSON could not be parsed.' }; }
    }

    return { ok: true, profile: normalize(parsed) };
  } catch (e: any) {
    return { ok: false, reason: e?.message || 'Network error during vision analysis.' };
  }
}
