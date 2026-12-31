export const notFound = (req, res, next) => {
  const err = new Error(`Not Found - ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

import { getAllowedOrigins } from '../config/cors.js';

function mirrorCorsOrigin(req, res) {
  const origin = req.headers.origin;
  if (!origin || res.getHeader('Access-Control-Allow-Origin')) return;
  const allowed = getAllowedOrigins();
  const normalized = origin.trim().replace(/\/$/, '');
  if (allowed.has(normalized)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
}

export const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode && Number.isFinite(err.statusCode) ? err.statusCode : 500;
  const message = err.message || 'Internal Server Error';
  if (process.env.NODE_ENV !== 'production' && err.stack) {
    console.error(err.stack);
  }
  mirrorCorsOrigin(req, res);
  res.status(statusCode).json({
    message,
    ...(err.errors && { errors: err.errors }),
  });
};
