import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';
import { balanceOf, paidOf } from '../domain.js';
const LOGO = fileURLToPath(new URL('../../assets/logo.jpg', import.meta.url));
const NAVY = '#0b1f4b', BLUE = '#0076cc', GREY = '#5b6478';
const dt = (n) => `${Number(n || 0).toFixed(3).replace('.', ',')} DT`;
const day = (d) => new Date(d).toLocaleDateString('fr-FR');

/** kind : 'invoice' | 'order' | 'quote' */
export function renderPdf(res, kind, docs, settings) {
  const pdf = new PDFDocument({ size: 'A4', margin: 48, info: { Title: kind === 'quote' ? 'Devis' : 'Commande' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${docs.length === 1 ? docs[0].number : 'documents'}.pdf"`);
  pdf.pipe(res);
  docs.forEach((d, i) => { if (i) pdf.addPage(); page(pdf, kind, d, settings); });
  pdf.end();
}
function page(pdf, kind, d, s) {
  const title = kind === 'quote' ? 'DEVIS' : kind === 'invoice' && d.invoiceNumber ? 'FACTURE' : 'BON DE COMMANDE';
  pdf.image(LOGO, 48, 36, { width: 96 });
  pdf.fillColor(NAVY).font('Helvetica-Bold').fontSize(20).text(title, 300, 48, { width: 247, align: 'right' });
  pdf.font('Helvetica').fontSize(10).fillColor(GREY).text(title === 'FACTURE' ? d.invoiceNumber : d.number, { width: 247, align: 'right' });
  pdf.text(`Date : ${day(d.createdAt)}`, { width: 247, align: 'right' });
  if (kind === 'quote' && d.validUntil) pdf.text(`Valable jusqu'au ${day(d.validUntil)}`, { width: 247, align: 'right' });
  pdf.moveTo(48, 125).lineTo(547, 125).lineWidth(2).stroke(BLUE);
  pdf.fontSize(9).fillColor(NAVY).font('Helvetica-Bold').text(s.shopName, 48, 138).font('Helvetica').fillColor(GREY)
    .text([s.address, s.phone, s.email, s.taxId && `Matricule fiscal : ${s.taxId}`].filter(Boolean).join('\n'), { width: 230 });
  const c = d.customer, a = d.address || {};
  pdf.fillColor(NAVY).font('Helvetica-Bold').text(c.company || `${c.firstName} ${c.lastName}`, 310, 138).font('Helvetica').fillColor(GREY)
    .text([c.company && `${c.firstName} ${c.lastName}`, a.street, [a.zip, a.city, a.region].filter(Boolean).join(' '), c.phone, c.email, c.taxId && `Matricule fiscal : ${c.taxId}`].filter(Boolean).join('\n'), { width: 237 });
  let y = 235;
  const cols = [[48, 270, 'left'], [320, 45, 'right'], [370, 80, 'right'], [455, 92, 'right']];
  const row = (cells, bold) => { pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9); let h = 0; cells.forEach((t, i) => { h = Math.max(h, pdf.heightOfString(t, { width: cols[i][1] })); }); if (y + h > 740) { pdf.addPage(); y = 60; } cells.forEach((t, i) => pdf.text(t, cols[i][0], y, { width: cols[i][1], align: cols[i][2] })); y += h + 9; };
  pdf.rect(42, y - 7, 511, 22).fill('#f1f3f8').fillColor(NAVY);
  row(['Article', 'Qté', 'Prix unitaire', 'Total TTC'], true); y += 4;
  pdf.fillColor('#222');
  for (const i of d.items) {
    const sizes = Object.entries(i.sizes instanceof Map ? Object.fromEntries(i.sizes) : i.sizes || {}).map(([k, n]) => `${k} x${n}`).join(', ');
    row([`${i.name} (${i.reference})\n${[i.color, sizes, i.option, i.finish, i.customized && `personnalisé ${i.technique}`].filter(Boolean).join(' - ')}`, String(i.qty), dt(i.unit), dt(i.total)]);
    pdf.moveTo(48, y - 4).lineTo(547, y - 4).lineWidth(0.5).stroke('#dde1ea');
  }
  const t = d.totals || {}; y += 6; if (y > 600) { pdf.addPage(); y = 60; }
  const line = (label, v, bold) => { pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(bold ? NAVY : GREY).text(label, 300, y, { width: 145, align: 'right' }).text(dt(v), 450, y, { width: 97, align: 'right' }); y += bold ? 22 : 16; };
  line('Sous-total', t.subtotal); if (t.promoDiscount) line('Remise', -t.promoDiscount); line('Livraison', t.shipping);
  line('Total HT', t.ht); line(`TVA ${s.vatRate} %`, t.vat); line('Total TTC', t.total, true);
  if (t.deposit) line('Avance demandée', t.deposit);
  if (kind !== 'quote') { line('Déjà payé', paidOf(d)); line('Solde', balanceOf(d)); }
  if (d.message) pdf.font('Helvetica').fontSize(9).fillColor(GREY).text(d.message, 48, y + 12, { width: 499 });
}
