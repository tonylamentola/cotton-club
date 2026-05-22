#!/usr/bin/env node
const http = require('http');
const { URL } = require('url');

const PORT = Number(process.env.EXPO_CF_PROXY_PORT || 8107);
const UPSTREAM_PORT = Number(process.env.EXPO_UPSTREAM_PORT || 8105);

function rewriteText(text, publicHost) {
  if (!publicHost) return text;
  const host = publicHost.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return text
    .replaceAll(`${host}:${UPSTREAM_PORT}`, host)
    .replaceAll(`https://${host}:${UPSTREAM_PORT}`, `https://${host}`)
    .replaceAll(`http://${host}:${UPSTREAM_PORT}`, `https://${host}`)
    .replaceAll(`exp://${host}:${UPSTREAM_PORT}`, `exp://${host}`)
    .replaceAll(`127.0.0.1:${UPSTREAM_PORT}`, host)
    .replaceAll(`localhost:${UPSTREAM_PORT}`, host);
}

const server = http.createServer((req, res) => {
  const publicHost = req.headers['x-forwarded-host'] || req.headers.host || '';
  const upstreamUrl = new URL(req.url || '/', `http://127.0.0.1:${UPSTREAM_PORT}`);
  const proxyReq = http.request(upstreamUrl, {
    method: req.method,
    headers: {
      ...req.headers,
      host: publicHost || `127.0.0.1:${UPSTREAM_PORT}`,
      'x-forwarded-host': publicHost,
      'x-forwarded-proto': 'https',
    },
  }, proxyRes => {
    const contentType = String(proxyRes.headers['content-type'] || '');
    const shouldRewrite = /json|text|plain/i.test(contentType) || /\.(exp)(\?|$)/.test(req.url || '');
    if (!shouldRewrite) {
      res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
      proxyRes.pipe(res);
      return;
    }

    const chunks = [];
    proxyRes.on('data', chunk => chunks.push(chunk));
    proxyRes.on('end', () => {
      const body = Buffer.concat(chunks);
      const responseBody = Buffer.from(rewriteText(body.toString('utf8'), publicHost), 'utf8');
      const headers = { ...proxyRes.headers, 'content-length': String(responseBody.length) };
      delete headers['content-encoding'];
      res.writeHead(proxyRes.statusCode || 200, headers);
      res.end(responseBody);
    });
  });
  proxyReq.on('error', error => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(`Expo Cloudflare proxy error: ${error.message}`);
  });
  req.pipe(proxyReq);
});

server.listen(PORT, () => {
  console.log(`[expo-cf-proxy] listening on http://localhost:${PORT} -> http://localhost:${UPSTREAM_PORT}`);
});
