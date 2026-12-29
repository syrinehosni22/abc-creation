import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { auth, account } from './routes/auth.js';
import { UPLOADS, shop } from './routes/shop.js';
import { admin } from './routes/admin.js';
import { pages } from './routes/pages.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('query parser', 'simple');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.clientUrls, exposedHeaders: ['Content-Disposition'] }));
app.use('/uploads', express.static(UPLOADS, { maxAge: '30d', immutable: true, index: false }));
app.use(express.json({ limit: '10mb' }));
app.get('/api/health', (_q, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/account', account);
app.use('/api/admin', admin);
app.use('/api', shop);
app.use(pages);
app.use((_q, res) => res.status(404).json({ error: 'Page introuvable.' }));
app.use((e, _q, res, _n) => {
  if (e.code === 11000) return res.status(409).json({ error: 'Cette valeur existe déjà (référence, nom ou code).' });
  if (e.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'L’image dépasse 15 Mo.' });
  if (e.type === 'entity.too.large') return res.status(413).json({ error: 'Votre design contient trop d’images. Réduisez-les.' });
  if (e.type === 'entity.parse.failed') return res.status(400).json({ error: 'Demande illisible.' });
  if (e.name === 'ValidationError') return res.status(400).json({ error: Object.values(e.errors)[0].message });
  if (e.status && e.status < 500 || e.status === 502) return res.status(e.status).json({ error: e.message });
  console.error(e); // le détail technique reste dans les journaux
  res.status(500).json({ error: 'Une erreur est survenue. Réessayez dans un instant.' });
});
