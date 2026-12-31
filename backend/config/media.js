import crypto from 'crypto';
import ImageKit, { toFile } from '@imagekit/nodejs';

/** All uploads land under this folder in the ImageKit media library. */
export const MEDIA_FOLDER_ROOT = 'shreshth';

export const mediaFolders = {
  properties: `${MEDIA_FOLDER_ROOT}/properties`,
  hero: `${MEDIA_FOLDER_ROOT}/hero`,
  siteProjects: `${MEDIA_FOLDER_ROOT}/site-projects`,
  team: `${MEDIA_FOLDER_ROOT}/team`,
};

/** @deprecated Use mediaFolders — kept for import compatibility during migration */
export const cloudinaryFolders = mediaFolders;

let client = null;

export function configureMedia() {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  if (!privateKey) return;
  if (privateKey.startsWith('public_')) {
    console.error(
      'IMAGEKIT_PRIVATE_KEY is your public key. Use the private key (private_…) from ImageKit → Developer → API keys. Uploads disabled until fixed.',
    );
    return;
  }
  if (!privateKey.startsWith('private_')) {
    console.warn(
      'IMAGEKIT_PRIVATE_KEY does not start with private_ — uploads may fail with 403. Check ImageKit → Developer → API keys.',
    );
  }
  client = new ImageKit({ privateKey });
}

/** @deprecated */
export const configureCloudinary = configureMedia;

function getClient() {
  if (!client) configureMedia();
  if (!client) {
    const err = new Error(
      'ImageKit is not configured. Set IMAGEKIT_PRIVATE_KEY in backend/.env (ImageKit dashboard → Developer options).',
    );
    err.statusCode = 503;
    throw err;
  }
  return client;
}

export function isImageKitUrl(url) {
  return typeof url === 'string' && url.includes('ik.imagekit.io');
}

function normalizeFolder(folder) {
  const f = String(folder || mediaFolders.properties).replace(/^\/+/, '');
  return `/${f}`;
}

function safeFileName(name) {
  return (
    String(name || 'image')
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 120) || 'image.jpg'
  );
}

/**
 * Upload a buffer to ImageKit. Returns `{ url, secure_url }` (same CDN URL) for compatibility with old Cloudinary callers.
 */
export async function uploadBuffer(buffer, folder = mediaFolders.properties, fileName) {
  const ik = getClient();
  const name = safeFileName(fileName || `upload-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`);
  const result = await ik.files.upload({
    file: await toFile(buffer, name),
    fileName: name,
    folder: normalizeFolder(folder),
  });
  const url = result.url;
  if (!url) {
    const err = new Error('ImageKit upload succeeded but no URL was returned');
    err.statusCode = 502;
    throw err;
  }
  return { url, secure_url: url };
}

/**
 * Upload from a remote URL (ImageKit fetches the file). Useful for migration.
 */
export async function uploadFromUrl(remoteUrl, folder = mediaFolders.properties, fileName) {
  const ik = getClient();
  const name = safeFileName(fileName || remoteUrl.split('/').pop()?.split('?')[0] || 'migrated.jpg');
  const result = await ik.files.upload({
    file: remoteUrl,
    fileName: name,
    folder: normalizeFolder(folder),
  });
  const url = result.url;
  if (!url) {
    const err = new Error(`ImageKit URL import failed for ${remoteUrl}`);
    err.statusCode = 502;
    throw err;
  }
  return { url, secure_url: url };
}