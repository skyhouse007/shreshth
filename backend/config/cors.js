/** Allowed browser origins for credentialed API requests (SPA on another host). */
const PRODUCTION_ORIGINS = [
  'https://www.shreshthinfratech.com',
  'https://shreshthinfratech.com',
];

const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

function normalizeOrigin(origin) {
  if (!origin || typeof origin !== 'string') return '';
  return origin.trim().replace(/\/$/, '');
}

export function getAllowedOrigins() {
  const fromEnv = [process.env.FRONTEND_URL, process.env.CORS_ALLOWED_ORIGINS]
    .filter(Boolean)
    .flatMap((value) => value.split(','))
    .map(normalizeOrigin)
    .filter(Boolean);

  return new Set([...fromEnv, ...PRODUCTION_ORIGINS.map(normalizeOrigin), ...DEV_ORIGINS]);
}

/** @type {import('cors').CorsOptions['origin']} */
export function corsOriginDelegate(origin, callback) {
  const allowed = getAllowedOrigins();
  const normalized = normalizeOrigin(origin);

  if (!normalized) {
    callback(null, true);
    return;
  }

  if (allowed.has(normalized)) {
    callback(null, true);
    return;
  }

  console.warn(`CORS blocked origin: ${normalized}`);
  callback(new Error('Not allowed by CORS'));
}