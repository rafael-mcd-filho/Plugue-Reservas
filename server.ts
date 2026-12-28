import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sitemapHandler from './api/sitemap.ts';
import socialPreviewHandler from './api/social-preview.ts';

const ROOT_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)));
const DEFAULT_DIST_DIR = join(ROOT_DIR, 'dist');

const SLUG_ROUTE_PATTERN = /^\/([a-z0-9-]+)$/;
const SOCIAL_BOT_USER_AGENT_PATTERN = /(WhatsApp|whatsapp|facebookexternalhit|Facebot|Twitterbot|Slackbot|TelegramBot|LinkedInBot)/;

const MIME_TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

function createHandlerResponseAdapter(req: IncomingMessage, res: ServerResponse) {
  let statusCode = 200;

  const adapter = {
    status(code: number) {
      statusCode = code;
      return adapter;
    },
    setHeader(name: string, value: string) {
      res.setHeader(name, value);
    },
    send(body: string) {
      res.statusCode = statusCode;
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(body);
    },
  };

  return adapter;
}

function resolveSafeStaticFile(distDir: string, pathname: string): string | null {
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decodedPath.includes('\0')) return null;

  const normalizedRelative = normalize(decodedPath).replace(/^([/\\])+/, '');
  const candidate = resolve(distDir, normalizedRelative);

  if (candidate !== distDir && !candidate.startsWith(`${distDir}\\`) && !candidate.startsWith(`${distDir}/`)) {
    return null;
  }

  if (!existsSync(candidate)) return null;

  const stats = statSync(candidate);
  return stats.isFile() ? candidate : null;
}

function serveFile(req: IncomingMessage, res: ServerResponse, filePath: string, cacheControl: string) {
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const stats = statSync(filePath);

  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', stats.size);
  res.setHeader('Cache-Control', cacheControl);

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
    }
    res.end();
  });
  stream.pipe(res);
}

export function createAppRequestListener(options: { distDir?: string } = {}) {
  const distDir = resolve(options.distDir ?? DEFAULT_DIST_DIR);
  const indexHtmlPath = join(distDir, 'index.html');

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405;
        res.setHeader('Allow', 'GET, HEAD');
        res.end('Method Not Allowed');
        return;
      }

      const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
      const pathname = parsedUrl.pathname;

      if (pathname === '/healthz') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(req.method === 'HEAD' ? undefined : '{"status":"ok"}');
        return;
      }

      if (pathname === '/sitemap.xml' || pathname === '/api/sitemap') {
        await sitemapHandler({ headers: req.headers }, createHandlerResponseAdapter(req, res));
        return;
      }

      if (pathname === '/api/social-preview') {
        const slug = parsedUrl.searchParams.get('slug') ?? undefined;
        await socialPreviewHandler(
          { query: { slug }, headers: req.headers },
          createHandlerResponseAdapter(req, res),
        );
        return;
      }

      const slugMatch = SLUG_ROUTE_PATTERN.exec(pathname);
      const userAgent = String(req.headers['user-agent'] ?? '');
      if (slugMatch && SOCIAL_BOT_USER_AGENT_PATTERN.test(userAgent)) {
        await socialPreviewHandler(
          { query: { slug: slugMatch[1] }, headers: req.headers },
          createHandlerResponseAdapter(req, res),
        );
        return;
      }

      if (pathname !== '/') {
        const staticFile = resolveSafeStaticFile(distDir, pathname);
        if (staticFile) {
          const isImmutableAsset = pathname.startsWith('/assets/');
          const cacheControl = isImmutableAsset
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600';
          serveFile(req, res, staticFile, cacheControl);
          return;
        }

        // Non-existent asset requests (with an explicit file extension) return 404 instead of HTML.
        if (extname(pathname) !== '') {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : 'Not Found');
          return;
        }
      }

      if (existsSync(indexHtmlPath)) {
        serveFile(req, res, indexHtmlPath, 'no-cache');
        return;
      }

      res.statusCode = 503;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Build output not found. Run "npm run build" before starting the server.');
    } catch (error) {
      console.error('[server] Unexpected request failure:', error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      }
      res.end('Internal Server Error');
    }
  };
}

export function startAppServer(options: { port?: number; host?: string; distDir?: string } = {}) {
  const port = options.port ?? (Number(process.env.PORT) || 3000);
  const host = options.host ?? process.env.HOST ?? '0.0.0.0';
  const server = createServer(createAppRequestListener({ distDir: options.distDir }));

  server.listen(port, host, () => {
    console.log(`[server] Plug Guest listening on http://${host}:${port}`);
  });

  return server;
}

const isExecutedDirectly = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isExecutedDirectly) {
  startAppServer();
}
