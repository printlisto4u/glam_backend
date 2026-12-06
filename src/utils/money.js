/** Money helpers. All stored amounts are integer paise. */

const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);

/** Indian digit grouping: 1234567.5 -> "12,34,567.50". Decimals only when paise != 0. */
function formatIN(paise, { symbol = false, forceDecimals = false } = {}) {
  const n = Math.round(Number(paise || 0));
  const neg = n < 0;
  const abs = Math.abs(n);
  const rupees = Math.floor(abs / 100);
  const ps = abs % 100;
  const s = String(rupees);
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  let out = rest ? `${rest},${last3}` : last3;
  if (ps || forceDecimals) out += `.${String(ps).padStart(2, '0')}`;
  return `${neg ? '-' : ''}${symbol ? '\u20B9 ' : ''}${out}`;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
  'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below1000(n) {
  const parts = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

/** Indian numbering words: "Rupees One Crore Thirteen Lakh ... Only" */
function amountInWords(paise) {
  const total = Math.round(Math.abs(Number(paise || 0)));
  let rupees = Math.floor(total / 100);
  const ps = total % 100;
  if (rupees === 0 && ps === 0) return 'Rupees Zero Only';

  const parts = [];
  const crore = Math.floor(rupees / 10000000);
  rupees %= 10000000;
  const lakh = Math.floor(rupees / 100000);
  rupees %= 100000;
  const thousand = Math.floor(rupees / 1000);
  rupees %= 1000;

  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (rupees) parts.push(below1000(rupees));

  let words = parts.length ? `Rupees ${parts.join(' ')}` : 'Rupees Zero';
  if (ps) words += ` and ${below1000(ps)} Paise`;
  return `${words} Only`;
}

module.exports = { toPaise, formatIN, amountInWords };
