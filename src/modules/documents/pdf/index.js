const base = require('./base');
const detailed = require('./detailed');
const purchaseOrder = require('./purchaseOrder');
const tender = require('./tender');
const { loadImages } = require('./images');

/**
 * kind: 'quotation' | 'purchase-order' | 'bill'
 * d: plain document object (with snapshots), settings: plain Setting object.
 * Resolves with a Buffer.
 */
async function generate(kind, d, settings) {
  const titles = { quotation: 'Quotation', 'purchase-order': 'Purchase Order', bill: 'Tax Invoice' };
  const images = kind === 'quotation' ? await loadImages(tender.imageUrls(d)) : new Map();

  const doc = base.newDoc(`${titles[kind]} ${d.number}`);
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  if (kind === 'purchase-order') purchaseOrder.render(doc, d, settings);
  else if (kind === 'quotation') tender.render(doc, d, settings, images);
  else detailed.render(doc, d, settings, kind);
  doc.end();
  return finished;
}

module.exports = { generate };
