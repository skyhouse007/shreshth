/**
 * Upsert a single portfolio (site) project by slug.
 * Usage: node scripts/upsertSiteProject.js
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import SiteProject from '../models/SiteProject.js';

const PROJECT = {
  name: 'Shreshth Multispecialist Hospital',
  slug: 'shreshth-multispecialist-hospital',
  headline: 'Better care, advanced treatment — a healthier tomorrow near IIM Bodh Gaya',
  shortLabel: 'Bajaura, Dobhi Gaya Road — Near IIM Bodh Gaya',
  statusLabel: 'Upcoming',
  statusVariant: 'neutral',
  coverImage: '/projects/shreshth-multispecialist-hospital.jpg',
  about: `Shreshth Multispecialist Hospital is a planned G+3 campus on Bajaura, Dobhi Gaya Road — minutes from IIM Bodh Gaya. The master plan balances clinical blocks, diagnostics, inpatient care, and generous open greens around a formal arrival lobby.

The ~3.58-acre site (approximately 156,000 sq ft) is laid out for clear wayfinding: dedicated emergency, main, and service entrances off Dobhi Gaya Road, with segregated visitor and staff parking and landscaped garden zones for recovery and respite.

Building programme (G + 3):
• Ground — entrance lobby, emergency, OPD
• First — OPD, diagnostics, pharmacy, blood bank
• Second — IPD wards, ICU, operation theatre complex
• Third — doctors’ rooms, administration, conference
• Terrace — plant and services as per approvals

Indicative built-up area is approximately 280,000 sq ft with 200-bed IPD capacity, full diagnostic stack (CT, MRI, X-Ray, and allied labs), and supporting mortuary, laundry, cafeteria, and staff quarters.`,
  openSpace:
    'Central garden & recreational zone; perimeter green belts; visitor & staff parking courts',
  totalProjectArea: '~156,000 sq ft plot (3.58 acres); ~280,000 sq ft built-up (indicative)',
  totalTowers: 1,
  floorsAboveGround: 3,
  amenities: [
    'OPD — specialist clinics',
    'IPD wards — 200 beds',
    'Operation theatre complex & ICU',
    'Diagnostic block (CT, MRI, X-Ray, labs)',
    'Pharmacy',
    'Blood bank',
    'Cafeteria & staff dining',
    'Mortuary & laundry',
    'Service block',
    'Staff quarters',
    'Visitor & staff parking',
    'Garden & recreational area',
  ],
  gallery: [
    {
      src: '/projects/shreshth-multispecialist-hospital.jpg',
      alt: 'Shreshth Multispecialist Hospital — site plan and facilities overview',
    },
  ],
  mapQuery: 'Bajaura, Dobhi Gaya Road, Near IIM Bodh Gaya, Bihar, India',
  nearestCategories: [
    {
      label: 'Landmarks',
      places: [
        { label: 'IIM Bodh Gaya', distanceKm: 3 },
        { label: 'Bodh Gaya town centre', distanceKm: 12 },
      ],
    },
  ],
  sortOrder: 10,
  published: true,
};

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is not set');
    process.exit(1);
  }
  await mongoose.connect(uri);

  const existing = await SiteProject.findOne({ slug: PROJECT.slug }).select('sortOrder').lean();
  const doc = await SiteProject.findOneAndUpdate(
    { slug: PROJECT.slug },
    { $set: { ...PROJECT, sortOrder: existing?.sortOrder ?? PROJECT.sortOrder } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  console.log(`Upserted site project: ${doc.name} (${doc.slug})`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});