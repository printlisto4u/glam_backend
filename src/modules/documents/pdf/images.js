/** Loads remote images (Cloudinary logos / signatures) as PNG/JPEG buffers for PDFKit. */
const cache = new Map(); // url -> { buf, at }
const TTL = 10 * 60 * 1000;

/** PDFKit cannot read webp, so ask Cloudinary for a PNG rendition. */
function pdfFriendlyUrl(url) {
  if (/res\.cloudinary\.com/.test(url) && url.includes('/upload/') && !/\/upload\/[^/]*f_png/.test(url)) {
    return url.replace('/upload/', '/upload/f_png,w_900/');
  }
  return url;
}

async function fetchImage(url) {
  if (!url || typeof url !== 'string' || !/^https?:\/\//.test(url)) return null;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.buf;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(pdfFriendlyUrl(url), { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    // Accept only PNG / JPEG signatures
    const isPng = buf.slice(0, 4).toString('hex') === '89504e47';
    const isJpg = buf.slice(0, 2).toString('hex') === 'ffd8';
    if (!isPng && !isJpg) return null;
    cache.set(url, { buf, at: Date.now() });
    return buf;
  } catch {
    return null;
  }
}

/** @returns Map<url, Buffer> for every url that could be loaded */
async function loadImages(urls) {
  const unique = [...new Set(urls.filter(Boolean))];
  const out = new Map();
  await Promise.all(
    unique.map(async (u) => {
      const b = await fetchImage(u);
      if (b) out.set(u, b);
    })
  );
  return out;
}

module.exports = { loadImages, fetchImage };
