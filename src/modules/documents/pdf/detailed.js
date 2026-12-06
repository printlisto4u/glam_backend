const fs = require('fs');
const base = require('./base');
const { formatIN, amountInWords } = require('../../../utils/money');

const { C, M, CW } = base;

const fmtDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const ist = new Date(dt.getTime() + 5.5 * 3600 * 1000);
  return `${String(ist.getUTCDate()).padStart(2, '0')}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${ist.getUTCFullYear()}`;
};

const rs = (p) => formatIN(p, { symbol: true });

function partyRuns(p = {}, { includePan = true } = {}) {
  const runs = [{ text: (p.name || '').toUpperCase(), bold: true, size: 9 }];
  if (p.address) runs.push({ text: p.address, size: 8.5 });
  if (p.gstin) runs.push({ text: `GSTIN: ${p.gstin}`, bold: true, size: 8.5 });
  if (includePan && p.pan) runs.push({ text: `PAN: ${p.pan}`, bold: true, size: 8.5 });
  const contact = [p.phone && `Tel: ${p.phone}`, p.email].filter(Boolean).join(' / ');
  if (contact) runs.push({ text: contact, size: 8.5 });
  return runs;
}

function drawBoxPair(doc, left, right) {
  const gap = 12;
  const w = (CW - gap) / 2;
  const pad = 8;
  const headH = 18;
  const measure = (b) => headH + base.runsHeight(doc, b.runs, w - pad * 2) + pad;
  const h = Math.max(measure(left), right ? measure(right) : 0);

  base.ensureSpace(doc, h + 10);
  const y = doc.y;
  [left, right].forEach((b, i) => {
    if (!b) return;
    const x = M + i * (w + gap);
    doc.save().rect(x, y, w, h).lineWidth(0.7).strokeColor(C.line).stroke().restore();
    doc.save().rect(x, y, w, headH).fill(C.tint).restore();
    base.setText(doc, { font: 'Bold', size: 8.5, color: C.red });
    doc.text(b.title.toUpperCase(), x + pad, y + 5, { width: w - pad * 2, lineBreak: false, characterSpacing: 0.6 });
    base.drawRuns(doc, b.runs, x + pad, y + headH + 4, w - pad * 2);
  });
  doc.y = y + h + 10;
}

/** @param kind 'quotation' | 'bill' */
function render(doc, d, s, kind) {
  const company = s.company || {};
  const isBill = kind === 'bill';
  const title = isBill ? 'TAX INVOICE' : 'QUOTATION';
  const numLabel = isBill ? 'Invoice No.' : 'Quotation No.';
  const party = (isBill ? d.customerSnapshot : d.customerSnapshot) || {};

  // ----- Header -----
  const right = [
    { text: `${numLabel}: ${d.number}`, bold: true },
    { text: `Date: ${fmtDate(d.date)}`, bold: true },
  ];
  if (!isBill && d.validTill) right.push({ text: `Valid till: ${fmtDate(d.validTill)}`, color: C.muted });
  if (isBill && d.dueDate) right.push({ text: `Due date: ${fmtDate(d.dueDate)}`, color: C.muted });
  const afterHeader = base.drawHeader(doc, right);
  doc.__contentTop = afterHeader;
  doc.y = afterHeader;

  // Repeat compact header on following pages
  doc.on('pageAdded', () => {
    const top = base.drawHeader(doc, [{ text: `${numLabel}: ${d.number}`, bold: true }, { text: `Date: ${fmtDate(d.date)}` }]);
    doc.__contentTop = top;
    doc.y = top;
  });

  // ----- Title -----
  base.setText(doc, { font: 'Bold', size: 20, color: C.red });
  doc.text(title, M, doc.y, { width: CW, align: 'center' });
  if (d.subtitle) {
    base.setText(doc, { size: 9.5, color: C.muted });
    doc.text(d.subtitle, M, doc.y + 1, { width: CW, align: 'center' });
  }
  doc.y += 8;

  // ----- Details table (label/value pairs, two per row) -----
  const rows = [
    [numLabel.replace('.', ''), d.number],
    ['Date', fmtDate(d.date)],
  ];
  if (!isBill && d.validTill) rows.push(['Valid Till', fmtDate(d.validTill)]);
  if (isBill && d.dueDate) rows.push(['Due Date', fmtDate(d.dueDate)]);
  if (d.referenceNo) rows.push(['Reference', d.referenceNo]);
  if (d.placeOfSupply) rows.push(['Place of Supply', d.placeOfSupply]);
  rows.push(['Supply Type', d.interState ? 'Inter-State - IGST' : 'Intra-State - CGST + SGST']);
  (d.details || []).forEach((r) => rows.push([r.label, r.value]));

  const lw = CW * 0.17;
  const vw = CW * 0.33;
  for (let i = 0; i < rows.length; i += 2) {
    const a = rows[i];
    const b = rows[i + 1];
    const runsA = [{ text: String(a[1] ?? ''), size: 8.5 }];
    const runsB = b ? [{ text: String(b[1] ?? ''), size: 8.5 }] : [];
    const h = Math.max(base.runsHeight(doc, runsA, vw - 8), b ? base.runsHeight(doc, runsB, vw - 8) : 0, 12) + 8;
    base.ensureSpace(doc, h + 6);
    const y = doc.y;
    const cells = [
      [M, lw, a[0], true],
      [M + lw, vw, a[1], false],
      [M + lw + vw, lw, b ? b[0] : '', true],
      [M + 2 * lw + vw, vw, b ? b[1] : '', false],
    ];
    cells.forEach(([x, w, text, isLabel]) => {
      if (isLabel) doc.save().rect(x, y, w, h).fill(C.tint).restore();
      doc.save().rect(x, y, w, h).lineWidth(0.6).strokeColor(C.line).stroke().restore();
      base.setText(doc, { font: isLabel ? 'Bold' : 'Reg', size: 8.5 });
      doc.text(String(text ?? ''), x + 4, y + 4, { width: w - 8 });
    });
    doc.y = y + h;
  }
  doc.y += 10;

  // ----- Parties -----
  const sellerRuns = partyRuns({
    name: company.name, address: company.address, gstin: company.gstin, pan: company.pan,
    phone: (company.phone || []).map((p) => `+91 ${String(p).replace(/^\+?91/, '')}`).join(' / '), email: company.email,
  });
  drawBoxPair(
    doc,
    { title: isBill ? 'Seller' : 'From', runs: sellerRuns },
    { title: isBill ? 'Buyer / Customer' : 'To / Customer', runs: partyRuns(party) }
  );
  const hasBillShip = (d.billTo && d.billTo.name) || (d.shipTo && (d.shipTo.name || d.shipTo.address));
  if (hasBillShip) {
    drawBoxPair(
      doc,
      { title: 'Bill To', runs: partyRuns(d.billTo && d.billTo.name ? d.billTo : party) },
      {
        title: 'Ship To / Consignee',
        runs: [
          { text: (d.shipTo?.name || party.name || '').toUpperCase(), bold: true, size: 9 },
          { text: d.shipTo?.address || party.address || '', size: 8.5 },
          ...(d.shipTo?.contact ? [{ text: `Site Contact: ${d.shipTo.contact}`, size: 8.5, bold: true }] : []),
        ],
      }
    );
  }

  // ----- Intro paragraph -----
  if (d.introTitle || d.introNote) {
    base.setText(doc, { size: 9 });
    const text = [d.introTitle && d.introTitle.toUpperCase(), d.introNote].filter(Boolean).join('\n');
    base.ensureSpace(doc, doc.heightOfString(text, { width: CW }) + 10);
    doc.text(text, M, doc.y, { width: CW, align: 'justify' });
    doc.y += 8;
  }

  // ----- Summary -----
  const t = d.totals || {};
  const summary = [['Taxable Value', t.taxable]];
  if (t.discount) summary.unshift(['Gross Amount', t.subtotal], ['Less: Discount', -t.discount]);
  if (d.interState) summary.push(['Add: IGST', t.igst]);
  else summary.push(['Add: CGST', t.cgst], ['Add: SGST', t.sgst]);
  if (t.roundOff) summary.push(['Round Off', t.roundOff]);

  base.ensureSpace(doc, summary.length * 17 + 60);
  summary.forEach(([label, val]) => {
    const y = doc.y;
    base.setText(doc, { size: 9 });
    doc.text(label, M + 8, y + 3, { width: CW * 0.7, lineBreak: false });
    doc.text(val < 0 ? `- ${rs(-val)}` : rs(val), M, y + 3, { width: CW - 10, align: 'right', lineBreak: false });
    base.hLine(doc, y + 17, { color: C.line });
    doc.y = y + 17;
  });
  const barY = doc.y;
  doc.save().rect(M, barY, CW, 22).fill(C.red).restore();
  base.setText(doc, { font: 'Bold', size: 10, color: C.white });
  doc.text(isBill ? 'GRAND TOTAL' : 'TOTAL QUOTATION VALUE', M + 8, barY + 6, { width: CW * 0.7, lineBreak: false });
  doc.text(rs(t.grandTotal), M, barY + 6, { width: CW - 10, align: 'right', lineBreak: false });
  doc.y = barY + 28;

  base.setText(doc, { font: 'Ital', size: 9 });
  doc.text(`In words: ${amountInWords(t.grandTotal)}`, M, doc.y, { width: CW });
  if (isBill) {
    doc.y += 4;
    base.setText(doc, { font: 'Bold', size: 9 });
    doc.text(
      `Paid: ${rs(d.amountPaid || 0)}     Balance Due: ${rs(Math.max(0, (t.grandTotal || 0) - (d.amountPaid || 0)))}     Status: ${(d.paymentStatus || 'unpaid').toUpperCase()}`,
      M, doc.y, { width: CW }
    );
  }
  doc.y += 10;

  // ----- Price schedule -----
  base.sectionBar(doc, '1. PRICE SCHEDULE');
  const cols = d.interState
    ? [
        { key: 'sn', label: '#', width: 24, align: 'center' },
        { key: 'desc', label: 'Description', width: 168 },
        { key: 'hsn', label: 'HSN/SAC', width: 44, align: 'center' },
        { key: 'qty', label: 'Qty', width: 40, align: 'center' },
        { key: 'rate', label: 'Rate (\u20B9)', width: 58, align: 'right' },
        { key: 'taxable', label: 'Taxable (\u20B9)', width: 62, align: 'right' },
        { key: 'igst', label: 'IGST (\u20B9)', width: 62, align: 'right' },
        { key: 'total', label: 'Total (\u20B9)', width: 65.28, align: 'right' },
      ]
    : [
        { key: 'sn', label: '#', width: 22, align: 'center' },
        { key: 'desc', label: 'Description', width: 150 },
        { key: 'hsn', label: 'HSN/SAC', width: 40, align: 'center' },
        { key: 'qty', label: 'Qty', width: 38, align: 'center' },
        { key: 'rate', label: 'Rate (\u20B9)', width: 54, align: 'right' },
        { key: 'taxable', label: 'Taxable (\u20B9)', width: 58, align: 'right' },
        { key: 'cgst', label: 'CGST (\u20B9)', width: 51, align: 'right' },
        { key: 'sgst', label: 'SGST (\u20B9)', width: 51, align: 'right' },
        { key: 'total', label: 'Total (\u20B9)', width: 59.28, align: 'right' },
      ];

  const tRows = [];
  let lastGroup = null;
  let n = 0;
  (d.items || []).forEach((it) => {
    if (it.group && it.group !== lastGroup) tRows.push({ type: 'group', text: it.group, fill: C.tint });
    lastGroup = it.group || null;
    n += 1;
    const gstLabel = it.gstPercent ? `GST ${it.gstPercent}%` : '';
    tRows.push({
      type: 'item',
      cells: {
        sn: String(n),
        desc: [
          { text: it.name, bold: true, size: 8.5 },
          ...(it.description ? [{ text: it.description, size: 8 }] : []),
          ...(it.discountPercent ? [{ text: `Discount ${it.discountPercent}%`, size: 7.5, color: C.muted }] : []),
          ...(gstLabel ? [{ text: gstLabel, size: 7.5, color: C.muted }] : []),
        ],
        hsn: it.hsn || '',
        qty: `${it.qty} ${it.unit || ''}`.trim(),
        rate: formatIN(it.rate),
        taxable: formatIN(it.taxableValue),
        cgst: formatIN(it.cgst),
        sgst: formatIN(it.sgst),
        igst: formatIN(it.igst),
        total: formatIN(it.total),
      },
    });
  });
  tRows.push({
    type: 'label', text: 'TOTAL', spanTo: cols.length - 1, fill: C.tint,
    cells: { total: rs(t.grandTotal) },
  });
  base.drawTable(doc, { columns: cols, rows: tRows, grid: 'light' });
  doc.y += 12;

  // ----- Notes -----
  if (d.notes) {
    base.setText(doc, { font: 'Bold', size: 9, color: C.red });
    base.ensureSpace(doc, 40);
    doc.text('Notes', M, doc.y);
    base.setText(doc, { size: 8.5 });
    doc.text(d.notes, M, doc.y + 1, { width: CW });
    doc.y += 8;
  }

  // ----- Terms -----
  const terms = d.terms || company.terms;
  if (terms) {
    base.sectionBar(doc, '2. TERMS & CONDITIONS');
    base.setText(doc, { size: 8.5 });
    const lines = String(terms).split('\n').filter((l) => l.trim());
    doc.y += 4;
    lines.forEach((l) => {
      base.ensureSpace(doc, 14);
      base.setText(doc, { size: 8.5 });
      doc.text(l, M + 4, doc.y, { width: CW - 8 });
      doc.y += 1.5;
    });
    doc.y += 6;
  }

  // ----- Bank + signature -----
  const bank = company.bank || {};
  const bankLines = [
    bank.name && `Bank: ${bank.name}`,
    bank.accountName && `A/c Name: ${bank.accountName}`,
    bank.accountNumber && `A/c No: ${bank.accountNumber}`,
    bank.ifsc && `IFSC: ${bank.ifsc}`,
    bank.branch && `Branch: ${bank.branch}`,
    bank.upi && `UPI: ${bank.upi}`,
  ].filter(Boolean);

  base.ensureSpace(doc, 100);
  const y0 = doc.y;
  if (bankLines.length) {
    base.setText(doc, { font: 'Bold', size: 9, color: C.red });
    doc.text('BANK DETAILS', M, y0);
    base.setText(doc, { size: 8.5 });
    doc.text(bankLines.join('\n'), M, y0 + 13, { width: CW * 0.5 });
  }
  const sx = M + CW * 0.58;
  base.setText(doc, { font: 'Bold', size: 9 });
  doc.text(`For ${company.name || 'GLAM SUGGA ENTERPRISES'}`.toUpperCase(), sx, y0, { width: CW * 0.42, align: 'center' });
  base.hLine(doc, y0 + 64, { x: sx + 20, w: CW * 0.42 - 40, color: C.ink, width: 0.6 });
  base.setText(doc, { size: 8.5, color: C.muted });
  doc.text('Authorised Signatory', sx, y0 + 68, { width: CW * 0.42, align: 'center' });

  base.finishPages(doc, company);
}

module.exports = { render, fmtDate, partyRuns, drawBoxPair };
