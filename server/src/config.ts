import path from 'node:path';

// Load ../.env (repo root) or ./.env for local development. In Cloud Run the
// variables come from the service definition / Secret Manager instead.
for (const p of [path.resolve(__dirname, '../../.env'), path.resolve(process.cwd(), '.env')]) {
  try { process.loadEnvFile(p); break; } catch { /* not present */ }
}

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && !env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production (use Secret Manager).');
}

export const config = {
  isProd,
  // Cloud Run injects PORT. In development, use API_PORT so tools that set
  // PORT for the Vite dev server don't collide with the API.
  port: Number((isProd ? env.PORT : env.API_PORT) ?? 8080),
  jwtSecret: env.JWT_SECRET || 'dev-only-insecure-secret',
  geminiApiKey: env.GEMINI_API_KEY ?? '',
  geminiModel: env.GEMINI_MODEL || 'gemini-2.5-flash',
  databaseUrl: env.DATABASE_URL ?? '',
  corsOrigin: (env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  simulation: env.DEMO_SIMULATION !== 'false',
  timeScale: Math.max(0.05, Number(env.DEMO_TIME_SCALE ?? 0.5)),
  demoStaffPassword: env.DEMO_STAFF_PASSWORD || 'espresso123',
  webDist: env.WEB_DIST || path.resolve(__dirname, '../../web/dist'),
};

export const aiMode = () => (config.geminiApiKey ? 'gemini' : 'demo') as 'gemini' | 'demo';
