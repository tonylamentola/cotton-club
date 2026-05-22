#!/usr/bin/env node
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EXPO_DIR = path.join(ROOT, '.expo');
const EXPO_PORT = Number(process.env.EXPO_RECOVERY_PORT || 8105);
const PROXY_PORT = Number(process.env.IMAGE_PROXY_PORT || 8098);
const STARTED_AT = new Date().toISOString().replace(/[:.]/g, '-');
const EXPO_LOG = path.join(EXPO_DIR, `recovery-expo-${EXPO_PORT}-${STARTED_AT}.log`);
const PROXY_LOG = path.join(EXPO_DIR, `recovery-image-proxy-${PROXY_PORT}-${STARTED_AT}.log`);
const CLOUDFLARED_LOG = path.join(EXPO_DIR, `recovery-cloudflared-${PROXY_PORT}-${STARTED_AT}.log`);
const STATE_FILE = path.join(EXPO_DIR, 'recovery-latest.json');
const NGROK_CONFIG = path.join(process.env.HOME || '', '.expo', 'ngrok.yml');
const WAIT_MS = Number(process.env.EXPO_RECOVERY_WAIT_MS || 120000);

fs.mkdirSync(EXPO_DIR, { recursive: true });

function log(message) {
  console.log(`[recover] ${message}`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function requestJson(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const req = client.get(url, { timeout: timeoutMs }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        body += chunk;
      });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`${url} returned HTTP ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`${url} did not return JSON: ${error.message}`));
        }
      });
    });
    req.on('timeout', () => {
      req.destroy(new Error(`${url} timed out`));
    });
    req.on('error', reject);
  });
}

function requestJsonWithHeaders(url, headers = {}, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const req = client.get(url, { timeout: timeoutMs, headers }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => {
        body += chunk;
      });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`${url} returned HTTP ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`${url} did not return JSON: ${error.message}`));
        }
      });
    });
    req.on('timeout', () => {
      req.destroy(new Error(`${url} timed out`));
    });
    req.on('error', reject);
  });
}

function requestHeadOk(url, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const req = client.request(url, { method: 'HEAD', timeout: timeoutMs }, res => {
      res.resume();
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve(res.statusCode);
      } else {
        reject(new Error(`${url} returned HTTP ${res.statusCode}`));
      }
    });
    req.on('timeout', () => {
      req.destroy(new Error(`${url} timed out`));
    });
    req.on('error', reject);
    req.end();
  });
}

function commandExists(command) {
  return spawnSync('sh', ['-lc', `command -v ${command}`], { stdio: 'ignore' }).status === 0;
}

function shellLines(command) {
  const result = spawnSync('sh', ['-lc', command], { encoding: 'utf8' });
  return result.stdout.split('\n').map(line => line.trim()).filter(Boolean);
}

function killPid(pid, reason) {
  if (!pid || pid === process.pid) return;
  try {
    process.kill(pid, 'SIGTERM');
    log(`stopped pid ${pid} (${reason})`);
  } catch {}
}

function killStaleProcesses() {
  const ports = [EXPO_PORT, PROXY_PORT];
  for (const port of ports) {
    for (const pidText of shellLines(`lsof -ti tcp:${port} 2>/dev/null`)) {
      killPid(Number(pidText), `port ${port}`);
    }
  }

  const ps = shellLines('ps -axo pid=,command=');
  for (const line of ps) {
    const match = line.match(/^(\d+)\s+(.*)$/);
    if (!match) continue;
    const pid = Number(match[1]);
    const command = match[2];
    const isRecoveryTarget =
      command.includes(`expo start --tunnel --port ${EXPO_PORT}`) ||
      command.includes(`${ROOT}/node_modules/.bin/expo start --tunnel --port ${EXPO_PORT}`) ||
      command.includes('scripts/image-proxy.js') ||
      command.includes(`cloudflared tunnel --url http://localhost:${PROXY_PORT}`) ||
      command.includes('@expo/ngrok');
    if (isRecoveryTarget && !command.includes('recover-expo-tunnel.js')) {
      killPid(pid, 'stale recovery process');
    }
  }
}

function removeGeneratedNgrokConfig() {
  if (!NGROK_CONFIG || !fs.existsSync(NGROK_CONFIG)) return;
  try {
    fs.unlinkSync(NGROK_CONFIG);
    log(`removed generated ngrok config ${NGROK_CONFIG}`);
  } catch (error) {
    log(`could not remove generated ngrok config: ${error.message}`);
  }
}

function openLog(filePath) {
  return fs.openSync(filePath, 'a');
}

function startDetached(command, args, env, logFile) {
  const fd = openLog(logFile);
  const child = spawn(command, args, {
    cwd: ROOT,
    detached: true,
    env: { ...process.env, ...env },
    stdio: ['ignore', fd, fd],
  });
  child.unref();
  fs.closeSync(fd);
  return child.pid;
}

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

function extractTryCloudflareUrl(text) {
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  return match ? match[0] : null;
}

function extractExpoUrl(text) {
  const expMatch = text.match(/exp:\/\/[a-z0-9.-]+\.exp\.direct/gi);
  if (expMatch?.length) return expMatch[expMatch.length - 1];
  const hostMatch = text.match(/[a-z0-9-]+\.exp\.direct/gi);
  if (hostMatch?.length) return `exp://${hostMatch[hostMatch.length - 1]}`;
  return null;
}

async function expoUrlFromNgrokApi() {
  try {
    const data = await requestJson('http://127.0.0.1:4040/api/tunnels', 3000);
    const tunnel = data?.tunnels?.find(item => (
      item?.proto === 'https' &&
      typeof item.public_url === 'string' &&
      item.public_url.includes(`-${EXPO_PORT}.exp.direct`)
    ));
    if (!tunnel) return null;
    return tunnel.public_url.replace(/^https:\/\//, 'exp://');
  } catch {
    return null;
  }
}

async function waitForCloudflaredUrl() {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    const url = extractTryCloudflareUrl(readFile(CLOUDFLARED_LOG));
    if (url) return url;
    await sleep(1000);
  }
  throw new Error(`cloudflared did not print a trycloudflare URL. See ${CLOUDFLARED_LOG}`);
}

async function waitForProxyHealth(publicBaseUrl) {
  const localUrl = `http://localhost:${PROXY_PORT}/health`;
  const deadline = Date.now() + WAIT_MS;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const health = await requestJson(localUrl);
      if (!health.ok) throw new Error(`${localUrl} returned ok=false`);
      return;
    } catch (error) {
      lastError = error;
      await sleep(1200);
    }
  }
  throw new Error(`image proxy health check failed: ${lastError?.message || 'unknown error'}`);
}

async function checkPublicProxyHealth(publicBaseUrl) {
  if (!publicBaseUrl) return { ok: false, error: 'no public URL' };
  const deadline = Date.now() + 30000;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const health = await requestJson(`${publicBaseUrl}/health`);
      if (!health.ok) throw new Error(`${publicBaseUrl}/health returned ok=false`);
      return { ok: true };
    } catch (error) {
      lastError = error;
      await sleep(2500);
    }
  }
  return { ok: false, error: lastError?.message || 'unknown error' };
}

async function waitForExpoUrl() {
  const deadline = Date.now() + WAIT_MS;
  let lastSize = 0;
  while (Date.now() < deadline) {
    const text = readFile(EXPO_LOG);
    if (/CommandError|TypeError|ERR_NGROK|ngrok.*failed/i.test(text)) {
      throw new Error(`Expo tunnel failed. See ${EXPO_LOG}`);
    }
    const url = extractExpoUrl(text) || await expoUrlFromNgrokApi();
    if (url) return url;
    if (text.length !== lastSize) lastSize = text.length;
    await sleep(1500);
  }
  throw new Error(`Expo did not print an exp.direct URL. See ${EXPO_LOG}`);
}

async function verifyExpo(expoUrl) {
  const host = expoUrl.replace(/^exp:\/\//, '');
  const manifestUrl = `https://${host}/index.exp`;
  const manifest = await requestJsonWithHeaders(manifestUrl, {
    Accept: 'application/expo+json,application/json',
    'expo-platform': 'ios',
  }, 15000);
  const bundleUrl = manifest?.launchAsset?.url;
  if (!bundleUrl) throw new Error(`Manifest did not include a launchAsset URL: ${manifestUrl}`);
  await requestHeadOk(bundleUrl);
  return { manifestUrl, bundleUrl };
}

async function main() {
  log(`recovering Cotton Club Expo tunnel on port ${EXPO_PORT}`);
  killStaleProcesses();
  removeGeneratedNgrokConfig();
  await sleep(1200);

  if (!commandExists('cloudflared')) {
    throw new Error('cloudflared is not installed or not on PATH');
  }

  const cloudflaredPid = startDetached(
    'cloudflared',
    ['tunnel', '--url', `http://localhost:${PROXY_PORT}`, '--no-autoupdate'],
    {},
    CLOUDFLARED_LOG,
  );
  log(`started cloudflared pid ${cloudflaredPid}`);

  const publicProxyBaseUrl = await waitForCloudflaredUrl();
  log(`image proxy public URL: ${publicProxyBaseUrl}`);

  const proxyPid = startDetached(
    'npm',
    ['run', 'image-proxy'],
    {
      IMAGE_PROXY_PORT: String(PROXY_PORT),
      IMAGE_PROXY_PUBLIC_BASE_URL: publicProxyBaseUrl,
      EXPO_PUBLIC_IMAGE_PROXY_URL: `${publicProxyBaseUrl}/generate`,
    },
    PROXY_LOG,
  );
  log(`started image proxy pid ${proxyPid}`);
  await waitForProxyHealth(publicProxyBaseUrl);
  log('local image proxy health check passed');
  const publicProxyHealth = await checkPublicProxyHealth(publicProxyBaseUrl);
  if (publicProxyHealth.ok) {
    log('public image proxy health check passed');
  } else {
    log(`public image proxy health is not ready yet: ${publicProxyHealth.error}`);
    log('continuing with the public URL in Expo env; rerun recover if phone image generation cannot reach it');
  }

  const expoPid = startDetached(
    'npm',
    ['exec', 'expo', 'start', '--', '--tunnel', '--port', String(EXPO_PORT), '--clear'],
    {
      EXPO_PUBLIC_IMAGE_PROXY_URL: `${publicProxyBaseUrl}/generate`,
      IMAGE_PROXY_PUBLIC_BASE_URL: publicProxyBaseUrl,
    },
    EXPO_LOG,
  );
  log(`started Expo pid ${expoPid}`);

  const expoUrl = await waitForExpoUrl();
  const verification = await verifyExpo(expoUrl);
  log(`Expo Go URL: ${expoUrl}`);
  log(`manifest OK: ${verification.manifestUrl}`);
  log('bundle OK');

  fs.writeFileSync(STATE_FILE, JSON.stringify({
    recoveredAt: new Date().toISOString(),
    expoUrl,
    manifestUrl: verification.manifestUrl,
    bundleUrl: verification.bundleUrl,
    imageProxyGenerateUrl: `${publicProxyBaseUrl}/generate`,
    imageProxyHealthUrl: `${publicProxyBaseUrl}/health`,
    imageProxyPublicHealthOk: publicProxyHealth.ok,
    pids: { cloudflared: cloudflaredPid, imageProxy: proxyPid, expo: expoPid },
    logs: { cloudflared: CLOUDFLARED_LOG, imageProxy: PROXY_LOG, expo: EXPO_LOG },
  }, null, 2) + '\n');

  console.log('');
  console.log(expoUrl);
}

main().catch(error => {
  console.error(`[recover] failed: ${error.message}`);
  process.exit(1);
});
