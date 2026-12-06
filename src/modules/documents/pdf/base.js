const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

const ASSETS = path.join(__dirname, '../../../../assets');
const LOGO = path.join(ASSETS, 'logo.png');

const C = {
  red: '#B5302B',
  orange: '#E8793A',
  ink: '#1F2430',
  muted: '#5B6070',
  line: '#C9CDD6',
  tint: '#F2F4F8',
  teal: '#A9DDD7',
  white: '#FFFFFF',
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 36;
const CW = PAGE_W - M * 2; // content width
const BOTTOM = 70; // reserved for footer

function newDoc(title) {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: M, left: M, right: M, bottom: BOTTOM },
    bufferPages: true,
    info: { Title: title, Author: 'Glam Sugga Enterprises' },
  });
  doc.registerFont('Reg', path.join(ASSETS, 'fonts/NotoSans-Regular.ttf'));
  doc.registerFont('Bold', path.join(ASSETS, 'fonts/NotoSans-Bold.ttf'));
  doc.registerFont('Ital', path.join(ASSETS, 'fonts/NotoSans-Italic.ttf'));
  return doc;
}

const maxY = (doc) => PAGE_H - doc.page.margins.bottom;

function setText(doc, { font = 'Reg', size = 9, color = C.ink } = {}) {
  doc.font(font).fontSize(size).fillColor(color);
}

function hLine(doc, y, { x = M, w = CW, color = C.line, width = 0.7 } = {}) {
  doc.save().moveTo(x, y).lineTo(x + w, y).lineWidth(width).strokeColor(color).stroke().restore();
}

/** Red rule with an orange tail, as in the sample documents. */
function brandRule(doc, y) {
  doc.save().rect(M, y, CW * 0.88, 2.2).fill(C.red).restore();
  doc.save().rect(M + CW * 0.88, y, CW * 0.12, 2.2).fill(C.orange).restore();
}

function drawLogo(doc, x, y, width = 135) {
  if (fs.existsSync(LOGO)) doc.image(LOGO, x, y, { width });
  else {
    setText(doc, { font: 'Bold', size: 16, color: C.red });
    doc.text('Glam Sugga Enterprises', x, y);
  }
  return width * (320 / 1024);
}

/** Header: logo on the left, key/value lines on the right. Returns y below the header. */
function drawHeader(doc, rightLines) {
  const top = M;
  const logoH = drawLogo(doc, M, top);
  let y = top + 2;
  rightLines.forEach(({ text, bold, color }) => {
    setText(doc, { font: bold ? 'Bold' : 'Reg', size: 9, color: color || C.ink });
    doc.text(text, M + CW / 2, y, { width: CW / 2, align: 'right', lineBreak: false });
    y += 13;
  });
  const bottom = top + Math.max(logoH, y - top) + 8;
  brandRule(doc, bottom);
  return bottom + 12;
}

/** Footer + "Page x of y" on every buffered page. */
function finishPages(doc, company, { numberLabel } = {}) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // allow drawing in the footer zone without auto page-break

    const fy = PAGE_H - 52;
    brandRule(doc, fy - 6);
    setText(doc, { size: 7.5, color: C.muted });
    const addr = [company.address].filter(Boolean).join(' ');
    doc.text(addr, M, fy + 2, { width: CW * 0.62, lineBreak: true, height: 22 });
    const contact = [company.phone?.length ? `Contact: ${company.phone.map((p) => `+91 ${String(p).replace(/^\+?91/, '').trim()}`).join(' / ')}` : '', company.gstin ? `GSTIN: ${company.gstin}` : '']
      .filter(Boolean)
      .join('\n');
    doc.text(contact, M + CW * 0.64, fy + 2, { width: CW * 0.36, align: 'right', lineBreak: true, height: 22 });

    setText(doc, { size: 8, color: C.muted });
    doc.text(`Page ${i - range.start + 1} of ${range.count}`, M + CW - 120, 20, { width: 120, align: 'right', lineBreak: false });
    if (numberLabel) doc.text(numberLabel, M, 20, { width: 220, lineBreak: false });

    doc.page.margins.bottom = savedBottom;
  }
}

function runsHeight(doc, runs, width) {
  let h = 0;
  runs.forEach((r) => {
    setText(doc, { font: r.bold ? 'Bold' : r.italic ? 'Ital' : 'Reg', size: r.size || 8.5 });
    h += doc.heightOfString(r.text || ' ', { width }) + (r.gap || 0);
  });
  return h;
}

function drawRuns(doc, runs, x, y, width, align = 'left') {
  let cy = y;
  runs.forEach((r) => {
    setText(doc, { font: r.bold ? 'Bold' : r.italic ? 'Ital' : 'Reg', size: r.size || 8.5, color: r.color || C.ink });
    doc.text(r.text || ' ', x, cy, { width, align });
    cy = doc.y + (r.gap || 0);
  });
}

/**
 * Generic table with auto page-breaks and repeated header.
 * columns: [{ key, label, width, align }]
 * rows: [{ type: 'item'|'group'|'label', cells: { key: string | runs[] }, text, fill, bold, spanTo }]
 */
function drawTable(doc, { columns, rows, headerFill = C.red, headerColor = C.white, headerSize = 8.5, grid = 'light', padX = 4, padY = 4, fontSize = 8.5, headerHeight, noHeader = false }) {
  const tableW = columns.reduce((s, c) => s + c.width, 0);
  const lineColor = grid === 'dark' ? '#222222' : C.line;
  const lw = grid === 'dark' ? 0.8 : 0.5;

  const colX = [];
  let acc = M;
  columns.forEach((c) => {
    colX.push(acc);
    acc += c.width;
  });

  const drawHead = () => {
    setText(doc, { font: 'Bold', size: headerSize, color: headerColor });
    let hh = headerHeight || 0;
    if (!hh) {
      columns.forEach((c) => {
        hh = Math.max(hh, doc.heightOfString(c.label, { width: c.width - padX * 2 }) + padY * 2);
      });
    }
    const y = doc.y;
    doc.save().rect(M, y, tableW, hh).fill(headerFill).restore();
    columns.forEach((c, i) => {
      setText(doc, { font: 'Bold', size: headerSize, color: headerColor });
      doc.text(c.label, colX[i] + padX, y + (hh - doc.heightOfString(c.label, { width: c.width - padX * 2 })) / 2, {
        width: c.width - padX * 2,
        align: c.align || 'left',
      });
    });
    if (grid === 'dark') {
      doc.save().rect(M, y, tableW, hh).lineWidth(lw).strokeColor(lineColor).stroke().restore();
      columns.forEach((_, i) => {
        if (i > 0) doc.save().moveTo(colX[i], y).lineTo(colX[i], y + hh).lineWidth(lw).strokeColor(lineColor).stroke().restore();
      });
    }
    doc.y = y + hh;
  };

  doc.x = M;
  if (!noHeader) drawHead();

  rows.forEach((row) => {
    const spanTo = row.spanTo || 0; // merge columns [0..spanTo-1] into one label cell
    const cellDefs = [];

    if (row.type === 'group') {
      cellDefs.push({ x: M, w: tableW, runs: [{ text: row.text, bold: true, size: fontSize + 0.5, color: row.color || C.ink }], align: 'left' });
    } else if (spanTo > 0) {
      const labelW = colX[spanTo] - M;
      cellDefs.push({ x: M, w: labelW, runs: [{ text: row.text, bold: row.bold !== false, size: fontSize, color: row.color }], align: row.align || 'right' });
      for (let i = spanTo; i < columns.length; i++) {
        const v = row.cells?.[columns[i].key];
        cellDefs.push({
          x: colX[i],
          w: columns[i].width,
          runs: Array.isArray(v) ? v : [{ text: v == null ? '' : String(v), bold: row.bold !== false, size: fontSize, color: row.color }],
          align: columns[i].align,
        });
      }
    } else {
      columns.forEach((c, i) => {
        const v = row.cells?.[c.key];
        cellDefs.push({
          x: colX[i],
          w: c.width,
          runs: Array.isArray(v) ? v : [{ text: v == null ? '' : String(v), bold: row.bold, size: fontSize, color: row.color }],
          align: c.align,
        });
      });
    }

    let rowH = 0;
    cellDefs.forEach((cd) => {
      rowH = Math.max(rowH, runsHeight(doc, cd.runs, cd.w - padX * 2) + padY * 2);
    });
    rowH = Math.max(rowH, row.minHeight || 0);

    // Keep a group heading together with at least its first item
    const needed = row.type === 'group' ? rowH + 46 : rowH;
    if (doc.y + needed > maxY(doc)) {
      doc.addPage();
      doc.y = doc.__contentTop || M + 60;
      if (!noHeader) drawHead();
    }

    const y = doc.y;
    if (row.fill) doc.save().rect(M, y, tableW, rowH).fill(row.fill).restore();

    cellDefs.forEach((cd) => drawRuns(doc, cd.runs, cd.x + padX, y + padY, cd.w - padX * 2, cd.align));

    if (grid === 'dark') {
      cellDefs.forEach((cd) => doc.save().rect(cd.x, y, cd.w, rowH).lineWidth(lw).strokeColor(lineColor).stroke().restore());
    } else {
      hLine(doc, y + rowH, { x: M, w: tableW, color: lineColor, width: lw });
      if (grid === 'light-v') {
        columns.forEach((_, i) => {
          if (i > 0) doc.save().moveTo(colX[i], y).lineTo(colX[i], y + rowH).lineWidth(lw).strokeColor(lineColor).stroke().restore();
        });
      }
    }
    doc.y = y + rowH;
  });

  return doc.y;
}

/** Ensure there is room for `h` points, otherwise start a new page. */
function ensureSpace(doc, h) {
  if (doc.y + h > maxY(doc)) {
    doc.addPage();
    doc.y = doc.__contentTop || M + 60;
  }
}

function sectionBar(doc, label, color = C.red) {
  ensureSpace(doc, 72); // keep the bar together with the first rows of its table
  const y = doc.y;
  doc.save().rect(M, y, CW, 20).fill(color).restore();
  setText(doc, { font: 'Bold', size: 10, color: C.white });
  doc.text(label, M + 8, y + 5, { width: CW - 16, lineBreak: false });
  doc.y = y + 20;
}

function streamToBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

module.exports = {
  C, M, CW, PAGE_W, PAGE_H,
  newDoc, setText, hLine, brandRule, drawLogo, drawHeader, finishPages,
  drawTable, drawRuns, runsHeight, ensureSpace, sectionBar, maxY, streamToBuffer,
};
