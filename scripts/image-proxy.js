#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.IMAGE_PROXY_PORT || 8098);
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return {};
  return Object.fromEntries(
    fs.readFileSync(envPath, 'utf8')
      .split(/\n/)
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#') && line.includes('='))
      .map(line => {
        const i = line.indexOf('=');
        return [line.slice(0, i), line.slice(i + 1)];
      }),
  );
}

const env = { ...loadEnv(), ...process.env };
const GENERATED_DIR = path.join(ROOT, 'tmp', 'image-proxy-generated');
const PUBLIC_BASE_URL = (env.IMAGE_PROXY_PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const XAI_TOKEN = env.EXPO_PUBLIC_XAI_API_KEY || env.XAI_API_KEY;
const REPLICATE_TOKEN = env.EXPO_PUBLIC_REPLICATE_TOKEN || env.REPLICATE_TOKEN;
const XAI_IMAGE_URL = 'https://api.x.ai/v1/images/generations';
const XAI_IMAGE_EDIT_URL = 'https://api.x.ai/v1/images/edits';
const XAI_CHEAP_MODEL = env.XAI_CHEAP_MODEL || env.EXPO_PUBLIC_XAI_CHEAP_MODEL || env.XAI_IMAGE_MODEL || env.EXPO_PUBLIC_XAI_IMAGE_MODEL || 'grok-imagine-image';
const XAI_QUALITY_MODEL = env.XAI_QUALITY_MODEL || env.EXPO_PUBLIC_XAI_QUALITY_MODEL || 'grok-imagine-image-quality';
const REPLICATE_MODEL = 'black-forest-labs/flux-schnell';
const REPLICATE_IMAGE_URL = `https://api.replicate.com/v1/models/${REPLICATE_MODEL}/predictions`;
const REPLICATE_KONTEXT_MODEL = 'black-forest-labs/flux-kontext-pro';
const REPLICATE_KONTEXT_URL = `https://api.replicate.com/v1/models/${REPLICATE_KONTEXT_MODEL}/predictions`;
const PROVIDER_PROMPT_CHAR_LIMIT = 4800;
const PRESERVED_PROMPT_LOCK_RE = /(?:WARDROBE_LOCK_START|IDENTITY_LOCK_START)\b.*?(?:WARDROBE_LOCK_END|IDENTITY_LOCK_END)\.?/gi;

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 75000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1200000) {
        req.destroy();
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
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

function providerSafeFashionPrompt(prompt) {
  return [
    prompt
      .replace(/\bpanties\b/gi, 'bikini bottoms')
      .replace(/\bpanty\b/gi, 'bikini bottom')
      .replace(/\bthongs\b/gi, 'narrow-back bikini bottoms')
      .replace(/\bthong\b/gi, 'narrow-back bikini bottom')
      .replace(/\bstring\s+bikini bottom\b/gi, 'string bikini bottom')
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

function compactProviderPrompt(prompt) {
  const clean = String(prompt || '').replace(/\s+/g, ' ').replace(/,\s*,/g, ',').trim();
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
  const headBudget = Math.min(3400, Math.floor(available * 0.72));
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

function mimeForFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return 'application/octet-stream';
}

function loadItemArtMap() {
  const appPath = path.join(ROOT, 'App.tsx');
  const app = fs.readFileSync(appPath, 'utf8');
  const map = new Map();
  const itemArtStart = app.indexOf('const ITEM_ART');
  const itemArtEnd = app.indexOf('};', itemArtStart);
  const block = itemArtStart >= 0 && itemArtEnd > itemArtStart
    ? app.slice(itemArtStart, itemArtEnd)
    : app;
  const re = /['"]([^'"]+)['"]\s*:\s*require\(['"]\.\/([^'"]+)['"]\)/g;
  let match;
  while ((match = re.exec(block))) {
    map.set(match[1], path.join(ROOT, match[2]));
  }
  return map;
}

const ITEM_ART_MAP = loadItemArtMap();

function referenceDataUri(referenceItemIds) {
  if (!Array.isArray(referenceItemIds)) return null;
  for (const id of referenceItemIds) {
    const filePath = ITEM_ART_MAP.get(id);
    if (!filePath || !fs.existsSync(filePath)) continue;
    const b64 = fs.readFileSync(filePath).toString('base64');
    return {
      id,
      uri: `data:${mimeForFile(filePath)};base64,${b64}`,
    };
  }
  return null;
}

function saveGeneratedB64(b64, provider) {
  try {
    fs.mkdirSync(GENERATED_DIR, { recursive: true });
    const safeProvider = String(provider || 'xai').replace(/[^a-z0-9-]/gi, '-').toLowerCase();
    const fileName = `${Date.now()}-${safeProvider}-${Math.random().toString(36).slice(2, 8)}.png`;
    const filePath = path.join(GENERATED_DIR, fileName);
    fs.writeFileSync(filePath, Buffer.from(b64, 'base64'));
    return `${PUBLIC_BASE_URL}/generated/${fileName}`;
  } catch (error) {
    console.log('[image-proxy] failed to persist generated image', error?.message || error);
    return null;
  }
}

function xaiResult(json, provider) {
  const item = Array.isArray(json.data) ? json.data[0] : null;
  if (item?.b64_json) {
    const persistedUri = saveGeneratedB64(item.b64_json, provider);
    return { ok: true, provider, uri: persistedUri || `data:image/png;base64,${item.b64_json}` };
  }
  if (item?.url) return { ok: true, provider, uri: item.url };
  return { ok: false, recoverable: true, reason: 'xAI returned no image data.' };
}

async function normalizeReferenceImageUri(uri) {
  if (typeof uri !== 'string' || !uri) return null;
  if (uri.startsWith('data:image/')) return uri;
  if (!/^https?:\/\//i.test(uri)) return null;
  try {
    const response = await fetchWithTimeout(uri, {}, 10000);
    if (!response.ok) return null;
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    if (!/^image\//i.test(contentType)) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length || buffer.length > 2_000_000) return null;
    return `data:${contentType.split(';')[0]};base64,${buffer.toString('base64')}`;
  } catch (error) {
    console.log('[image-proxy] failed to load doll reference', error?.message || error);
    return null;
  }
}

async function generateWithXai(prompt, dollReferenceImageUri, aspectRatio = '3:4', resolution = '1k', qualityMode = 'cheap') {
  if (!XAI_TOKEN) {
    return { ok: false, recoverable: true, reason: 'No xAI token configured.' };
  }

  const normalizedReferenceImageUri = await normalizeReferenceImageUri(dollReferenceImageUri);
  const useReference = typeof normalizedReferenceImageUri === 'string' && normalizedReferenceImageUri.startsWith('data:image/');
  const compactPrompt = compactProviderPrompt(prompt);
  const xaiModel = qualityMode === 'quality' ? XAI_QUALITY_MODEL : XAI_CHEAP_MODEL;
  if (compactPrompt.length !== prompt.length) {
    console.log('[image-proxy] prompt compacted', prompt.length, '->', compactPrompt.length);
  }
  const requestBody = (includeResolution = true) => JSON.stringify(useReference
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
        image: { type: 'image_url', url: normalizedReferenceImageUri },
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

  let response;
  try {
    response = await fetchWithTimeout(useReference ? XAI_IMAGE_EDIT_URL : XAI_IMAGE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${XAI_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: requestBody(true),
    }, resolution === '2k' ? 75000 : 60000);
  } catch (error) {
    return {
      ok: false,
      recoverable: true,
      reason: error?.name === 'AbortError'
        ? `xAI ${resolution} request timed out before returning an image.`
        : `xAI request failed before returning an image: ${error?.message || error}`,
    };
  }

  if (!response.ok) {
    let text = await response.text();
    if (useReference && resolution !== '1k' && /resolution|unsupported|unknown|unrecognized|extra/i.test(text)) {
      console.log('[image-proxy] xai edit rejected resolution; retrying without resolution');
      try {
        response = await fetchWithTimeout(XAI_IMAGE_EDIT_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${XAI_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: requestBody(false),
        }, 60000);
      } catch (error) {
        return {
          ok: false,
          recoverable: true,
          reason: error?.name === 'AbortError'
            ? 'xAI reference edit timed out while retrying without resolution.'
            : `xAI reference edit retry failed: ${error?.message || error}`,
        };
      }
      if (response.ok) return xaiResult(await response.json(), 'xai-edit-reference');
      text = await response.text();
    }
    const quotaBlocked = (response.status === 429 || response.status === 403) && /credits|spending limit|resource has been exhausted|used all available credits/i.test(text);
    return {
      ok: false,
      recoverable: quotaBlocked,
      reason: quotaBlocked
        ? 'xAI is rejecting requests because the account has exhausted credits or hit the monthly spend limit.'
        : `xAI API ${response.status}: ${text.slice(0, 300)}`,
    };
  }

  return xaiResult(await response.json(), useReference ? 'xai-edit-reference' : 'xai');
}

async function generateWithReplicate(prompt, aspectRatio = '3:4') {
  if (!REPLICATE_TOKEN) {
    return { ok: false, reason: 'No Replicate token configured.' };
  }

  const createBody = JSON.stringify({
    input: {
      prompt,
      go_fast: false,
      num_outputs: 1,
      aspect_ratio: aspectRatio,
      output_format: 'webp',
      output_quality: 90,
      num_inference_steps: 4,
    },
  });
  let create = await fetch(REPLICATE_IMAGE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=5',
    },
    body: createBody,
  });

  let createText = await create.text();
  if (create.status === 429) {
    const retryAfter = Number(JSON.parse(createText || '{}')?.retry_after || 10);
    await new Promise(resolve => setTimeout(resolve, Math.min(20, Math.max(3, retryAfter)) * 1000));
    create = await fetch(REPLICATE_IMAGE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=5',
      },
      body: createBody,
    });
    createText = await create.text();
  }
  let prediction;
  try {
    prediction = JSON.parse(createText);
  } catch {
    prediction = null;
  }

  if (!create.ok) {
    return { ok: false, reason: `Replicate API ${create.status}: ${createText.slice(0, 300)}` };
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (prediction?.status === 'succeeded') {
      const uri = imageUrlFromOutput(prediction.output);
      return uri
        ? { ok: true, provider: 'replicate', uri }
        : { ok: false, reason: 'Replicate finished but returned no image URL.' };
    }

    if (prediction?.status === 'failed' || prediction?.status === 'canceled') {
      return { ok: false, reason: `Replicate ${prediction.status}: ${JSON.stringify(prediction.error || {})}` };
    }

    if (!prediction?.urls?.get) {
      return { ok: false, reason: 'Replicate did not return a polling URL.' };
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
    const poll = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
    });
    const pollText = await poll.text();
    try {
      prediction = JSON.parse(pollText);
    } catch {
      return { ok: false, reason: `Replicate poll returned invalid JSON: ${pollText.slice(0, 120)}` };
    }
    if (!poll.ok) {
      return { ok: false, reason: `Replicate poll API ${poll.status}: ${pollText.slice(0, 300)}` };
    }
  }

  return { ok: false, reason: 'Replicate generation timed out while polling.' };
}

async function pollReplicate(prediction, maxAttempts = 24) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (prediction?.status === 'succeeded') {
      const uri = imageUrlFromOutput(prediction.output);
      return uri
        ? { ok: true, uri }
        : { ok: false, reason: 'Replicate finished but returned no image URL.' };
    }

    if (prediction?.status === 'failed' || prediction?.status === 'canceled') {
      return { ok: false, reason: `Replicate ${prediction.status}: ${JSON.stringify(prediction.error || {})}` };
    }

    if (!prediction?.urls?.get) {
      return { ok: false, reason: 'Replicate did not return a polling URL.' };
    }

    await new Promise(resolve => setTimeout(resolve, 1500));
    const poll = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${REPLICATE_TOKEN}` },
    });
    const pollText = await poll.text();
    try {
      prediction = JSON.parse(pollText);
    } catch {
      return { ok: false, reason: `Replicate poll returned invalid JSON: ${pollText.slice(0, 120)}` };
    }
    if (!poll.ok) {
      return { ok: false, reason: `Replicate poll API ${poll.status}: ${pollText.slice(0, 300)}` };
    }
  }

  return { ok: false, reason: 'Replicate generation timed out while polling.' };
}

async function generateWithKontext(prompt, reference, aspectRatio = '3:4') {
  if (!REPLICATE_TOKEN) {
    return { ok: false, reason: 'No Replicate token configured.' };
  }
  if (!reference?.uri) {
    return { ok: false, reason: 'No reference image available for selected clothing.' };
  }

  const kontextPrompt = [
    'Create a realistic full-body vertical fashion photo of adult Lucy wearing the selected outfit.',
    'Use the input image only as a garment reference: copy the clothing item cut, pattern, colors, lace, piping, bows, fabric, opacity, and trim as faithfully as possible.',
    'Do not copy the card layout, background, product-photo framing, text, or mannequin from the input image.',
    prompt,
  ].join(' ');

  const createBody = JSON.stringify({
    input: {
      prompt: kontextPrompt,
      input_image: reference.uri,
      aspect_ratio: aspectRatio,
      output_format: 'jpg',
      safety_tolerance: 2,
      prompt_upsampling: false,
    },
  });
  let create = await fetch(REPLICATE_KONTEXT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REPLICATE_TOKEN}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=5',
    },
    body: createBody,
  });

  let createText = await create.text();
  if (create.status === 429) {
    const retryAfter = Number(JSON.parse(createText || '{}')?.retry_after || 10);
    await new Promise(resolve => setTimeout(resolve, Math.min(20, Math.max(3, retryAfter)) * 1000));
    create = await fetch(REPLICATE_KONTEXT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REPLICATE_TOKEN}`,
        'Content-Type': 'application/json',
        Prefer: 'wait=5',
      },
      body: createBody,
    });
    createText = await create.text();
  }
  let prediction;
  try {
    prediction = JSON.parse(createText);
  } catch {
    prediction = null;
  }

  if (!create.ok) {
    return { ok: false, reason: `Replicate Kontext API ${create.status}: ${createText.slice(0, 300)}` };
  }

  const result = await pollReplicate(prediction, 60);
  return result.ok
    ? { ok: true, provider: 'replicate-kontext', uri: result.uri }
    : result;
}

async function handleGenerate(req, res) {
  const { prompt, referenceItemIds, dollReferenceImageUri, aspectRatio, resolution, qualityMode, providerMode } = await readJson(req);
  const safeAspectRatio = typeof aspectRatio === 'string' && /^(1:1|3:4|4:3|9:16|16:9)$/.test(aspectRatio)
    ? aspectRatio
    : '3:4';
  const safeResolution = typeof resolution === 'string' && /^(1k|2k)$/.test(resolution)
    ? resolution
    : '1k';
  const safeQualityMode = qualityMode === 'quality' ? 'quality' : 'cheap';
  const safeProviderMode = providerMode === 'replicate' || providerMode === 'xai' ? providerMode : 'auto';
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return send(res, 400, { error: 'Missing prompt.' });
  }

  console.log('[image-proxy] generate', safeAspectRatio, safeResolution, safeQualityMode, safeProviderMode, prompt.slice(0, 100));
  const fallbackPrompt = compactProviderPrompt(providerSafeFashionPrompt(prompt));

  if (safeProviderMode === 'replicate') {
    const reference = referenceDataUri(referenceItemIds);
    if (reference) {
      console.log('[image-proxy] trying kontext reference', reference.id);
      const kontext = await generateWithKontext(fallbackPrompt, reference, safeAspectRatio);
      if (kontext.ok) return send(res, 200, kontext);
      console.log('[image-proxy] kontext failed', kontext.reason);
    }

    const replicate = await generateWithReplicate(fallbackPrompt, safeAspectRatio);
    if (replicate.ok) return send(res, 200, replicate);
    console.log('[image-proxy] replicate failed', replicate.reason);
    return send(res, 502, { error: replicate.reason, provider: 'replicate' });
  }

  const xai = await generateWithXai(prompt, dollReferenceImageUri, safeAspectRatio, safeResolution, safeQualityMode);
  if (xai.ok) return send(res, 200, xai);
  console.log('[image-proxy] xai failed', xai.reason);

  if (!xai.recoverable) return send(res, 502, { error: xai.reason, provider: 'xai' });

  const reference = referenceDataUri(referenceItemIds);
  if (reference) {
    console.log('[image-proxy] trying kontext reference', reference.id);
    const kontext = await generateWithKontext(fallbackPrompt, reference, safeAspectRatio);
    if (kontext.ok) return send(res, 200, kontext);
    console.log('[image-proxy] kontext failed', kontext.reason);
    if (/sensitive|nsfw|e005|safety/i.test(kontext.reason)) {
      return send(res, 502, {
        error: [
          xai.reason,
          'Replicate blocked the selected catalog reference image for a try-on, so I stopped instead of returning a mismatched outfit.',
          'For exact bra/panty try-ons, restore xAI/Grok credits or use a LoRA/reference provider that allows this fashion category.',
        ].join(' '),
        provider: 'reference-blocked',
      });
    }
  }

  const replicate = await generateWithReplicate(fallbackPrompt, safeAspectRatio);
  if (replicate.ok) return send(res, 200, replicate);
  console.log('[image-proxy] replicate failed', replicate.reason);

  return send(res, 502, {
    error: `${xai.reason} Replicate fallback also failed: ${replicate.reason}`,
    provider: 'fallback',
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 200, {});
    if (req.method === 'GET' && req.url === '/health') {
      return send(res, 200, {
        ok: true,
        xaiConfigured: Boolean(XAI_TOKEN),
        replicateConfigured: Boolean(REPLICATE_TOKEN),
      });
    }
    if (req.method === 'GET' && req.url?.startsWith('/generated/')) {
      const rawName = decodeURIComponent(req.url.split('?')[0].replace('/generated/', ''));
      const fileName = path.basename(rawName);
      if (!/^[a-z0-9_.-]+$/i.test(fileName)) return send(res, 400, { error: 'Invalid generated image path.' });
      const filePath = path.join(GENERATED_DIR, fileName);
      if (!fs.existsSync(filePath)) return send(res, 404, { error: 'Generated image not found.' });
      res.writeHead(200, {
        'Content-Type': mimeForFile(filePath),
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      return fs.createReadStream(filePath).pipe(res);
    }
    if (req.method === 'POST' && req.url === '/generate') return await handleGenerate(req, res);
    return send(res, 404, { error: 'Not found.' });
  } catch (error) {
    console.error('[image-proxy] error', error);
    return send(res, 500, { error: error?.message || 'Image proxy error.' });
  }
});

server.listen(PORT, () => {
  console.log(`[image-proxy] listening on http://localhost:${PORT}`);
  console.log(`[image-proxy] xAI=${Boolean(XAI_TOKEN)} Replicate=${Boolean(REPLICATE_TOKEN)}`);
});
