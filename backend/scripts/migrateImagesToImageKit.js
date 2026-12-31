/**
 * Migrate stored image URLs (Cloudinary, local /public paths) to ImageKit and update MongoDB.
 *
 * Requires in backend/.env:
 *   IMAGEKIT_PRIVATE_KEY=private_...
 *   IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_id   (optional, for logs)
 *
 * Usage:
 *   node scripts/migrateImagesToImageKit.js
 *   node scripts/migrateImagesToImageKit.js --include-unsplash
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import SiteProject from '../models/SiteProject.js';
import Property from '../models/Property.js';
import SiteSettings from '../models/SiteSettings.js';
import {
  configureMedia,
  isImageKitUrl,
  mediaFolders,
  uploadBuffer,
} from '../config/media.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_ROOT = path.join(__dirname, '../../frontend/public');
const includeUnsplash = process.argv.includes('--include-unsplash');

const urlMap = new Map();
const stats = { uploaded: 0, skippedImageKit: 0, skippedCloudinary: 0, skippedLocal: 0, failed: 0 };

function folderForUrl(url) {
  if (url.includes('/hero/')) return mediaFolders.hero;
  if (url.includes('site-projects') || url.includes('/portfolio-media/')) return mediaFolders.siteProjects;
  if (url.includes('/team/')) return mediaFolders.team;
  if (url.includes('unsplash')) return mediaFolders.properties;
  return mediaFolders.siteProjects;
}

function shouldMigrate(url) {
  if (!url || isImageKitUrl(url)) return false;
  if (!includeUnsplash && url.includes('images.unsplash.com')) return false;
  return true;
}

async function migrateOne(oldUrl) {
  if (!oldUrl) return oldUrl;
  if (isImageKitUrl(oldUrl)) {
    stats.skippedImageKit += 1;
    return oldUrl;
  }
  if (!shouldMigrate(oldUrl)) return oldUrl;
  if (urlMap.has(oldUrl)) return urlMap.get(oldUrl);

  if (oldUrl.includes('res.cloudinary.com')) {
    stats.skippedCloudinary += 1;
    console.warn(`  skip (Cloudinary dead — re-upload in Admin): ${oldUrl.slice(0, 96)}…`);
    return oldUrl;
  }

  const folder = folderForUrl(oldUrl);
  let nextUrl;

  try {
    if (oldUrl.startsWith('/')) {
      const local = path.join(PUBLIC_ROOT, oldUrl.replace(/^\//, '').replace(/\//g, path.sep));
      if (!fs.existsSync(local)) {
        stats.skippedLocal += 1;
        console.warn(`  skip (missing file): ${oldUrl}`);
        return oldUrl;
      }
      const buf = fs.readFileSync(local);
      nextUrl = (await uploadBuffer(buf, folder, path.basename(local))).url;
    } else if (/^https?:\/\//i.test(oldUrl)) {
      const res = await fetch(oldUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching source`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      nextUrl = (await uploadBuffer(buf, folder, path.basename(oldUrl.split('?')[0]) || 'image.jpg'))
        .url;
    } else {
      return oldUrl;
    }
    urlMap.set(oldUrl, nextUrl);
    stats.uploaded += 1;
    console.log(`  ok: ${oldUrl.slice(0, 72)}… → ${nextUrl}`);
    return nextUrl;
  } catch (err) {
    stats.failed += 1;
    console.warn(`  fail: ${oldUrl}\n        ${err?.message || err}`);
    return oldUrl;
  }
}

async function migrateImagesArray(arr) {
  if (!Array.isArray(arr)) return arr;
  const out = [];
  for (const item of arr) {
    if (typeof item === 'string') {
      out.push(await migrateOne(item));
    } else if (item && typeof item === 'object' && item.src) {
      out.push({ ...item, src: await migrateOne(item.src) });
    } else {
      out.push(item);
    }
  }
  return out;
}

async function migrateSectionBreakImages(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    out[key] = await migrateImagesArray(val);
  }
  return out;
}

async function main() {
  if (!process.env.IMAGEKIT_PRIVATE_KEY?.trim()) {
    console.error('Set IMAGEKIT_PRIVATE_KEY in backend/.env before running this script.');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set');
    process.exit(1);
  }

  configureMedia();
  await mongoose.connect(process.env.MONGO_URI);

  console.log('Migrating site projects…');
  for (const doc of await SiteProject.find()) {
    let changed = false;
    if (doc.coverImage && shouldMigrate(doc.coverImage)) {
      const next = await migrateOne(doc.coverImage);
      if (next !== doc.coverImage) {
        doc.coverImage = next;
        changed = true;
      }
    }
    const gallery = await migrateImagesArray(doc.gallery);
    if (JSON.stringify(gallery) !== JSON.stringify(doc.gallery)) {
      doc.gallery = gallery;
      changed = true;
    }
    const amenityImages = await migrateImagesArray(doc.amenityImages);
    if (JSON.stringify(amenityImages) !== JSON.stringify(doc.amenityImages)) {
      doc.amenityImages = amenityImages;
      changed = true;
    }
    const sectionBreakImages = await migrateSectionBreakImages(doc.sectionBreakImages);
    if (JSON.stringify(sectionBreakImages) !== JSON.stringify(doc.sectionBreakImages)) {
      doc.sectionBreakImages = sectionBreakImages;
      changed = true;
    }
    if (changed) {
      await doc.save();
      console.log(`  saved project: ${doc.slug}`);
    }
  }

  console.log('Migrating properties…');
  for (const doc of await Property.find()) {
    const images = await migrateImagesArray(doc.images);
    if (JSON.stringify(images) !== JSON.stringify(doc.images)) {
      doc.images = images;
      await doc.save();
      console.log(`  saved property: ${doc.slug || doc._id}`);
    }
  }

  console.log('Migrating hero slides…');
  const settings = await SiteSettings.findOne({ singletonKey: 'global' });
  if (settings?.heroSlides?.length) {
    const heroSlides = [];
    for (const slide of settings.heroSlides) {
      const src =
        typeof slide.src === 'string' && shouldMigrate(slide.src)
          ? await migrateOne(slide.src)
          : slide.src;
      heroSlides.push({
        src: src || '',
        alt: typeof slide.alt === 'string' ? slide.alt : '',
        enabled: slide.enabled !== false,
      });
    }
    const prev = JSON.stringify(settings.heroSlides);
    const next = JSON.stringify(heroSlides);
    if (prev !== next) {
      settings.heroSlides = heroSlides;
      await settings.save();
      console.log('  saved hero slides');
    }
  }

  console.log(`\nDone. ${stats.uploaded} new upload(s) to ImageKit (${urlMap.size} unique).`);
  if (stats.skippedImageKit) {
    console.log(`  ${stats.skippedImageKit} URL(s) already on ImageKit (no action).`);
  }
  if (stats.skippedCloudinary) {
    console.log(
      `  ${stats.skippedCloudinary} Cloudinary URL(s) skipped — your Cloudinary account is off. Re-upload those images in Admin → Portfolio and Admin → Hero.`,
    );
  }
  if (stats.failed) {
    console.log(`  ${stats.failed} other failure(s) — check messages above.`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});