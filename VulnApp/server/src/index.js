import { randomBytes } from 'node:crypto';
import path from 'node:path';
import express from 'express';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import helmet from 'helmet';
import { loadUser } from './auth.js';
import { createBackup } from './backup.js';
import { pool } from './db.js';
import { seedIfEmpty } from './seed.js';
import { adminRoutes } from './routes/admin.js';
import { appointmentRoutes } from './routes/appointments.js';
import { patientRoutes } from './routes/patients.js';
import { publicRoutes } from './routes/public.js';
import { recordRoutes } from './routes/records.js';
import { sessionRoutes } from './routes/session.js';

const PUBLIC_DIR = path.resolve(import.meta.dirname, '../public');
const INDEX = path.join(PUBLIC_DIR, 'index.html');
const PAGES = /^\/(|connexion|admin\/connexion|espace(\/.*)?)$/;

const app = express();
app.disable('x-powered-by');
// Le lab tourne en HTTP sur localhost : pas de HSTS ni de redirection HTTPS.
app.use(helmet({
  strictTransportSecurity: false,
  contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, styleSrc: ["'self'", "'unsafe-inline'"], fontSrc: ["'self'", 'data:'] } },
}));
app.use(express.static(PUBLIC_DIR, { index: false }));

const api = express.Router();
const PgStore = connectPg(session);
api.use(express.json({ limit: '50kb' }));
api.use(session({
  name: 'nouralya.sid',
  store: new PgStore({ pool, createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 3600 * 1000 },
}));
api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
api.use(loadUser);
api.use('/public', publicRoutes);
api.use('/auth', sessionRoutes);
api.use('/dossiers', recordRoutes);
api.use('/appointments', appointmentRoutes);
api.use('/patients', patientRoutes);
api.use('/admin', adminRoutes);
api.use((req, res) => res.status(404).json({ error: 'Introuvable.' }));
app.use('/api', api);

app.use((req, res) => res.status(PAGES.test(req.path) ? 200 : 404).sendFile(INDEX));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err.message);
  res.status(status).json({ error: status === 500 ? 'Une erreur est survenue. Réessayez.' : err.message });
});

await seedIfEmpty();
await createBackup();
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Clinique Nouralya prête sur le port ${port}`));
