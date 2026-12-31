import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });
const opts = { timestamps: true };

export const User = model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['client', 'commercial', 'admin'], default: 'client', index: true },
  type: { type: String, enum: ['particulier', 'entreprise'], default: 'particulier' },
  firstName: String, lastName: String, phone: String, company: String, taxId: String,
  address: { street: String, city: String, region: String, zip: String },
  tokenVersion: { type: Number, default: 0 },
  resetHash: { type: String, select: false }, resetExpires: { type: Date, select: false },
}, opts));

export const Category = model('Category', new Schema({
  name: { type: String, required: true }, slug: { type: String, required: true, unique: true },
  parent: ref('Category'), color: String, art: String, order: { type: Number, default: 0 },
  icon: String, iconColor: String, iconHidden: Boolean, image: String, spotlight: Boolean,
}, opts));

const variant = new Schema({
  color: { type: String, required: true }, hex: { type: String, default: '#ffffff' }, size: { type: String, default: 'Unique' },
  extra: { type: Number, default: 0 }, photo: String, // photo : celle qui montre cette couleur ; vide, elle est cherchée
  // stock physique = available + reserved
  available: { type: Number, default: 0 }, reserved: { type: Number, default: 0 }, minStock: { type: Number, default: 5 },
});
const productSchema = new Schema({
  name: { type: String, required: true, trim: true }, slug: { type: String, required: true, unique: true },
  reference: { type: String, required: true, unique: true }, description: String, material: String, leadTime: String,
  category: { ...ref('Category'), index: true },
  art: { type: String, default: 'box' }, photos: [String],
  price: { type: Number, required: true, min: 0 }, promoPrice: Number, promoEnds: Date, cost: { type: Number, default: 0 },
  tiers: [{ _id: false, qty: Number, discountPct: Number }],
  options: [{ _id: false, label: String, extra: Number }], optionName: String,
  quoteOnly: { type: Boolean, default: false }, maxDirectQty: { type: Number, default: 100 },
  customizable: { type: Boolean, default: false },
  zones: [{ _id: false, key: String, label: String, widthCm: Number, heightCm: Number, photo: String, area: { type: { x: Number, y: Number, w: Number, rot: Number, skew: Number }, default: undefined, _id: false } }], // photo et area : cadre d'impression sur la photo, en %
  blank: String, // photo vierge, repeinte pour les couleurs sans photo
  decor: [{ _id: false, key: String, label: String, kind: { type: String, enum: ['noeud', 'ruban', 'couleur'] }, extra: Number, colors: [{ _id: false, name: String, hex: String }], area: { type: { x: Number, y: Number, w: Number, rot: Number }, default: undefined, _id: false } }], // finitions au choix du client
  techniques: [String], depositRate: Number,
  allowBackorder: { type: Boolean, default: false },
  active: { type: Boolean, default: true, index: true }, featured: Boolean, isNew: Boolean, bannerAt: { type: Date, default: null }, // bannerAt : choisi pour la bannière, dans l'ordre des dates
 
  supplier: { type: String, index: true }, supplierId: String,
  seoTitle: String, seoDescription: String, // texte affiché par Google ; vide : calculé depuis la fiche
  sold: { type: Number, default: 0 }, variants: [variant],
}, { ...opts, suppressReservedKeysWarning: true });
productSchema.index({ name: 'text', reference: 'text', description: 'text' });
export const Product = model('Product', productSchema);

export const StockMovement = model('StockMovement', new Schema({
  product: { ...ref('Product'), index: true }, productName: String, color: String, size: String,
  kind: { type: String, enum: ['in', 'out', 'inventory', 'sale', 'cancel', 'return'] },
  qty: Number, reason: String, author: String, order: ref('Order'),
}, opts));

const contact = { firstName: String, lastName: String, email: String, phone: String, company: String, taxId: String };
const address = { street: String, extra: String, city: String, region: String, zip: String };
const item = new Schema({
  product: ref('Product'), name: String, reference: String, slug: String, category: String, art: String, hex: String,
  color: String, sizes: { type: Map, of: Number }, option: String, technique: String,
  decor: { type: Schema.Types.Mixed, default: {} }, finish: String, // finitions : choix et texte lisible
  zones: { type: Schema.Types.Mixed, default: {} }, previews: { type: Schema.Types.Mixed, default: {} },
  qty: Number, unit: Number, total: Number, customized: Boolean, marking: Number, discountPct: Number,
});
const payment = new Schema({
  date: { type: Date, default: Date.now }, amount: Number, method: { type: String, enum: ['Carte bancaire', 'Konnect', 'Livraison', 'Espèces', 'Virement', 'Chèque'] },
  kind: { type: String, enum: ['deposit', 'balance', 'full', 'refund'] }, reference: String, author: String,
});
const orderSchema = new Schema({
  number: { type: String, unique: true }, invoiceNumber: String, token: { type: String, unique: true },
  user: { ...ref('User'), index: true }, fromQuote: ref('Quote'),
  status: { type: String, default: 'received', index: true },
  customer: contact, address, shippingAddress: address, shippingMode: { type: String, enum: ['home', 'pickup'], default: 'home' },
  items: [item], totals: { type: Schema.Types.Mixed, required: true }, promoCode: String, note: String,
  payments: [payment], paymentPlan: { type: String, enum: ['full', 'deposit', 'cash', 'delivery'] }, // cash : avance en espèces, validée par l'équipe
  delivery: { carrier: String, tracking: String, plannedAt: Date, note: String },
  gateway: { id: String, amount: Number, kind: String, at: Date },
  visualChecked: { type: Boolean, default: false },
  proof: { status: { type: String, enum: ['none', 'sent', 'approved', 'changes'], default: 'none' }, message: String, comment: String, version: { type: Number, default: 0 }, date: Date },
  stockState: { type: String, enum: ['reserved', 'shipped', 'released'], default: 'reserved' },
  history: [{ _id: false, status: String, date: { type: Date, default: Date.now }, author: String, note: String }],
}, opts);
orderSchema.index({ createdAt: -1 });
export const Order = model('Order', orderSchema);

export const Quote = model('Quote', new Schema({
  number: { type: String, unique: true }, token: { type: String, unique: true }, user: { ...ref('User'), index: true },
  status: { type: String, default: 'received', index: true },
  customer: contact, address, items: [item], logo: String, desiredDate: Date, note: String,
  shipping: { type: Number, default: 0 }, message: String, validUntil: Date, totals: Schema.Types.Mixed,
  comments: [{ _id: false, author: String, text: String, date: { type: Date, default: Date.now } }], order: ref('Order'),
}, opts));

export const Design = model('Design', new Schema({
  user: { ...ref('User'), index: true }, product: ref('Product'), name: String, color: String, option: String, technique: String,
  sizes: { type: Map, of: Number }, decor: Schema.Types.Mixed, zones: Schema.Types.Mixed, previews: Schema.Types.Mixed, shareToken: { type: String, index: true },
}, opts));

export const Clipart = model('Clipart', new Schema({
  name: String, category: String, svg: String, image: String, rights: String, active: { type: Boolean, default: true },
}, opts));
/** Image de la bannière d'accueil. */
export const Banner = model('Banner', new Schema({ image: String, name: String, link: String, order: { type: Number, default: 0 }, active: { type: Boolean, default: true } }, opts));
export const Promo = model('Promo', new Schema({
  code: { type: String, unique: true, uppercase: true, trim: true }, type: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
  value: Number, minimum: { type: Number, default: 0 }, ends: Date, active: { type: Boolean, default: true }, uses: { type: Number, default: 0 },
}, opts));
export const Message = model('Message', new Schema({ name: String, email: String, phone: String, subject: String, text: String, read: { type: Boolean, default: false } }, opts));
export const Subscriber = model('Subscriber', new Schema({ email: { type: String, unique: true, lowercase: true, trim: true } }, opts));
/** Alerte pour l'équipe : nouvelle commande, demande de devis, message… `readBy` : comptes qui l'ont lue. */
export const Notification = model('Notification', new Schema({ kind: { type: String, index: true }, title: String, text: String, link: String, readBy: [Schema.Types.ObjectId], createdAt: { type: Date, default: Date.now, expires: 90 * 86400 } }));
export const ExportLog = model('ExportLog', new Schema({ user: String, type: { type: String }, format: String, filters: Schema.Types.Mixed, rows: Number }, opts));
export const Counter = model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));

export const Settings = model('Settings', new Schema({
  _id: { type: String, default: 'main' },
  shopName: { type: String, default: 'ABC Creation' }, phone: String, whatsapp: String, email: String, address: String, taxId: String, hours: String,
  facebook: String, instagram: String, upgrades: [String], notifyEmail: String, googleVerification: String, metaPixel: String,
  about: { show: Boolean, title: String, text: String, image: String, points: { type: [String], default: undefined } },
  location: { show: Boolean, title: String, link: String, query: String, note: String },
  shippingFee: { type: Number, default: 8 }, freeShippingFrom: { type: Number, default: 200 },
  depositRate: { type: Number, default: 50, min: 50, max: 100 }, vatRate: { type: Number, default: 19 },
  quoteValidityDays: { type: Number, default: 15 }, unpaidHours: { type: Number, default: 48 },
  terms: { type: String, default: '' }, faq: [{ _id: false, q: String, a: String }],
  techniques: { type: [{ _id: false, key: String, label: String, description: String, ratePerCm2: Number, minimum: Number }], default: [] },
}, opts));

export async function nextNumber(prefix) {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate({ _id: `${prefix}-${year}` }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return `${prefix}-${year}-${String(c.seq).padStart(5, '0')}`;
}
const ABOUT = { show: true, title: 'Qui sommes-nous ?', image: '', points: ['Impression UV et DTF', 'À l’unité ou en quantité', 'Livraison en Tunisie'],
  text: 'ABC Creation, Creative Print, personnalise vos textiles, mugs, sacs, carnets et objets.\n\nVous composez votre visuel en ligne, vous voyez le prix en direct, et nous nous occupons de l’impression. Particuliers et entreprises commandent à l’unité ou en quantité.' };
const LOCATION = { show: true, title: 'Nous trouver', link: '', query: '', note: '' };
export async function getSettings() {
  const s = (await Settings.findById('main').lean()) || (await Settings.create({ _id: 'main' })).toObject();
  return { ...s, about: { ...ABOUT, ...s.about }, location: { ...LOCATION, ...s.location } };
}
