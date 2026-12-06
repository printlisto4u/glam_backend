/**
 * Server-side document maths. The client never decides totals.
 * Inputs and outputs are integer paise. qty may be fractional.
 */
function computeDocument(items, { interState = false } = {}) {
  const totals = { subtotal: 0, discount: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, roundOff: 0, grandTotal: 0 };

  const computed = items.map((it) => {
    const qty = Number(it.qty) || 0;
    const rate = Math.round(Number(it.rate) || 0);
    const discountPercent = Number(it.discountPercent) || 0;
    const gstPercent = Number(it.gstPercent) || 0;

    const gross = Math.round(qty * rate);
    const discount = Math.round((gross * discountPercent) / 100);
    const taxableValue = gross - discount;
    const gst = Math.round((taxableValue * gstPercent) / 100);

    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    if (interState) {
      igst = gst;
    } else {
      cgst = Math.floor(gst / 2);
      sgst = gst - cgst;
    }

    totals.subtotal += gross;
    totals.discount += discount;
    totals.taxable += taxableValue;
    totals.cgst += cgst;
    totals.sgst += sgst;
    totals.igst += igst;

    return { ...it, qty, rate, discountPercent, gstPercent, taxableValue, cgst, sgst, igst, total: taxableValue + gst };
  });

  totals.tax = totals.cgst + totals.sgst + totals.igst;
  const exact = totals.taxable + totals.tax;
  const rounded = Math.round(exact / 100) * 100; // whole rupees
  totals.roundOff = rounded - exact;
  totals.grandTotal = rounded;

  return { items: computed, totals };
}

module.exports = { computeDocument };
