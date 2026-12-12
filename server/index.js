import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Simple in-memory cache
let cache = { data: null, ts: 0 };
const CACHE_MS = 60 * 1000;

function parseNumber(str) {
  if (str === null || str === undefined) return null;
  const cleaned = String(str).replace(/,/g, '').replace(/[^\d.\-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseTZS(str) {
  if (!str) return null;
  // "TSh2,740.00" or "TZS 2,740"
  const cleaned = String(str).replace(/TSh|TZS/gi, '').replace(/,/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseChangePct(str) {
  if (!str) return null;
  const cleaned = String(str).replace('%', '').replace(/,/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

async function fetchMansaMarkets() {
  const url = 'https://www.mansamarkets.com/tanzania';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; PesaTrack/1.0; +personal-finance-app)',
      'Accept': 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) throw new Error(`Mansa Markets fetch failed: ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const stocks = [];
  $('table tbody tr').each((i, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 5) return;

    // Structure observed:
    // td0: rank
    // td1: company name + symbol (link)
    // td2: price (TSh...)
    // td3: change
    // td4: change %
    // td5: volume
    // td6: turnover
    const rankText = $(tds[0]).text().trim();
    const nameBlock = $(tds[1]).text().trim();
    const link = $(tds[1]).find('a').attr('href') || '';
    const symbolFromLink = link.split('/').filter(Boolean).pop()?.toUpperCase() || '';

    // Actual structure: <a ...>NAME</a><span ...>SYMBOL</span>
    const nameEl = $(tds[1]).find('a').first();
    const symbolEl = $(tds[1]).find('span').first();
    const sym = (symbolEl.text().trim() || symbolFromLink).toUpperCase();
    let name = nameEl.text().trim();
    if (!name) {
      // fallback: strip symbol from combined text
      name = nameBlock;
      if (sym) name = name.replace(new RegExp(sym + '$', 'i'), '').trim();
    }

    const priceText = $(tds[2]).text().trim();
    const changeText = $(tds[3]).text().trim();
    const changePctText = $(tds[4]).text().trim();
    const volumeText = $(tds[5]) ? $(tds[5]).text().trim() : '';
    const turnoverText = $(tds[6]) ? $(tds[6]).text().trim() : '';

    const price = parseTZS(priceText);
    const change = parseTZS(changeText.replace('+', ''));
    const changePct = parseChangePct(changePctText);
    const volume = volumeText;
    const turnover = turnoverText;

    if (!sym) return;
    stocks.push({
      rank: parseNumber(rankText) || i + 1,
      symbol: sym,
      name: name || sym,
      price,
      priceText: priceText || null,
      change,
      changeText: changeText || null,
      changePct,
      changePctText: changePctText || null,
      volume: volume || null,
      turnover: turnover || null,
      currency: 'TZS',
      sourceUrl: `https://www.mansamarkets.com/tanzania/${sym.toLowerCase()}`,
    });
  });

  // Try to extract market status / updated time from page
  let marketStatus = null;
  let asOf = null;
  const statusText = $('body').text();
  if (/Market\s+Open/i.test(statusText)) marketStatus = 'open';
  else if (/Market\s+Closed/i.test(statusText)) marketStatus = 'closed';

  // Look for "as of" time
  const asOfMatch = html.match(/as of\s+([^<"']+)/i);
  if (asOfMatch) asOf = asOfMatch[1].trim();

  return {
    exchange: 'Dar es Salaam Stock Exchange (DSE)',
    country: 'Tanzania',
    currency: 'TZS',
    source: 'Mansa Markets (public market data)',
    sourceUrl: 'https://www.mansamarkets.com/tanzania',
    marketStatus,
    asOf,
    fetchedAt: new Date().toISOString(),
    count: stocks.length,
    stocks,
  };
}

async function fetchDSEFallback() {
  // Fallback: scrape dse.co.tz/en/all-equities ticker-like data isn't enough.
  // Try the homepage which has the full table in some views, or just return empty.
  // As a fallback we attempt to parse the all-equities page's embedded data.
  const url = 'https://dse.co.tz/en/all-equities';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; PesaTrack/1.0; +personal-finance-app)',
      'Accept': 'text/html',
    },
  });
  if (!res.ok) throw new Error(`DSE fetch failed: ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const stocks = [];
  $('table tbody tr').each((i, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 4) return;
    const symbol = $(tds[0]).text().trim().toUpperCase();
    const name = $(tds[1]).text().trim() || symbol;
    const price = parseNumber($(tds[2]).text());
    const change = parseNumber($(tds[3]).text());
    const changePct = parseChangePct($(tds[4])?.text());
    if (!symbol) return;
    stocks.push({ rank: i + 1, symbol, name, price, change, changePct, currency: 'TZS' });
  });

  return {
    exchange: 'Dar es Salaam Stock Exchange (DSE)',
    country: 'Tanzania',
    currency: 'TZS',
    source: 'DSE (dse.co.tz)',
    sourceUrl: 'https://dse.co.tz/en/all-equities',
    marketStatus: null,
    asOf: null,
    fetchedAt: new Date().toISOString(),
    count: stocks.length,
    stocks,
  };
}

app.get('/api/market/dse', async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    const now = Date.now();
    if (!force && cache.data && (now - cache.ts) < CACHE_MS) {
      return res.json({ ...cache.data, cached: true, cacheAgeSeconds: Math.round((now - cache.ts) / 1000) });
    }

    let data;
    let error = null;
    try {
      data = await fetchMansaMarkets();
      if (!data.stocks || data.stocks.length === 0) {
        throw new Error('No stocks parsed from Mansa Markets');
      }
    } catch (e) {
      error = e.message;
      console.error('Mansa Markets scrape failed, trying DSE fallback:', e.message);
      try {
        data = await fetchDSEFallback();
        data.fallback = true;
        data.primaryError = error;
      } catch (e2) {
        return res.status(502).json({
          error: 'Unable to fetch DSE market data right now.',
          detail: e2.message,
          primaryError: error,
        });
      }
    }

    cache = { data, ts: now };
    return res.json({ ...data, cached: false, cacheAgeSeconds: 0 });
  } catch (err) {
    console.error('DSE endpoint error:', err);
    return res.status(500).json({ error: 'Internal error fetching market data.' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'pesatrack-api', time: new Date().toISOString() });
});

// Serve built frontend in production
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));
app.use((req, res) => {
  // only serve index.html for non-API routes
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('PesaTrack API is running. Build the frontend with "npm run build" and restart the server.');
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`PesaTrack server running on http://0.0.0.0:${PORT}`);
});
