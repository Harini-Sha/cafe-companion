import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { ZodError } from 'zod';
import { aiMode, config } from './config';
import { seed, store } from './store/store';
import { attachRealtime } from './realtime';
import { startSimulation } from './simulation';
import customerRoutes from './routes/customer';
import adminRoutes, { staffAuth } from './routes/admin';
import { HttpError } from './lib/auth';

seed();

const app = express();
app.set('trust proxy', 1); // Cloud Run sits behind Google's front end
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      scriptSrc: ["'self'"],
      workerSrc: ["'self'", 'blob:'],
      upgradeInsecureRequests: null, // allow plain-http local Docker runs; Cloud Run is HTTPS-only anyway
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(cors({ origin: config.corsOrigin, credentials: false }));
app.use(express.json({ limit: '1.2mb' }));

// Structured request logs (Cloud Logging parses JSON lines on stdout).
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (!req.path.startsWith('/api')) return;
    console.log(JSON.stringify({ severity: res.statusCode >= 500 ? 'ERROR' : 'INFO', httpRequest: { requestMethod: req.method, requestUrl: req.path, status: res.statusCode, latency: `${(Date.now() - start) / 1000}s` } }));
  });
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, ai: aiMode(), store: config.databaseUrl ? 'postgres-configured' : 'demo-memory', simulation: config.simulation, cafes: store.cafes.map((c) => c.slug) }));
app.use('/api', staffAuth);
app.use('/api/cafes/:slug/admin', adminRoutes);
app.use('/api/cafes/:slug', customerRoutes);
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found')));

// Serve the built web app (single-container deployment).
if (fs.existsSync(config.webDist)) {
  app.use(express.static(config.webDist, { maxAge: '1h', index: false, setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
  app.get('*', (_req, res) => res.sendFile(path.join(config.webDist, 'index.html')));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: 'Some details look off — please check and try again.', code: 'validation', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code });
  if ((err as { type?: string }).type === 'entity.too.large') return res.status(413).json({ error: 'That upload is too large.', code: 'too_large' });
  console.error(JSON.stringify({ severity: 'ERROR', message: (err as Error).message, stack: (err as Error).stack }));
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.', code: 'internal' });
});

const server = createServer(app);
attachRealtime(server);
startSimulation();
server.listen(config.port, () => {
  console.log(`☕ Café Companion API on :${config.port} — AI: ${aiMode()}, store: ${config.databaseUrl ? 'postgres configured (demo store active)' : 'in-memory demo'}, simulation: ${config.simulation}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
