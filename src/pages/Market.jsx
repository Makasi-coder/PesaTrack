import { useEffect, useMemo, useState, useCallback } from 'react';
import { RefreshCw, Search, TrendingUp, TrendingDown, Minus, ExternalLink, AlertCircle, BarChart3, Clock, Wifi, WifiOff } from 'lucide-react';
import { useData } from '../store/DataContext';
import { formatTZS, formatNumber, percent, formatDate } from '../utils/format';

function formatPrice(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n));
}

function ChangeBadge({ changePct, change }) {
  if (changePct === null && change === null) {
    return <span className="inline-flex items-center gap-1 text-[13px] font-medium text-ink-muted tabular-nums"><Minus size={13} />—</span>;
  }
  const v = changePct ?? 0;
  const up = v > 0;
  const down = v < 0;
  const cls = up ? 'text-[#1F8A58] bg-success-soft border-[#D6ECE1]' : down ? 'text-[#D04A4A] bg-danger-soft border-[#F2DADA]' : 'text-ink-muted bg-[#F3F4F2] border-line-light';
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[12px] font-semibold tabular-nums border ${cls}`}>
      <Icon size={13} />
      {changePct !== null ? percent(changePct) : (change > 0 ? '+' : '') + formatPrice(change)}
    </span>
  );
}

function Stat({ label, value, sub, tone }) {
  return (
    <div className="card p-4">
      <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-[0.05em]">{label}</p>
      <p className={`mt-2 text-[22px] font-bold tabular-nums tracking-[-0.01em] ${tone || 'text-ink'}`}>{value}</p>
      {sub && <p className="text-[12px] text-ink-muted mt-1">{sub}</p>}
    </div>
  );
}

export default function Market() {
  const { data } = useData();
  const investments = data.investments || [];

  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('symbol'); // symbol | price | change | gainers | losers
  const [typeFilter, setTypeFilter] = useState('all'); // all | equity | etf
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchMarket = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/market/dse${isRefresh ? '?refresh=1' : ''}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load market data');
      setMarket(json);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e.message || 'Failed to load market data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMarket(false);
  }, [fetchMarket]);

  // Auto refresh every 60 seconds
  useEffect(() => {
    const t = setInterval(() => fetchMarket(true), 60000);
    return () => clearInterval(t);
  }, [fetchMarket]);

  const stocks = market?.stocks || [];

  const filtered = useMemo(() => {
    let list = [...stocks];
    if (typeFilter !== 'all') {
      list = list.filter((s) => (s.instrumentType || 'equity') === typeFilter);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((s) =>
        (s.symbol || '').toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q)
      );
    }
    switch (sortBy) {
      case 'price':
        list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
        break;
      case 'change':
        list.sort((a, b) => (Number(b.changePct) || 0) - (Number(a.changePct) || 0));
        break;
      case 'gainers':
        list = list.filter((s) => (Number(s.changePct) || 0) > 0).sort((a, b) => (Number(b.changePct) || 0) - (Number(a.changePct) || 0));
        break;
      case 'losers':
        list = list.filter((s) => (Number(s.changePct) || 0) < 0).sort((a, b) => (Number(a.changePct) || 0) - (Number(b.changePct) || 0));
        break;
      case 'volume':
        // volume is a string like "262.5K" sometimes; fall back to 0
        list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
        break;
      default:
        list.sort((a, b) => (a.symbol || '').localeCompare(b.symbol || ''));
    }
    return list;
  }, [stocks, query, sortBy, typeFilter]);

  const gainers = stocks.filter((s) => (Number(s.changePct) || 0) > 0).length;
  const losers = stocks.filter((s) => (Number(s.changePct) || 0) < 0).length;
  const flat = stocks.filter((s) => (Number(s.changePct) || 0) === 0).length;
  const equityCount = stocks.filter((s) => (s.instrumentType || 'equity') === 'equity').length;
  const etfCount = stocks.filter((s) => s.instrumentType === 'etf').length;

  // Match user's DSE investments to live prices
  const portfolioReview = useMemo(() => {
    const dseInvestments = investments.filter((i) => i.type === 'dse_stock' && i.symbol);
    return dseInvestments.map((inv) => {
      const sym = (inv.symbol || '').toUpperCase();
      const live = stocks.find((s) => (s.symbol || '').toUpperCase() === sym);
      const livePrice = live ? Number(live.price) : null;
      const units = Number(inv.units) || 0;
      const liveValue = livePrice !== null && units > 0 ? livePrice * units : null;
      return { inv, live, livePrice, liveValue };
    });
  }, [investments, stocks]);

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">Market review</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">DSE Market</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">
            Dar es Salaam Stock Exchange share prices — refreshable public market data.
          </p>
        </div>
        <button className="btn btn-secondary self-start sm:self-auto" onClick={() => fetchMarket(true)} disabled={refreshing}>
          <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh prices'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Stat label="Listed instruments" value={loading ? '—' : String(stocks.length)} sub={loading ? (market?.exchange || 'Dar es Salaam Stock Exchange') : `${equityCount} companies · ${etfCount} ETFs`} />
        <Stat label="Gainers" value={loading ? '—' : String(gainers)} sub="Prices up" tone="text-[#1F8A58]" />
        <Stat label="Losers" value={loading ? '—' : String(losers)} sub="Prices down" tone="text-[#D04A4A]" />
        <Stat
          label="Market status"
          value={loading ? '—' : (market?.marketStatus === 'open' ? 'Open' : market?.marketStatus === 'closed' ? 'Closed' : '—')}
          sub={lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Not loaded yet'}
          tone={market?.marketStatus === 'open' ? 'text-[#1F8A58]' : 'text-ink'}
        />
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-[14px] bg-danger-soft border border-[#F2DADA] text-[#B84545] flex items-start gap-3">
          <AlertCircle size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-[14px] font-semibold">Couldn't load market prices</p>
            <p className="text-[13px] mt-1 text-[#C04E4E]">{error}</p>
            <p className="text-[12px] mt-2 text-[#B86A6A]">Check your connection and try again. The page uses a server-side proxy to fetch public DSE market data.</p>
          </div>
        </div>
      )}

      {portfolioReview.length > 0 && (
        <div className="card p-5 mb-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="section-title">Your DSE holdings vs live prices</h3>
              <p className="section-sub">Matches your tracked DSE stock investments with current market prices</p>
            </div>
          </div>
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead>
                <tr className="text-left text-ink-muted border-b border-line">
                  <th className="py-2.5 pr-4 font-semibold">Holding</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Units</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Live price</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Live value</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Your value</th>
                  <th className="py-2.5 font-semibold text-right">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-light">
                {portfolioReview.map(({ inv, live, livePrice, liveValue }) => {
                  const diff = liveValue !== null ? liveValue - (Number(inv.currentValue) || 0) : null;
                  return (
                    <tr key={inv.id}>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-ink">{inv.symbol}</div>
                        <div className="text-[12px] text-ink-muted truncate max-w-[220px]">{inv.name}</div>
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-ink">{inv.units ? formatNumber(inv.units) : '—'}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-ink">{livePrice !== null ? `TZS ${formatPrice(livePrice)}` : <span className="text-ink-muted">Not found</span>}</td>
                      <td className="py-3 pr-4 text-right tabular-nums font-medium text-ink">{liveValue !== null ? formatTZS(liveValue) : '—'}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-ink-muted">{formatTZS(inv.currentValue)}</td>
                      <td className={`py-3 text-right tabular-nums font-semibold ${diff === null ? 'text-ink-muted' : diff >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
                        {diff === null ? '—' : `${diff >= 0 ? '+' : ''}${formatTZS(diff)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-ink-muted mt-3 leading-relaxed">
            Live value = live price × units. If a symbol isn't found, check that the ticker matches the DSE symbol (e.g. CRDB, NMB, TCCL).
          </p>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-line-light">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                className="input !pl-9"
                placeholder="Search company, ETF, or symbol..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {[
                { id: 'symbol', label: 'A–Z' },
                { id: 'change', label: 'Top movers' },
                { id: 'gainers', label: 'Gainers' },
                { id: 'losers', label: 'Losers' },
                { id: 'price', label: 'Price' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSortBy(opt.id)}
                  className={`px-3 py-2 rounded-[9px] text-[12px] font-semibold border transition-colors ${sortBy === opt.id ? 'bg-primary-soft text-primary border-[#CFE5DD]' : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 flex-wrap mt-3">
            {[
              { id: 'all', label: `All (${stocks.length})` },
              { id: 'equity', label: `Companies (${equityCount})` },
              { id: 'etf', label: `ETFs (${etfCount})` },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTypeFilter(opt.id)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors ${typeFilter === opt.id ? 'bg-[#18221E] text-white border-[#18221E]' : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-3 text-[12px] text-ink-muted">
            <Clock size={13} />
            <span>
              {lastUpdated ? `Last updated ${lastUpdated.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Loading...'}
            </span>
            {market?.source && <span className="text-ink-faint">·</span>}
            {(market?.source || market?.sources) && <span className="truncate">Source: {market.sources ? market.sources.map(s => s.name).join(' + ') : market.source}</span>}
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="skeleton h-10 w-10 rounded-[10px]" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3.5 w-40" />
                  <div className="skeleton h-3 w-24" />
                </div>
                <div className="skeleton h-4 w-20" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state py-14">
            <div className="empty-icon"><BarChart3 size={24} /></div>
            <h3>{stocks.length === 0 ? 'No market data available' : 'No matching instruments'}</h3>
            <p>{stocks.length === 0 ? 'Could not load DSE prices. Try refreshing.' : 'Try a different search or filter.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="text-left text-[11px] font-semibold text-ink-muted uppercase tracking-[0.05em] border-b border-line bg-[#FAFAF8]">
                  <th className="px-5 py-3">Company</th>
                  <th className="px-4 py-3 text-right">Price (TZS)</th>
                  <th className="px-4 py-3 text-right">Change</th>
                  <th className="px-4 py-3 text-right">Change %</th>
                  <th className="px-4 py-3 text-right">Volume</th>
                  <th className="px-4 py-3 text-right">Turnover</th>
                  <th className="px-5 py-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-light">
                {filtered.map((s) => {
                  const up = (Number(s.changePct) || 0) > 0;
                  const down = (Number(s.changePct) || 0) < 0;
                  return (
                    <tr key={s.symbol} className="hover:bg-[#FAFBFA] transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0 text-[11px] font-bold ${up ? 'bg-success-soft text-[#1F8A58]' : down ? 'bg-danger-soft text-[#D04A4A]' : 'bg-[#F3F5F3] text-ink-muted'}`}>
                            {s.symbol.slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-[14px] font-semibold text-ink">{s.symbol}</p>
                              {s.instrumentType === 'etf' && <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#EEF4FF] text-[#3D63DD] text-[10px] font-bold uppercase tracking-[0.03em]">ETF</span>}
                            </div>
                            <p className="text-[12px] text-ink-muted truncate max-w-[260px]">{s.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className="text-[14px] font-semibold text-ink tabular-nums">
                          {s.price !== null && s.price !== undefined ? formatPrice(s.price) : '—'}
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 text-right text-[13px] font-medium tabular-nums ${up ? 'text-[#1F8A58]' : down ? 'text-[#D04A4A]' : 'text-ink-muted'}`}>
                        {s.change === null || s.change === undefined ? '—' : `${s.change > 0 ? '+' : ''}${formatPrice(s.change)}`}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <ChangeBadge changePct={s.changePct} change={s.change} />
                      </td>
                      <td className="px-4 py-3.5 text-right text-[13px] text-ink-muted tabular-nums">{s.volume || '—'}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] text-ink-muted tabular-nums">{s.turnover || '—'}</td>
                      <td className="px-5 py-3.5 text-right">
                        {s.sourceUrl ? (
                          <a href={s.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg transition-colors" aria-label={`Open ${s.symbol} on Mansa Markets`}>
                            <ExternalLink size={15} />
                          </a>
                        ) : <span className="text-ink-faint">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filtered.length > 0 && (
          <div className="px-5 py-3 border-t border-line-light bg-[#FAFAF8] text-[12px] text-ink-muted flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>Showing {filtered.length} of {stocks.length} listed instruments</span>
            <span>Prices in TZS. Data is for informational use only.</span>
          </div>
        )}
      </div>

      <div className="mt-5 p-4 rounded-[14px] bg-[#F7F8F7] border border-line-light text-[12px] text-ink-muted leading-relaxed">
        <span className="font-semibold text-ink">Note:</span> This page shows refreshable DSE market prices sourced from public market data (Mansa Markets) and cross-checked against the official DSE ticker (<a href="https://dse.co.tz/en" target="_blank" rel="noreferrer" className="text-primary font-medium underline underline-offset-2">dse.co.tz</a>), including listed ETFs. Prices may be delayed and are for informational use only — not investment advice. For official/contractual data, use DSE directly.
      </div>
    </div>
  );
}
