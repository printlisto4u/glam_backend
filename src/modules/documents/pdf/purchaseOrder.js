const base = require('./base');
const { formatIN, amountInWords } = require('../../../utils/money');
const { fmtDate } = require('./detailed');

const { C, M, CW } = base;
const rs = (p) => formatIN(p, { symbol: true });
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Purchase Order in the simple "Connplex" style: TO / SUBJECT, grouped table, terms, billing + delivery boxes. */
function render(doc, d, s) {
  const company = s.company || {};
  const supplier = d.supplierSnapshot || {};

  const afterHeader = base.drawHeader(doc, [
    { text: `PO No.: ${d.number}`, bold: true },
    { text: `Date: ${fmtDate(d.date)}`, bold: true },
    ...(d.expectedDelivery ? [{ text: `Expected delivery: ${fmtDate(d.expectedDelivery)}`, color: C.muted }] : []),
  ]);
  doc.__contentTop = afterHeader;
  doc.y = afterHeader;
  doc.on('pageAdded', () => {
    const top = base.drawHeader(doc, [{ text: `PO No.: ${d.number}`, bold: true }, { text: `Date: ${fmtDate(d.date)}` }]);
    doc.__contentTop = top;
    doc.y = top;
  });

  // Title
  base.setText(doc, { font: 'Bold', size: 14, color: C.ink });
  doc.text('PURCHASE ORDER', M, doc.y + 2, { width: CW, align: 'center', underline: false });
  if (d.subtitle) {
    base.setText(doc, { size: 9, color: C.muted });
    doc.text(d.subtitle, M, doc.y + 1, { width: CW, align: 'center' });
  }
  doc.y += 10;

  // TO block
  base.setText(doc, { font: 'Bold', size: 10, color: C.red });
  doc.text('TO,', M, doc.y);
  base.setText(doc, { font: 'Bold', size: 10, color: C.red });
  doc.text((supplier.name || '').toUpperCase(), M, doc.y + 1, { width: CW });
  base.setText(doc, { size: 9 });
  [supplier.address, supplier.gstin && `GSTIN: ${supplier.gstin}`, [supplier.phone && `Tel: ${supplier.phone}`, supplier.email].filter(Boolean).join(' / ')]
    .filter(Boolean)
    .forEach((l) => doc.text(l, M, doc.y, { width: CW }));
  if (d.subject) {
    doc.y += 4;
    base.setText(doc, { font: 'Bold', size: 10 });
    doc.text(`SUBJECT: ${d.subject}`, M, doc.y, { width: CW });
  }
  if (d.referenceNo) {
    base.setText(doc, { size: 8.5, color: C.muted });
    doc.text(`Ref: ${d.referenceNo}`, M, doc.y + 1, { width: CW });
  }
  doc.y += 8;

  // Table
  const cols = [
    { key: 'sn', label: 'S.No.', width: 40, align: 'center' },
    { key: 'desc', label: 'DESCRIPTION', width: 253 },
    { key: 'unit', label: 'UNIT', width: 46, align: 'center' },
    { key: 'qty', label: 'QTY', width: 44, align: 'center' },
    { key: 'rate', label: 'RATE\nINR', width: 64, align: 'right' },
    { key: 'amount', label: 'AMOUNT\nINR', width: 76.28, align: 'right' },
  ];

  const rows = [];
  if (d.introTitle || d.introNote) {
    rows.push({
      type: 'item',
      cells: {
        sn: [{ text: 'I', bold: true, size: 9 }],
        desc: [
          ...(d.introTitle ? [{ text: d.introTitle.toUpperCase(), bold: true, size: 9 }] : []),
          ...(d.introNote ? [{ text: d.introNote, size: 8.5 }] : []),
        ],
      },
    });
  }

  let gi = -1;
  let lastGroup = null;
  let groupQty = 0;
  let n = 0;
  const flushGroupQty = () => {
    if (lastGroup !== null && groupQty) {
      rows.push({ type: 'item', cells: { qty: [{ text: String(groupQty), bold: true, size: 9 }] }, minHeight: 14 });
    }
  };

  (d.items || []).forEach((it) => {
    const g = it.group || null;
    if (g !== lastGroup) {
      flushGroupQty();
      groupQty = 0;
      lastGroup = g;
      if (g) {
        gi += 1;
        rows.push({ type: 'item', cells: { sn: [{ text: `${LETTERS[gi % 26]}.`, bold: true, size: 9 }], desc: [{ text: g.toUpperCase(), bold: true, size: 9 }] } });
      }
    }
    if (!g) n += 1;
    groupQty += it.qty;
    rows.push({
      type: 'item',
      cells: {
        sn: g ? '' : String(n),
        desc: [
          { text: it.name, size: 8.5, bold: !g },
          ...(it.description ? [{ text: it.description, size: 8, color: C.muted }] : []),
        ],
        unit: it.unit || 'Nos',
        qty: String(it.qty),
        rate: formatIN(it.rate),
        amount: formatIN(it.taxableValue),
      },
    });
  });
  flushGroupQty();

  const t = d.totals || {};
  const gstRates = [...new Set((d.items || []).map((i) => i.gstPercent))];
  const gstLabel = gstRates.length === 1 ? `GST @ ${gstRates[0]}%` : 'GST';
  rows.push({ type: 'label', text: 'Total (before tax)', spanTo: 5, cells: { amount: formatIN(t.taxable) }, align: 'left' });
  if (t.discount) rows.push({ type: 'label', text: `Discount included in rates: ${formatIN(t.discount)}`, spanTo: 5, cells: { amount: '' }, align: 'left', bold: false });
  if (d.interState) rows.push({ type: 'label', text: `IGST (${gstLabel.replace('GST ', '')})`, spanTo: 5, cells: { amount: formatIN(t.igst) }, align: 'left' });
  else rows.push({ type: 'label', text: `${gstLabel} (CGST + SGST)`, spanTo: 5, cells: { amount: formatIN(t.cgst + t.sgst) }, align: 'left' });
  if (t.roundOff) rows.push({ type: 'label', text: 'Round Off', spanTo: 5, cells: { amount: formatIN(t.roundOff) }, align: 'left' });
  rows.push({ type: 'label', text: 'GRAND TOTAL', spanTo: 5, cells: { amount: formatIN(t.grandTotal) }, align: 'right', fill: C.teal });

  base.drawTable(doc, { columns: cols, rows, headerFill: C.teal, headerColor: C.ink, grid: 'dark', fontSize: 8.5, padY: 3.5 });
  doc.y += 6;
  base.setText(doc, { font: 'Ital', size: 9 });
  base.ensureSpace(doc, 20);
  doc.text(`In words: ${amountInWords(t.grandTotal)}`, M, doc.y, { width: CW });
  doc.y += 10;

  // Terms
  const terms = d.terms || company.terms;
  const termLines = [];
  if (d.paymentTerms) termLines.push(`Payment Terms: ${d.paymentTerms}`);
  String(terms || '').split('\n').filter((l) => l.trim()).forEach((l) => termLines.push(l));
  if (d.notes) termLines.push(...String(d.notes).split('\n').filter(Boolean));
  if (termLines.length) {
    base.ensureSpace(doc, 40);
    base.setText(doc, { font: 'Bold', size: 9.5 });
    doc.text('Terms & Conditions', M, doc.y, { underline: true });
    doc.y += 2;
    termLines.forEach((l, i) => {
      base.ensureSpace(doc, 14);
      base.setText(doc, { size: 9 });
      const hasNumber = /^\d+[.)]/.test(l.trim()) || /^payment terms/i.test(l.trim());
      doc.text(hasNumber ? l : `${i + 1}. ${l}`, M, doc.y, { width: CW });
      doc.y += 1.5;
    });
    doc.y += 8;
  }

  // Billing + delivery
  const billing = d.billTo && d.billTo.name ? d.billTo : { name: company.name, address: company.address, gstin: company.gstin, phone: (company.phone || [])[0] };
  const ship = d.shipTo || {};
  const gap = 0;
  const w = CW / 2;
  const mkRuns = (title, lines) => [{ text: title, bold: true, size: 9.5 }, ...lines.filter(Boolean).map((l) => ({ text: l, size: 8.5 }))];
  const left = mkRuns('BILLING DETAILS :', [
    (billing.name || '').toUpperCase(),
    billing.address,
    billing.gstin && `GST: ${billing.gstin}`,
    billing.phone && `MOB NO: +91 ${String(billing.phone).replace(/^\+?91/, '')}`,
  ]);
  const right = mkRuns('DELIVERY ADDRESS :', [(ship.name || '').toUpperCase(), ship.address, ship.contact && `Contact: ${ship.contact}`]);
  const h = Math.max(base.runsHeight(doc, left, w - 12), base.runsHeight(doc, right, w - 12)) + 12;
  base.ensureSpace(doc, h + 70);
  const y = doc.y;
  [left, right].forEach((runs, i) => {
    const x = M + i * (w + gap);
    doc.save().rect(x, y, w, h).lineWidth(0.9).strokeColor('#222222').stroke().restore();
    base.drawRuns(doc, runs, x + 6, y + 6, w - 12);
  });
  doc.y = y + h + 16;

  // Signature
  base.ensureSpace(doc, 70);
  const y0 = doc.y;
  const sx = M + CW * 0.58;
  base.setText(doc, { font: 'Bold', size: 9 });
  doc.text(`For ${company.name || 'GLAM SUGGA ENTERPRISES'}`.toUpperCase(), sx, y0, { width: CW * 0.42, align: 'center' });
  base.hLine(doc, y0 + 52, { x: sx + 20, w: CW * 0.42 - 40, color: C.ink, width: 0.6 });
  base.setText(doc, { size: 8.5, color: C.muted });
  doc.text('Authorised Signatory', sx, y0 + 56, { width: CW * 0.42, align: 'center' });

  base.finishPages(doc, company);
}

module.exports = { render };
