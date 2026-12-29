import { Settings, getSettings } from '../models/index.js';
import { MIN_DEPOSIT } from '../domain.js';
import { settings as defaults } from '../seed-data.js';

/** Au démarrage : met une base existante au niveau du site. Sans effet la fois suivante. */
export async function setup() {
  const s = await getSettings();
  for (const key of ['uv', 'dtf']) if (!s.techniques.some((t) => t.key === key)) await Settings.updateOne({ _id: 'main', 'techniques.key': { $ne: key } }, { $push: { techniques: defaults.techniques.find((t) => t.key === key) } });
  if (s.depositRate < MIN_DEPOSIT) await Settings.updateOne({ _id: 'main' }, { depositRate: MIN_DEPOSIT });
}
