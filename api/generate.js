// This endpoint must remain behind Vercel Authentication (All Deployments).
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.XAI_API_KEY || process.env.Codex;
  if (!key) return res.status(503).json({ error: 'No image provider is configured.' });
  if (req.method === 'GET') {
    try {
      const check = await fetch('https://api.x.ai/v1/models', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
      return res.status(check.ok ? 200 : 503).json({ ready: check.ok, provider: 'xai', providerStatus: check.status });
    } catch { return res.status(503).json({ ready: false, provider: 'xai' }); }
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
    prompt: reference ? `Use the provided photo as the identity reference for the same fictional adult woman. Preserve her face, hair, and proportions. Follow the requested commercial catalog outfit, pose and background exactly. ${prompt}` : prompt,
    resolution: '1k', n: 1, response_format: 'b64_json',
    ...(reference ? { image: { type: 'image_url', url: reference } } : { aspect_ratio: ['3:4', '4:3', '1:1', '2:3', '3:2'].includes(body.aspectRatio) ? body.aspectRatio : '3:4' }),
  };
  try {
    const response = await fetch(`https://api.x.ai/v1/images/${reference ? 'edits' : 'generations'}`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(request), signal: AbortSignal.timeout(80000),
    });
    if (!response.ok) {
      const details = await response.json().catch(() => ({}));
      const providerMessage = String(details.error?.message || details.error || details.message || '').replaceAll(key, '[redacted]').slice(0,350);
      console.warn('Grok rejected request', JSON.stringify({ status: response.status, message: providerMessage, promptLength: request.prompt.length, reference: !!reference }));
      const error = /content moderation/i.test(providerMessage)
        ? 'Grok declined this catalog photo. Try a more neutral pose or different garment description. No automatic retry was made.'
        : response.status === 401 ? 'Grok rejected the API key. Check the saved xAI key.'
        : [402, 403, 429].includes(response.status) ? 'Grok could not accept this request. Check your xAI credits, spending limit, or try again later.'
        : 'Grok could not generate this photo. Try a different outfit description.';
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
