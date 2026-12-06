const base = require('./base');
const { fmtDate, partyRuns, drawBoxPair } = require('./detailed');
const { formatIN, amountInWords } = require('../../../utils/money');
const { COLS_PART_A, COLS_PART_B } = require('../../../constants/quotationTemplate');

const { C, M, CW } = base;
const rs = (p) => formatIN(p, { symbol: true });
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const FIXED_W = { sn: 30, sku: 92, hsn: 52, qty: 44, unit: 38, rate: 72, discount: 44, gst: 40, amount: 82, total: 82 };

const dmy = (d) => {
  const ist = new Date(new Date(d).getTime() + 5.5 * 3600 * 1000);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${ist.getUTCFullYear()}`;
};

const str = (v) => (v === undefined || v === null ? '' : String(v));

/** Tender-style 4-page quotation. `images` is a Map<url, Buffer>. */
function render(doc, d, s, images) {
  const company = s.company || {};
  const buyer = d.customerSnapshot || {};

  const tokens = {
    product: d.productName || '',
    systemType: d.systemType || '',
    docNo: d.number || '',
    date: fmtDate(d.date),
    dateSlash: dmy(d.date),
    buyerName: buyer.name || 'Buyer',
    buyerGstin: buyer.gstin || '-',
    companyName: (company.name || 'GLAM SUGGA ENTERPRISES').toUpperCase(),
    companyGstin: company.gstin || '',
  };
  const sub = (v) => str(v).replace(/\{(\w+)\}/g, (m, k) => (k in tokens ? tokens[k] : m)).replace(/[ ]{2,}/g, ' ').trim();

  const brandBuf = d.brandLogo?.url ? images.get(d.brandLogo.url) : null;

  /* ---------- parts & items ---------- */
  const parts = (d.parts && d.parts.length ? d.parts : [
    { code: 'A', title: 'Supply of Equipment', columns: COLS_PART_A, grandLabel: 'Grand Total', totalLabel: 'Total (Taxable Value)', summaryLabel: 'Equipment', hsn: '' },
  ]).map((p) => ({ ...p, columns: p.columns && p.columns.length ? p.columns : p.lumpSum ? COLS_PART_B : COLS_PART_A }));
  const firstCode = parts[0].code;
  const itemsOf = (p) => (d.items || []).filter((it) => (it.part || firstCode) === p.code);

  const calc = (items) => {
    const t = { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
    items.forEach((i) => {
      t.taxable += i.taxableValue || 0;
      t.cgst += i.cgst || 0;
      t.sgst += i.sgst || 0;
      t.igst += i.igst || 0;
      t.total += i.total || 0;
    });
    return t;
  };
  const gstLabel = (items) => {
    const r = [...new Set(items.filter((i) => i.gstPercent > 0).map((i) => i.gstPercent))];
    return r.length === 1 ? ` @ ${r[0] / (d.interState ? 1 : 2)}%` : '';
  };
  const igstLabel = (items) => {
    const r = [...new Set(items.filter((i) => i.gstPercent > 0).map((i) => i.gstPercent))];
    return r.length === 1 ? ` @ ${r[0]}%` : '';
  };

  /* ---------- header (every page) ---------- */
  const header = (compact) => {
    const top = M;
    const logoH = base.drawLogo(doc, M, top, 130);
    let y = top;
    if (brandBuf) {
      try {
        doc.image(brandBuf, M + CW - 130, y, { fit: [130, 34], align: 'right', valign: 'top' });
        y += 38;
      } catch {
        /* ignore unreadable image */
      }
    }
    base.setText(doc, { font: 'Bold', size: 9 });
    doc.text(`Quotation No.: ${d.number}`, M + CW / 2, y, { width: CW / 2, align: 'right', lineBreak: false });
    y += 12;
    base.setText(doc, { font: 'Bold', size: 9 });
    doc.text(`Date: ${fmtDate(d.date)}`, M + CW / 2, y, { width: CW / 2, align: 'right', lineBreak: false });
    y += 12;
    if (!compact && d.validTill) {
      base.setText(doc, { size: 9, color: C.muted });
      doc.text(`Valid till: ${fmtDate(d.validTill)}`, M + CW / 2, y, { width: CW / 2, align: 'right', lineBreak: false });
      y += 12;
    }
    const bottom = top + Math.max(logoH, y - top) + 8;
    base.brandRule(doc, bottom);
    doc.__contentTop = bottom + 12;
    doc.y = bottom + 12;
  };

  header(false);
  doc.on('pageAdded', () => header(true));

  /* ---------- helpers ---------- */
  const subHeading = (text) => {
    base.ensureSpace(doc, 50);
    base.setText(doc, { font: 'Bold', size: 10, color: C.red });
    doc.text(sub(text), M, doc.y + 4, { width: CW });
    doc.y += 4;
  };
  const note = (text, opts = {}) => {
    if (!text) return;
    base.setText(doc, { font: opts.italic === false ? 'Reg' : 'Ital', size: 8, color: C.muted });
    base.ensureSpace(doc, doc.heightOfString(sub(text), { width: CW }) + 6);
    doc.text(sub(text), M, doc.y + 3, { width: CW });
    doc.y += 5;
  };
  const bar = (title) => {
    if (sub(title)) base.sectionBar(doc, sub(title));
  };
  const weights = (cols) => {
    const total = cols.reduce((a, c) => a + (Number(c.weight) || 1), 0);
    return cols.map((c) => (CW * (Number(c.weight) || 1)) / total);
  };

  /* ---------- title block ---------- */
  base.setText(doc, { font: 'Bold', size: 20, color: C.red });
  doc.text('QUOTATION', M, doc.y, { width: CW, align: 'center' });
  if (d.subtitle) {
    base.setText(doc, { size: 9.5, color: C.muted });
    doc.text(sub(d.subtitle), M, doc.y + 1, { width: CW, align: 'center' });
  }
  doc.y += 8;

  /* ---------- details table ---------- */
  const rows = [
    ['Quotation Number', d.number],
    ['Quotation Date', fmtDate(d.date)],
  ];
  if (d.validTill) rows.push(['Valid Till', fmtDate(d.validTill)]);
  (d.details || []).forEach((r) => rows.push([sub(r.label), sub(r.value)]));
  rows.push(['Supply Type', d.interState ? 'Inter-State \u2013 IGST' : 'Intra-State \u2013 CGST + SGST']);
  if (d.placeOfSupply) rows.push(['Place of Supply', sub(d.placeOfSupply)]);
  if (d.referenceNo) rows.push(['Reference', sub(d.referenceNo)]);

  const lw = CW * 0.17;
  const vw = CW * 0.33;
  for (let i = 0; i < rows.length; i += 2) {
    const a = rows[i];
    const b = rows[i + 1];
    const h = Math.max(base.runsHeight(doc, [{ text: str(a[1]), size: 8.5 }], vw - 8), b ? base.runsHeight(doc, [{ text: str(b[1]), size: 8.5 }], vw - 8) : 0, 12) + 6;
    base.ensureSpace(doc, h + 6);
    const y = doc.y;
    [[M, lw, a[0], true], [M + lw, vw, a[1], false], [M + lw + vw, lw, b ? b[0] : '', true], [M + 2 * lw + vw, vw, b ? b[1] : '', false]].forEach(([x, w, text, isLabel]) => {
      if (isLabel) doc.save().rect(x, y, w, h).fill(C.tint).restore();
      doc.save().rect(x, y, w, h).lineWidth(0.6).strokeColor(C.line).stroke().restore();
      base.setText(doc, { font: isLabel ? 'Bold' : 'Reg', size: 8.5 });
      doc.text(str(text), x + 4, y + 4, { width: w - 8 });
    });
    doc.y = y + h;
  }
  doc.y += 10;

  /* ---------- buyer / vendor, bill-to / ship-to ---------- */
  drawBoxPair(
    doc,
    { title: 'Buyer', runs: partyRuns(buyer) },
    {
      title: 'Vendor / Supplier',
      runs: partyRuns({
        name: company.name, address: company.address, gstin: company.gstin, pan: company.pan,
        phone: (company.phone || []).map((p) => `+91 ${String(p).replace(/^\+?91/, '')}`).join(' / '), email: company.email,
      }),
    }
  );
  const billSrc = d.billTo && d.billTo.name ? d.billTo : buyer;
  const billRuns = [
    { text: str(billSrc.name).toUpperCase(), bold: true, size: 9 },
    { text: str(billSrc.address), size: 8.5 },
    ...(billSrc.gstin ? [{ text: `GSTIN: ${billSrc.gstin}${billSrc.stateCode ? `  |  State Code: ${billSrc.stateCode}` : ''}`, bold: true, size: 8.5 }] : []),
  ];
  drawBoxPair(
    doc,
    { title: 'Bill To', runs: billRuns },
    {
      title: 'Ship To / Consignee (Project Site)',
      runs: [
        { text: str(d.shipTo?.name || buyer.name).toUpperCase(), bold: true, size: 9 },
        { text: str(d.shipTo?.address || buyer.address), size: 8.5 },
        ...(d.shipTo?.contact ? [{ text: `Site Contact: ${d.shipTo.contact}`, bold: true, size: 8.5 }] : []),
      ],
    }
  );

  if (d.introNote) {
    base.setText(doc, { size: 9 });
    const text = sub(d.introNote);
    base.ensureSpace(doc, doc.heightOfString(text, { width: CW }) + 10);
    doc.text(text, M, doc.y, { width: CW, align: 'justify' });
    doc.y += 8;
  }

  /* ---------- block renderers ---------- */
  const R = {};

  R.table = (b) => {
    const cols = (b.columns && b.columns.length ? b.columns : [{ label: '' }]);
    const w = weights(cols);
    const columns = cols.map((c, i) => ({ key: `c${i}`, label: sub(c.label), width: w[i], align: c.align || 'left' }));
    bar(b.title);
    const tRows = (b.rows || []).map((r) => ({ type: 'item', cells: Object.fromEntries(columns.map((c, i) => [c.key, sub((r || [])[i])])) }));
    if (!tRows.length) tRows.push({ type: 'item', cells: {} });
    base.drawTable(doc, { columns, rows: tRows, grid: 'light-v', padY: 3 });
    note(b.note);
    doc.y += 8;
  };

  R.clauses = (b) => {
    bar(b.title);
    const columns = [{ key: 'l', label: '', width: 128 }, { key: 't', label: '', width: CW - 128 }];
    const tRows = (b.rows || []).map((r) => ({ type: 'item', cells: { l: [{ text: sub(r.label), bold: true, size: 8.5 }], t: [{ text: sub(r.text), size: 8.5 }] } }));
    base.drawTable(doc, { columns, rows: tRows, grid: 'light', noHeader: true, padY: 3 });
    note(b.note);
    doc.y += 8;
  };

  R.bullets = (b) => {
    bar(b.title);
    doc.y += 4;
    (b.items || []).forEach((t) => {
      const text = sub(t);
      if (!text) return;
      base.setText(doc, { size: 8.5 });
      base.ensureSpace(doc, doc.heightOfString(text, { width: CW - 20 }) + 6);
      const y = doc.y;
      doc.text('\u2022', M + 6, y, { width: 10, lineBreak: false });
      doc.text(text, M + 18, y, { width: CW - 22 });
      doc.y += 2;
    });
    note(b.note);
    doc.y += 8;
  };

  R.text = (b) => {
    bar(b.title);
    doc.y += 4;
    str(b.body).split('\n').filter((l) => l.trim()).forEach((l) => {
      base.setText(doc, { size: 8.5 });
      base.ensureSpace(doc, doc.heightOfString(sub(l), { width: CW }) + 6);
      doc.text(sub(l), M, doc.y, { width: CW, align: 'justify' });
      doc.y += 3;
    });
    doc.y += 8;
  };

  R.bank = (b) => {
    bar(b.title);
    const bank = company.bank || {};
    const kv = [
      ['Beneficiary Name', bank.accountName || company.name], ['Bank', bank.name], ['Account Number', bank.accountNumber],
      ['IFSC', bank.ifsc], ['Branch', bank.branch], ['UPI', bank.upi],
    ].filter(([, v]) => v);
    const columns = [{ key: 'k', label: '', width: 150 }, { key: 'v', label: '', width: CW - 150 }];
    base.drawTable(doc, {
      columns, noHeader: true, grid: 'light', padY: 3,
      rows: kv.map(([k, v]) => ({ type: 'item', cells: { k: [{ text: k, bold: true, size: 8.5 }], v: [{ text: sub(v), size: 8.5 }] } })),
    });
    note(b.note);
    doc.y += 8;
  };

  R.authorisation = (b) => {
    base.ensureSpace(doc, 126 + 60);
    bar(b.title);
    doc.y += 6;
    const signers = (b.signers || []).slice(0, 4);
    if (!signers.length) return;
    const gap = 10;
    const w = (CW - gap * (signers.length - 1)) / signers.length;
    const h = 120;
    base.ensureSpace(doc, h + 10);
    const y = doc.y;
    signers.forEach((sg, i) => {
      const x = M + i * (w + gap);
      doc.save().rect(x, y, w, h).lineWidth(0.7).strokeColor(C.line).stroke().restore();
      const buf = sg.signature?.url ? images.get(sg.signature.url) : null;
      if (buf) {
        try {
          doc.image(buf, x + 10, y + 6, { fit: [w - 20, 46], align: 'center', valign: 'center' });
        } catch {
          /* ignore */
        }
      }
      base.hLine(doc, y + 58, { x: x + 8, w: w - 16, color: C.line, width: 0.5 });
      base.setText(doc, { font: 'Bold', size: 9 });
      doc.text(sub(sg.role), x + 8, y + 64, { width: w - 16 });
      base.setText(doc, { size: 8.5 });
      doc.text(sub(sg.dept), x + 8, doc.y, { width: w - 16 });
      doc.text(`Name: ${sub(sg.name)}`, x + 8, doc.y + 2, { width: w - 16 });
      doc.text(`Date: ${sub(sg.date)}`, x + 8, doc.y + 1, { width: w - 16 });
    });
    doc.y = y + h + 12;
  };

  R.acceptance = (b) => {
    const text = sub(b.body);
    base.setText(doc, { size: 8.5 });
    const h = doc.heightOfString(text, { width: CW - 16 }) + 62;
    base.ensureSpace(doc, h + 60);
    bar(b.title);
    doc.y += 4;
    const y = doc.y;
    doc.save().rect(M, y, CW, h).lineWidth(0.7).strokeColor(C.line).stroke().restore();
    base.setText(doc, { size: 8.5 });
    doc.text(text, M + 8, y + 8, { width: CW - 16, align: 'justify' });
    const ly = y + h - 24;
    const third = (CW - 16) / 3;
    ['Authorised Signatory', 'Name & Designation', 'Date / Seal'].forEach((label, i) => {
      const x = M + 8 + i * third;
      base.hLine(doc, ly, { x, w: third - 14, color: C.ink, width: 0.5 });
      base.setText(doc, { size: 8, color: C.muted });
      doc.text(label, x, ly + 3, { width: third - 14, lineBreak: false });
    });
    doc.y = y + h + 10;
    base.setText(doc, { font: 'Ital', size: 8.5, color: C.muted });
    doc.text('\u2014 End of Quotation \u2014', M, doc.y, { width: CW, align: 'center' });
  };

  R.pagebreak = () => {
    if (doc.y > (doc.__contentTop || 0) + 4) doc.addPage();
  };

  R.summary = (b) => {
    const t = d.totals || {};
    const lines = [];
    parts.forEach((p) => {
      const items = itemsOf(p);
      const c = calc(items);
      const code = p.code;
      if (p.lumpSum) {
        lines.push([`Part ${code} \u2013 ${sub(p.summaryLabel || p.title)} (Lump Sum, inclusive of all taxes)`, c.total, 'row']);
      } else {
        lines.push([`Part ${code} \u2013 ${sub(p.summaryLabel || p.title)}: Taxable Value`, c.taxable, 'row']);
        if (d.interState) lines.push([`Add: IGST${igstLabel(items)}`, c.igst, 'sub']);
        else {
          lines.push([`Add: CGST${gstLabel(items)}`, c.cgst, 'sub']);
          lines.push([`Add: SGST${gstLabel(items)}`, c.sgst, 'sub']);
        }
        lines.push([`Part ${code} \u2013 Total (incl. GST)`, c.total, 'strong']);
      }
    });
    if (t.discount) lines.unshift([`Discount already included in the rates below`, t.discount, 'row']);
    if (t.roundOff) lines.push(['Round Off', t.roundOff, 'sub']);

    base.ensureSpace(doc, lines.length * 17 + 70);
    lines.forEach(([label, val, kind]) => {
      const y = doc.y;
      base.setText(doc, { font: kind === 'strong' ? 'Bold' : 'Reg', size: 9 });
      doc.text(label, M + (kind === 'sub' ? 22 : 8), y + 2, { width: CW * 0.78, lineBreak: false });
      doc.text(val < 0 ? `- ${rs(-val)}` : rs(val), M, y + 2, { width: CW - 10, align: 'right', lineBreak: false });
      base.hLine(doc, y + 15, { color: C.line });
      doc.y = y + 15;
    });
    const codes = parts.map((p) => p.code).join(' + ');
    const barY = doc.y;
    doc.save().rect(M, barY, CW, 22).fill(C.red).restore();
    base.setText(doc, { font: 'Bold', size: 10, color: C.white });
    doc.text(`TOTAL QUOTATION VALUE (${codes})`, M + 8, barY + 6, { width: CW * 0.7, lineBreak: false });
    doc.text(rs(t.grandTotal), M, barY + 6, { width: CW - 10, align: 'right', lineBreak: false });
    doc.y = barY + 28;
    base.setText(doc, { font: 'Ital', size: 9 });
    doc.text(`In words: ${amountInWords(t.grandTotal)}`, M, doc.y, { width: CW });
    if (b.note) {
      base.setText(doc, { size: 8.5 });
      doc.text(sub(b.note), M, doc.y + 2, { width: CW });
    }
    doc.y += 10;
  };

  R.priceSchedule = (b) => {
    bar(b.title || '1. PRICE SCHEDULE');
    const inter = d.interState;
    const columns = inter
      ? [
          { key: 'part', label: 'Part', width: 38, align: 'center' }, { key: 'desc', label: 'Description', width: CW - 38 - 55 - 80 - 70 - 82 },
          { key: 'hsn', label: 'HSN/SAC*', width: 55, align: 'center' }, { key: 'taxable', label: 'Taxable (\u20B9)', width: 80, align: 'right' },
          { key: 'igst', label: 'IGST (\u20B9)', width: 70, align: 'right' }, { key: 'total', label: 'Total (\u20B9)', width: 82, align: 'right' },
        ]
      : [
          { key: 'part', label: 'Part', width: 38, align: 'center' }, { key: 'desc', label: 'Description', width: CW - 38 - 55 - 74 - 60 - 60 - 76 },
          { key: 'hsn', label: 'HSN/SAC*', width: 55, align: 'center' }, { key: 'taxable', label: 'Taxable (\u20B9)', width: 74, align: 'right' },
          { key: 'cgst', label: 'CGST (\u20B9)', width: 60, align: 'right' }, { key: 'sgst', label: 'SGST (\u20B9)', width: 60, align: 'right' },
          { key: 'total', label: 'Total (\u20B9)', width: 76, align: 'right' },
        ];
    const tRows = parts.map((p) => {
      const c = calc(itemsOf(p));
      return {
        type: 'item',
        cells: {
          part: [{ text: p.code, bold: true, size: 9 }],
          desc: [{ text: sub(p.title), bold: true, size: 8.5 }, ...(p.description ? [{ text: sub(p.description), size: 8 }] : [])],
          hsn: p.hsn || '',
          taxable: p.lumpSum ? 'Lump sum' : formatIN(c.taxable),
          cgst: p.lumpSum ? 'Included' : formatIN(c.cgst),
          sgst: p.lumpSum ? 'Included' : formatIN(c.sgst),
          igst: p.lumpSum ? 'Included' : formatIN(c.igst),
          total: formatIN(c.total),
        },
      };
    });
    tRows.push({ type: 'label', text: 'TOTAL', spanTo: columns.length - 1, fill: C.tint, cells: { total: rs((d.totals || {}).grandTotal) } });
    base.drawTable(doc, { columns, rows: tRows, grid: 'light', padY: 3 });
    note(b.note);
    doc.y += 8;
  };

  R.boq = (b) => {
    bar(b.title || '2. BILL OF QUANTITIES & RATES');
    parts.forEach((p) => {
      const items = itemsOf(p);
      const cols = p.columns;
      const hasUnit = cols.some((c) => c.key === 'unit');
      const widths = cols.map((c) => FIXED_W[c.key] || 80);
      const nameIdx = cols.findIndex((c) => c.key === 'name');
      if (nameIdx >= 0) {
        const others = widths.reduce((a, w, i) => (i === nameIdx ? a : a + w), 0);
        widths[nameIdx] = Math.max(110, CW - others);
      }
      const sum = widths.reduce((a, w) => a + w, 0);
      const columns = cols.map((c, i) => ({
        key: c.key, label: sub(c.label), width: (widths[i] * CW) / sum,
        align: ['qty', 'unit', 'sn', 'hsn', 'discount', 'gst'].includes(c.key) ? 'center' : ['rate', 'amount', 'total'].includes(c.key) ? 'right' : 'left',
      }));

      subHeading(p.boqHeading || `Part ${p.code} \u2013 ${p.title}`);

      const tRows = [];
      let lastGroup = null;
      let gi = -1;
      let n = 0;
      items.forEach((it) => {
        const g = it.group || null;
        if (g !== lastGroup) {
          lastGroup = g;
          n = 0;
          if (g) {
            gi += 1;
            const text = /^[A-Z]\.\s/.test(g) ? g : `${LETTERS[gi % 26]}. ${g}`;
            tRows.push({ type: 'group', text: sub(text), fill: C.tint });
          }
        }
        n += 1;
        const cells = {};
        cols.forEach((c) => {
          switch (c.key) {
            case 'sn': cells.sn = String(n); break;
            case 'sku': cells.sku = str(it.sku); break;
            case 'name': cells.name = [{ text: sub(it.name), bold: true, size: 8.5 }, ...(it.description ? [{ text: sub(it.description), size: 8 }] : [])]; break;
            case 'hsn': cells.hsn = str(it.hsn); break;
            case 'qty': cells.qty = hasUnit ? str(it.qty) : `${it.qty} ${str(it.unit)}`.trim(); break;
            case 'unit': cells.unit = str(it.unit); break;
            case 'rate': cells.rate = formatIN(it.rate); break;
            case 'discount': cells.discount = it.discountPercent ? `${it.discountPercent}%` : '-'; break;
            case 'gst': cells.gst = `${it.gstPercent}%`; break;
            case 'amount': cells.amount = formatIN(it.taxableValue); break;
            case 'total': cells.total = formatIN(it.total); break;
            default: cells[c.key] = sub(it.extra?.[c.key]);
          }
        });
        tRows.push({ type: 'item', cells });
      });
      if (!tRows.length) tRows.push({ type: 'item', cells: {} });

      const c = calc(items);
      const amountIdx = Math.max(0, cols.findIndex((x) => x.key === 'amount'));
      const spanTo = amountIdx > 0 ? amountIdx : Math.max(1, cols.length - 1);
      const valKey = cols[spanTo]?.key || 'amount';
      const lab = (text, val, fill) => ({ type: 'label', text: sub(text), spanTo, fill, cells: { [valKey]: val } });
      if (p.lumpSum) {
        tRows.push(lab(p.grandLabel || `Total \u2013 Part ${p.code}`, formatIN(c.total), C.tint));
      } else {
        tRows.push(lab(p.totalLabel || 'Total (Taxable Value)', formatIN(c.taxable)));
        if (d.interState) tRows.push(lab(`IGST${igstLabel(items)}`, formatIN(c.igst)));
        else {
          tRows.push(lab(`CGST${gstLabel(items)}`, formatIN(c.cgst)));
          tRows.push(lab(`SGST${gstLabel(items)}`, formatIN(c.sgst)));
        }
        tRows.push(lab(p.grandLabel || `Grand Total \u2013 Part ${p.code}`, formatIN(c.total), C.tint));
      }
      base.drawTable(doc, { columns, rows: tRows, grid: 'light', padY: 3 });
      note(p.footnote);
      doc.y += 8;
    });
  };

  const sections = Array.isArray(d.sections) ? d.sections : [];
  sections.forEach((b) => {
    const fn = R[b && b.type];
    if (fn) fn(b);
  });

  base.finishPages(doc, company);
}

/** Image URLs that must be loaded before rendering. */
function imageUrls(d) {
  const urls = [d.brandLogo?.url];
  (d.sections || []).forEach((b) => (b?.signers || []).forEach((s) => urls.push(s?.signature?.url)));
  return urls;
}

module.exports = { render, imageUrls };
