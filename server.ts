import express from 'express';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ANDROID_ROOT = path.resolve(__dirname, 'android-app');
const TARGET_HOST = 'markoking.free.nf';
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

let cachedTestCookie = '';
let cookieFetchedAt = 0;

function httpsRequest(
  targetPath: string,
  method: string,
  headers: Record<string, string>,
  bodyBuffer?: Buffer
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: TARGET_HOST,
        port: 443,
        path: targetPath,
        method,
        headers: {
          Host: TARGET_HOST,
          'User-Agent': MOBILE_UA,
          ...headers,
        },
        timeout: 12000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode || 200,
            headers: res.headers,
            body: Buffer.concat(chunks),
          })
        );
      }
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Upstream request timeout')));
    if (bodyBuffer && bodyBuffer.length > 0) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

async function getValidTestCookie(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedTestCookie && Date.now() - cookieFetchedAt < 1000 * 60 * 30) {
    return cachedTestCookie;
  }

  const landing = await httpsRequest('/', 'GET', {});
  const html = landing.body.toString('utf8');
  const match = html.match(
    /var a=toNumbers\("([^"]+)"\),b=toNumbers\("([^"]+)"\),c=toNumbers\("([^"]+)"\)/
  );

  if (!match) {
    return cachedTestCookie;
  }

  const aesRes = await httpsRequest('/aes.js', 'GET', {});
  const context: { slowAES: { decrypt: (c: number[], mode: number, a: number[], b: number[]) => number[] } | null } = {
    slowAES: null,
  };
  vm.createContext(context);
  vm.runInContext(aesRes.body.toString('utf8'), context);

  if (!context.slowAES) {
    return cachedTestCookie;
  }

  const toNumbers = (hex: string): number[] => (hex.match(/../g) || []).map((h) => parseInt(h, 16));
  const toHex = (bytes: number[]): string =>
    bytes.map((b) => (b < 16 ? '0' : '') + b.toString(16)).join('').toLowerCase();

  const decrypted = context.slowAES.decrypt(
    toNumbers(match[3]),
    2,
    toNumbers(match[1]),
    toNumbers(match[2])
  );
  cachedTestCookie = `__test=${toHex(decrypted)}`;
  cookieFetchedAt = Date.now();
  return cachedTestCookie;
}

interface AndroidSourceFile {
  path: string;
  category: string;
  language: string;
  size: number;
  content: string;
}

function collectAndroidFiles(): AndroidSourceFile[] {
  const results: AndroidSourceFile[] = [];
  const textExtensions = new Set(['.kt', '.xml', '.kts', '.properties', '.pro', '.yml', '.md', '.json']);

  function walk(dir: string) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (!textExtensions.has(ext)) continue;
        const rel = path.relative(ANDROID_ROOT, fullPath).replace(/\\/g, '/');
        const content = fs.readFileSync(fullPath, 'utf8');
        let category = 'Configuration';
        if (rel.endsWith('.kt')) category = 'Kotlin Source';
        else if (rel.endsWith('AndroidManifest.xml')) category = 'Manifest';
        else if (rel.includes('/res/layout/')) category = 'Layouts';
        else if (rel.includes('/res/')) category = 'Resources';
        else if (rel.includes('.github/')) category = 'CI / APK Build';

        let language = 'text';
        if (ext === '.kt' || ext === '.kts') language = 'kotlin';
        else if (ext === '.xml') language = 'xml';
        else if (ext === '.yml') language = 'yaml';
        else if (ext === '.md') language = 'markdown';
        else if (ext === '.properties' || ext === '.pro') language = 'properties';

        results.push({
          path: rel,
          category,
          language,
          size: Buffer.byteLength(content, 'utf8'),
          content,
        });
      }
    }
  }

  walk(ANDROID_ROOT);
  return results;
}

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/android-files', (_req, res) => {
    try {
      const files = collectAndroidFiles();
      const zipPath = path.resolve(__dirname, 'public/marko-king-android-project.zip');
      const zipSize = fs.existsSync(zipPath) ? fs.statSync(zipPath).size : 0;
      res.json({
        appName: 'MarkoKING Live Tv',
        packageId: 'com.markoking.livetv',
        targetUrl: 'https://markoking.free.nf/',
        compileSdk: 35,
        minSdk: 24,
        zipDownloadUrl: '/marko-king-android-project.zip',
        zipSizeBytes: zipSize,
        files,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  async function fetchUpstreamApi(apiPath: string, method = 'GET', formBody?: Record<string, string>) {
    let cookie = await getValidTestCookie();
    const headers: Record<string, string> = {
      Cookie: cookie,
      Referer: `https://${TARGET_HOST}/`,
      Origin: `https://${TARGET_HOST}`,
    };
    let bodyBuf: Buffer | undefined;
    if (method === 'POST' && formBody) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      bodyBuf = Buffer.from(new URLSearchParams(formBody).toString(), 'utf8');
    }
    let upstream = await httpsRequest(apiPath, method, headers, bodyBuf);
    if (upstream.body.slice(0, 600).toString('utf8').includes('slowAES.decrypt')) {
      cookie = await getValidTestCookie(true);
      headers.Cookie = cookie;
      upstream = await httpsRequest(apiPath, method, headers, bodyBuf);
    }
    return upstream.body.toString('utf8');
  }

  app.get('/api/marko-tv/bootstrap', async (_req, res) => {
    try {
      const [channelsRaw, versionRaw, usersRaw] = await Promise.all([
        fetchUpstreamApi('/api.php?action=get_channels'),
        fetchUpstreamApi('/api.php?action=check_version'),
        fetchUpstreamApi('/api.php'),
      ]);
      const parsedChannels = JSON.parse(channelsRaw || '[]') as Array<{ hidden?: boolean }>;
      const visibleChannels = Array.isArray(parsedChannels)
        ? parsedChannels.filter((c) => !c.hidden)
        : [];
      const parsedVersion = JSON.parse(versionRaw || '{}') as {
        version?: string;
        ticker_text?: string;
        app_version?: string;
        apk_url?: string;
        update_url?: string;
        download_url?: string;
        message?: string;
        force_update?: boolean;
      };
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        channels: visibleChannels,
        version: parsedVersion.version || '7.1',
        tickerText: parsedVersion.ticker_text || '',
        versionInfo: parsedVersion,
        totalUsers: (JSON.parse(usersRaw || '{}') as { total_users?: number }).total_users || 0,
      });
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/marko-tv/ip-status', async (req, res) => {
    try {
      const device = String(req.query.device || 'Android Mobile');
      const raw = await fetchUpstreamApi(
        `/api.php?action=get_ip&device=${encodeURIComponent(device)}&_t=${Date.now()}`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/json').send(raw || '{"has_account":false,"blocked":false}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/marko-tv/register', express.json(), async (req, res) => {
    try {
      const {
        username = '',
        userid = '',
        wa = '',
        device = 'Android Mobile',
        network = 'jazz_tv',
      } = req.body || {};
      const raw = await fetchUpstreamApi('/api.php', 'POST', {
        action: 'register_user',
        username: String(username),
        userid: String(userid),
        wa: String(wa),
        device: String(device),
        network: String(network),
      });
      res.type('application/json').send(raw || '{}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/marko-tv/heartbeat', express.json(), async (req, res) => {
    try {
      const {
        userid = '',
        channel_id = '',
        channel_name = 'Idle',
        watch_seconds = 0,
        network = 'jazz_tv',
        device = 'Android Mobile',
        favorites = [],
      } = req.body || {};
      const raw = await fetchUpstreamApi(`/api.php?_t=${Date.now()}`, 'POST', {
        action: 'heartbeat',
        userid: String(userid),
        channel_id: String(channel_id),
        channel_name: String(channel_name),
        watch_seconds: String(watch_seconds),
        network: String(network),
        device: String(device),
        favorites: Array.isArray(favorites) ? JSON.stringify(favorites) : String(favorites || '[]'),
      });
      res.type('application/json').send(raw || '{"blocked":false}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/marko-tv/ack-warning', express.json(), async (req, res) => {
    try {
      const { userid = '' } = req.body || {};
      const raw = await fetchUpstreamApi('/api.php', 'POST', {
        action: 'ack_warning',
        userid: String(userid),
      });
      res.type('application/json').send(raw || '{"success":true}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/marko-tv/popups', async (req, res) => {
    try {
      const userId = String(req.query.userid || '000000');
      const raw = await fetchUpstreamApi(`/api.php?action=check_popups&userid=${encodeURIComponent(userId)}`);
      res.type('application/json').send(raw || '{"popups":[]}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.get('/api/marko-tv/chat', async (req, res) => {
    try {
      const userId = String(req.query.userid || '000000');
      const raw = await fetchUpstreamApi(`/api.php?action=get_chat&userid=${encodeURIComponent(userId)}`);
      res.type('application/json').send(raw || '{"chats":[]}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/marko-tv/chat', express.json(), async (req, res) => {
    try {
      const { username = 'Guest', userid = '000000', wa = '', msg = '' } = req.body || {};
      const raw = await fetchUpstreamApi('/api.php', 'POST', {
        action: 'send_chat',
        username: String(username),
        userid: String(userid),
        wa: String(wa),
        msg: String(msg),
      });
      res.type('application/json').send(raw || '{"status":"ok"}');
    } catch (err) {
      res.status(502).json({ error: (err as Error).message });
    }
  });

  app.post('/api/marko-tv/check-channels', express.json({ limit: '512kb' }), async (req, res) => {
    try {
      const items = Array.isArray(req.body?.channels) ? req.body.channels.slice(0, 120) : [];
      const statuses: Record<string, 'online' | 'offline' | 'geo_blocked'> = {};

      async function probeOne(item: { key?: string; urls?: string[] }) {
        const key = String(item?.key || '');
        if (!key) return;
        const urls = Array.isArray(item?.urls) ? item.urls.slice(0, 3) : [];
        let sawGeo403 = false;
        for (const rawUrl of urls) {
          if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) continue;
          try {
            const getRes = await fetch(rawUrl, {
              method: 'GET',
              headers: {
                'User-Agent': MOBILE_UA,
                Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, */*',
              },
              signal: AbortSignal.timeout(2800),
            });
            if (getRes.status >= 200 && getRes.status < 300) {
              const reader = getRes.body?.getReader();
              let snippet = '';
              if (reader) {
                const { value } = await reader.read();
                if (value) snippet = Buffer.from(value).toString('utf8');
                await reader.cancel().catch(() => {});
              }
              const ct = getRes.headers.get('content-type') || '';
              if (snippet.includes('#EXTM3U') || /mpegurl|video/i.test(ct)) {
                statuses[key] = 'online';
                return;
              }
            } else {
              if (getRes.body) await getRes.body.cancel().catch(() => {});
              if (getRes.status === 403) {
                sawGeo403 = true;
              }
            }
          } catch {
            // Try next candidate URL
          }
        }
        statuses[key] = sawGeo403 ? 'geo_blocked' : 'offline';
      }

      const batchSize = 12;
      for (let i = 0; i < items.length; i += batchSize) {
        await Promise.all(items.slice(i, i + batchSize).map(probeOne));
      }

      res.json({ statuses });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Strict same-origin preview proxy strictly scoped to https://markoking.free.nf/
  app.use('/site-preview', express.raw({ type: '*/*', limit: '2mb' }), async (req, res) => {
    try {
      const subPath = req.url === '/' ? '/?i=1' : req.url;
      const cookie = await getValidTestCookie();
      const forwardHeaders: Record<string, string> = {
        Cookie: cookie,
        Referer: `https://${TARGET_HOST}/`,
        Origin: `https://${TARGET_HOST}`,
      };
      if (req.headers['content-type']) {
        forwardHeaders['Content-Type'] = String(req.headers['content-type']);
      }

      const rawBody = Buffer.isBuffer(req.body) ? req.body : undefined;
      let upstream = await httpsRequest(subPath, req.method, forwardHeaders, rawBody);

      // Refresh __test cookie if InfinityFree re-issued the AES challenge
      const previewStr = upstream.body.slice(0, 600).toString('utf8');
      if (previewStr.includes('/aes.js') && previewStr.includes('slowAES.decrypt')) {
        const freshCookie = await getValidTestCookie(true);
        forwardHeaders.Cookie = freshCookie;
        upstream = await httpsRequest(subPath, req.method, forwardHeaders, rawBody);
      }

      const contentType = String(upstream.headers['content-type'] || 'application/octet-stream');
      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(upstream.body);
    } catch (err) {
      res.status(502).send(`Preview unavailable: ${(err as Error).message}`);
    }
  });

  app.use(express.static(path.resolve(__dirname, 'public')));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Marko King Android Studio running on http://0.0.0.0:${port}`);
  });
}

createServer();
