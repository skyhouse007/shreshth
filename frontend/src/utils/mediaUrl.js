/**
 * Resolve image URLs from the portfolio CMS.
 * Relative paths (e.g. /portfolio-media/…) are served from the Vite public folder.
 * Full https URLs (ImageKit CDN, etc.) are returned unchanged.
 */
export function mediaSrc(src) {
  if (src == null || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
  const base = import.meta.env.BASE_URL || '/';
  if (trimmed.startsWith('/')) {
    return `${base.replace(/\/$/, '')}${trimmed}`;
  }
  return `${base.replace(/\/$/, '')}/${trimmed}`;
}