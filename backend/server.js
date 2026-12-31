import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { configureMedia } from './config/media.js';
import adminRoutes from './routes/adminRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import siteProjectRoutes from './routes/siteProjectRoutes.js';
import { getPublicAnnouncements, getPublicHeroSlides } from './controllers/siteSettingsController.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { corsOriginDelegate, getAllowedOrigins } from './config/cors.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: corsOriginDelegate,
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'shreshth-api', health: '/api/health' });
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/site/announcements', getPublicAnnouncements);
app.get('/api/announcements', getPublicAnnouncements);
app.get('/api/site/hero-slides', getPublicHeroSlides);
app.get('/api/hero-slides', getPublicHeroSlides);

app.use('/api/site-projects', siteProjectRoutes);

app.use('/api/admin', adminRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

const start = async () => {
  try {
    await connectDB();
    try {
      configureMedia();
    } catch (mediaErr) {
      console.warn('ImageKit not configured:', mediaErr?.message || mediaErr);
    }
    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
      console.log(`CORS origins: ${[...getAllowedOrigins()].join(', ')}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();
