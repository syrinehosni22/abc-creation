import { Product, Settings, getSettings } from '../models/index.js';
import { MIN_DEPOSIT } from '../domain.js';
import { settings as defaults } from '../seed-data.js';

/** Au démarrage : met une base existante au niveau du site. Sans effet la fois suivante. */
export async function setup() {
  const s = await getSettings();
  for (const key of ['uv', 'dtf']) if (!s.techniques.some((t) => t.key === key)) await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: key } }, { $push: { techniques: defaults.techniques.find((t) => t.key === key) } });
  // UV DTF, ajoutée une seule fois : elle est proposée sur les articles qui acceptent déjà l'impression UV. Supprimée ensuite dans les Réglages, elle ne revient pas.
  if (!s.upgrades?.includes('uv-dtf')) {
    if (!s.techniques.some((t) => t.key === 'uv-dtf')) await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: 'uv-dtf' } }, { $push: { techniques: defaults.techniques.find((t) => t.key === 'uv-dtf') } });
    await Product.updateMany({ customizable: true, techniques: 'uv' }, { $addToSet: { techniques: 'uv-dtf' } }); await Settings.updateOne({ _id: 'main' }, { $addToSet: { upgrades: 'uv-dtf' } });
  }
  if (s.depositRate < MIN_DEPOSIT) await Settings.updateOne({ _id: 'main' }, { depositRate: MIN_DEPOSIT });
}
