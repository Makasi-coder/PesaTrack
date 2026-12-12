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

const KNOWN_ETF_NAMES = {
  'IEACLC-ETF': 'iTrust EAC Large Cap ETF',
  'VERTEX-ETF': 'Vertex International Securities ETF',
  'VIS-ETF': 'Vertex International Securities ETF',
  'ZAN TIMIZA ETF': 'Zan Timiza ETF',
  'ZAN-ETF': 'Zan ETF',
};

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

function isBondSymbol(symbol) {
  const s = String(symbol || '').toUpperCase().trim();
  if (!s) return false;
  if (s.includes('ETF')) return false;
  // Bond-like patterns: contains year/tenor like 2024/28, 25/30, 26/31, 2023/2028, etc.
  if (/\d{2,4}\/\d{2,4}/.test(s)) return true;
  // Common bond prefixes with dashes and tenors
  if (/^(NBC|TMRC|CRDB|NMB|TWGB|AZAN|SAMIA|STA|RGOZ|ABK|TCB|EFTA|FHF|KCB|ITRUST|I&M)-/i.test(s) && /\d/.test(s)) return true;
  return false;
}

function isEtfSymbol(symbol) {
  return String(symbol || '').toUpperCase().includes('ETF');
}

function classifySymbol(symbol) {
  if (isEtfSymbol(symbol)) return 'etf';
  if (isBondSymbol(symbol)) return 'bond';
  return 'equity';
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
      instrumentType: classifySymbol(sym),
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

async function fetchDSEMarquee() {
  // Official DSE homepage ticker marquee (includes equities + ETFs; also bonds which we filter out).
  const url = 'https://dse.co.tz/en';
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; PesaTrack/1.0; +personal-finance-app)',
      'Accept': 'text/html',
    },
  });
  if (!res.ok) throw new Error(`DSE homepage fetch failed: ${res.status}`);
  const html = await res.text();
  const $ = cheerio.load(html);

  const items = [];
  const seen = new Set();
  $('li').each((_, li) => {
    const symSpan = $(li).find('span[translate="no"]').first();
    if (!symSpan.length) return;
    const symbol = symSpan.text().trim().toUpperCase();
    if (!symbol || seen.has(symbol)) return;

    // Collect numeric-ish span texts
    const texts = [];
    $(li).find('span').each((__, s) => {
      const t = $(s).text().replace(/\s+/g, ' ').trim();
      if (t) texts.push(t);
    });
    // texts typically: [SYMBOL, PRICE, "0.00 %"] (or similar)
    let price = null;
    let changePct = null;
    for (let i = 1; i < texts.length; i++) {
      const t = texts[i].replace('%', '').trim();
      const cleaned = t.replace(/,/g, '').replace(/[+\-]/g, '').replace('.', '');
      if (!/^\d+$/.test(cleaned)) continue;
      if (price === null) {
        price = parseNumber(t);
        continue;
      }
      if (changePct === null) {
        changePct = parseChangePct(t);
        break;
      }
    }
    if (price === null) return;
    seen.add(symbol);
    items.push({ symbol, price, changePct });
  });

  return {
    source: 'Dar es Salaam Stock Exchange (dse.co.tz)',
    sourceUrl: 'https://dse.co.tz/en',
    fetchedAt: new Date().toISOString(),
    items,
  };
}

function mergeMarketData(mansa, marquee) {
  const bySymbol = new Map();
  const stocks = [];

  // Start with Mansa's richer equity data
  for (const s of (mansa?.stocks || [])) {
    const sym = String(s.symbol || '').toUpperCase();
    if (!sym) continue;
    const normalized = { ...s, symbol: sym, instrumentType: s.instrumentType || classifySymbol(sym) };
    bySymbol.set(sym, normalized);
    stocks.push(normalized);
  }

  // Supplement/merge from official DSE marquee (adds ETFs and any missing equities)
  for (const item of (marquee?.items || [])) {
    const sym = String(item.symbol || '').toUpperCase();
    if (!sym) continue;
    const type = classifySymbol(sym);
    if (type === 'bond') continue; // don't show bonds in the equities/ETF list

    const existing = bySymbol.get(sym);
    if (existing) {
      // Enrich existing with DSE price if Mansa missing it; keep Mansa's richer fields
      if ((existing.price === null || existing.price === undefined) && item.price !== null) {
        existing.price = item.price;
        existing.priceText = item.price != null ? `TZS ${Number(item.price).toLocaleString()}` : existing.priceText;
      }
      if ((existing.changePct === null || existing.changePct === undefined) && item.changePct !== null) {
        existing.changePct = item.changePct;
        existing.changePctText = `${item.changePct}%`;
      }
      if (!existing.instrumentType) existing.instrumentType = type;
      // Ensure ETF name is friendly
      if (type === 'etf' && (!existing.name || existing.name === sym)) {
        existing.name = KNOWN_ETF_NAMES[sym] || existing.name || sym;
      }
      continue;
    }

    // New instrument from DSE (ETF or equity missing from Mansa)
    const entry = {
      rank: stocks.length + 1,
      symbol: sym,
      name: KNOWN_ETF_NAMES[sym] || sym,
      price: item.price,
      priceText: item.price != null ? `TZS ${Number(item.price).toLocaleString()}` : null,
      change: null,
      changeText: null,
      changePct: item.changePct,
      changePctText: item.changePct != null ? `${item.changePct}%` : null,
      volume: null,
      turnover: null,
      currency: 'TZS',
      instrumentType: type,
      sourceUrl: 'https://dse.co.tz/en',
      sourceNote: 'Added from official DSE market ticker',
    };
    bySymbol.set(sym, entry);
    stocks.push(entry);
  }

  // Sort: equities first (by rank/price presence), then ETFs, keep stable-ish
  const typeOrder = { equity: 0, etf: 1, bond: 2 };
  stocks.sort((a, b) => {
    const ta = typeOrder[a.instrumentType] ?? 9;
    const tb = typeOrder[b.instrumentType] ?? 9;
    if (ta !== tb) return ta - tb;
    // within type: keep Mansa rank order, then symbol
    const ra = a.rank ?? 9999;
    const rb = b.rank ?? 9999;
    if (ra !== rb) return ra - rb;
    return a.symbol.localeCompare(b.symbol);
  });
  // re-rank
  stocks.forEach((s, i) => { s.rank = i + 1; });

  return stocks;
}

async function fetchDSEFallback() {
  // Fallback: scrape dse.co.tz homepage marquee.
  const marquee = await fetchDSEMarquee();
  const stocks = (marquee.items || [])
    .filter((it) => classifySymbol(it.symbol) !== 'bond')
    .map((it, i) => ({
      rank: i + 1,
      symbol: it.symbol,
      name: KNOWN_ETF_NAMES[it.symbol] || it.symbol,
      price: it.price,
      priceText: it.price != null ? `TZS ${Number(it.price).toLocaleString()}` : null,
      change: null,
      changeText: null,
      changePct: it.changePct,
      changePctText: it.changePct != null ? `${it.changePct}%` : null,
      volume: null,
      turnover: null,
      currency: 'TZS',
      instrumentType: classifySymbol(it.symbol),
      sourceUrl: 'https://dse.co.tz/en',
    }));

  return {
    exchange: 'Dar es Salaam Stock Exchange (DSE)',
    country: 'Tanzania',
    currency: 'TZS',
    source: 'Dar es Salaam Stock Exchange (dse.co.tz)',
    sourceUrl: 'https://dse.co.tz/en',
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
    let mansa = null;
    let marquee = null;

    // Fetch both sources in parallel. Mansa gives rich equity data; DSE gives official ticker incl. ETFs.
    const [mansaRes, marqueeRes] = await Promise.allSettled([
      fetchMansaMarkets(),
      fetchDSEMarquee(),
    ]);

    if (mansaRes.status === 'fulfilled') mansa = mansaRes.value;
    else error = mansaRes.reason?.message || String(mansaRes.reason);

    if (marqueeRes.status === 'fulfilled') marquee = marqueeRes.value;
    else console.error('DSE marquee fetch failed:', marqueeRes.reason?.message || marqueeRes.reason);

    if (mansa && mansa.stocks && mansa.stocks.length > 0) {
      const merged = mergeMarketData(mansa, marquee);
      data = {
        ...mansa,
        stocks: merged,
        count: merged.length,
        sources: [
          { name: 'Mansa Markets', url: 'https://www.mansamarkets.com/tanzania', note: 'Equity prices/volume/turnover (public)' },
          ...(marquee ? [{ name: 'Dar es Salaam Stock Exchange', url: 'https://dse.co.tz/en', note: 'Official DSE ticker (used for ETFs and cross-check)' }] : []),
        ],
        etfCount: merged.filter((s) => s.instrumentType === 'etf').length,
        equityCount: merged.filter((s) => s.instrumentType === 'equity').length,
        merged: true,
        marqueeError: marqueeRes.status === 'rejected' ? (marqueeRes.reason?.message || String(marqueeRes.reason)) : null,
      };
    } else if (marquee && marquee.items && marquee.items.length > 0) {
      data = await fetchDSEFallback();
      data.fallback = true;
      data.primaryError = error;
    } else {
      // Last resort: try old DSE table fallback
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
