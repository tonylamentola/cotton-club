// This endpoint must remain behind Vercel Authentication (All Deployments).
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const replicateToken = process.env.REPLICATE_TOKEN;
  const key = process.env.XAI_API_KEY || process.env.Codex;
  if (!key && !replicateToken) return res.status(503).json({ error: 'No image provider is configured.' });
  if (req.method === 'GET') {
    if (replicateToken) return res.status(200).json({ ready: true, provider: 'replicate-flux' });
    try {
      const check = await fetch('https://api.x.ai/v1/models', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
      return res.status(check.ok ? 200 : 503).json({ ready: check.ok, providerStatus: check.status });
    } catch { return res.status(503).json({ ready: false }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch { return res.status(400).json({ error: 'Invalid request.' }); }
  const { prompt, qualityMode, dollReferenceImageUri } = body || {};
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 20000) return res.status(400).json({ error: 'A valid outfit description is required.' });
  let reference = dollReferenceImageUri;
  if (reference) {
    if (typeof reference !== 'string' || reference.length > 3000000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(reference)) {
      return res.status(400).json({ error: 'The reference photo could not be loaded. Select the model again and retry.' });
    }
  }
  const request = {
    model: qualityMode === 'quality' ? 'grok-imagine-image-quality' : 'grok-imagine-image',
    prompt: reference ? `Use the provided photo as the identity reference for the same adult woman. Preserve her identity; follow the requested outfit, pose and background. ${prompt}` : prompt,
    resolution: '1k', n: 1, response_format: 'b64_json',
    ...(reference ? { image: { type: 'image_url', url: reference } } : { aspect_ratio: ['3:4', '4:3', '1:1', '2:3', '3:2'].includes(body.aspectRatio) ? body.aspectRatio : '3:4' }),
  };
  async function generateWithKontext() {
    if (!replicateToken || !reference) return null;
    const create = await fetch('https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${replicateToken}`, 'Content-Type': 'application/json', Prefer: 'wait=5' },
      body: JSON.stringify({ input: {
        prompt: `NON-EXPLICIT ADULT FASHION CATALOG EDIT. Preserve only the adult woman's identity, face, hair, body proportions, camera framing, and background from the reference. The clothing currently visible in the reference is NOT selected and MUST be completely removed and replaced. Follow the exact selected wardrobe lock below; every listed garment is mandatory, and no unlisted garment may remain. Do not copy the reference shirt, tank top, pants, colors, or accessories. Keep garments opaque and fully covering intimate areas. Neutral standing catalog pose. SELECTED WARDROBE: ${prompt}`,
        input_image: reference,
        aspect_ratio: '3:4',
        output_format: 'jpg',
        safety_tolerance: 2,
        prompt_upsampling: false,
      } }),
      signal: AbortSignal.timeout(80000),
    });
    if (!create.ok) return null;
    const prediction = await create.json();
    let result = prediction;
    for (let i = 0; i < 60 && result.status !== 'succeeded' && result.status !== 'failed' && result.status !== 'canceled'; i += 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const poll = await fetch(prediction.urls?.get, { headers: { Authorization: `Bearer ${replicateToken}` }, signal: AbortSignal.timeout(10000) });
      if (!poll.ok) return null;
      result = await poll.json();
    }
    const uri = Array.isArray(result.output) ? result.output[0] : result.output;
    return result.status === 'succeeded' && typeof uri === 'string' ? uri : null;
  }
  async function generateWithFluxText() {
    if (!replicateToken) return null;
    const create = await fetch('https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions', {
      method: 'POST', headers: { Authorization: `Bearer ${replicateToken}`, 'Content-Type': 'application/json', Prefer: 'wait=5' },
      body: JSON.stringify({ input: { prompt: `Non-explicit adult fashion catalog photo. Opaque garments, neutral pose, full outfit visible. ${prompt}`, aspect_ratio: body.aspectRatio === '4:3' ? '4:3' : '3:4', output_format: 'jpg', num_outputs: 1 } }),
      signal: AbortSignal.timeout(80000),
    });
    if (!create.ok) return null;
    const prediction = await create.json(); let result = prediction;
    for (let i = 0; i < 60 && !['succeeded','failed','canceled'].includes(result.status); i += 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const poll = await fetch(prediction.urls?.get, { headers: { Authorization: `Bearer ${replicateToken}` }, signal: AbortSignal.timeout(10000) });
      if (!poll.ok) return null; result = await poll.json();
    }
    const uri = Array.isArray(result.output) ? result.output[0] : result.output;
    return result.status === 'succeeded' && typeof uri === 'string' ? uri : null;
  }
  if (replicateToken) {
    // Use text-to-image for every Photo Shoot. Kontext edits tend to preserve
    // the reference photo's original clothing even when the selected wardrobe
    // is explicit; the prompt already carries the saved muse identity details.
    const fluxUri = await generateWithFluxText();
    if (fluxUri) return res.status(200).json({ uri: fluxUri, provider: 'replicate-flux' });
    return res.status(502).json({ error: 'FLUX could not generate this photo. No Grok fallback is enabled.' });
  }
  try {
    const response = await fetch(`https://api.x.ai/v1/images/${reference ? 'edits' : 'generations'}`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(request), signal: AbortSignal.timeout(80000),
    });
    if (!response.ok) {
      const details = await response.json().catch(() => ({}));
      const providerMessage = String(details.error?.message || details.error || details.message || '').replaceAll(key, '[redacted]').slice(0,350);
      console.warn('Grok rejected request', JSON.stringify({ status: response.status, message: providerMessage, promptLength: request.prompt.length, reference: !!reference }));
      const error = /content moderation/i.test(providerMessage) ? 'Grok declined this photo under its content rules. Choose a different, fully clothed outfit and try again.'
        : response.status === 401 ? 'Grok rejected the API key. Check the saved xAI key.'
        : [402, 403, 429].includes(response.status) ? 'Grok could not accept this request. Check your xAI credits, spending limit, or try again later.'
        : 'Grok could not generate this photo. Try a different outfit description.';
      if (/content moderation/i.test(providerMessage) && replicateToken && reference) {
        const fallbackUri = await generateWithKontext();
        if (fallbackUri) return res.status(200).json({ uri: fallbackUri, provider: 'replicate-kontext' });
      }
      return res.status(response.status === 429 ? 429 : 502).json({ error, providerStatus: response.status });
    }
    const data = await response.json();
    const item = data.data?.[0];
    if (!item?.b64_json) return res.status(502).json({ error: 'Grok returned no image. No automatic retry was made.' });
    return res.status(200).json({ uri: `data:image/jpeg;base64,${item.b64_json}`, provider: 'xai', cost: data.usage?.cost_in_usd_ticks });
  } catch {
    return res.status(504).json({ error: 'The photo request timed out. No automatic retry was made; check before trying again.' });
  }
};
