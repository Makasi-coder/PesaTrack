import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, TrendingUp, TrendingDown, LineChart as LineChartIcon, CalendarPlus } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useData, monthISO } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatTZSShort, formatMonth, formatMonthShort, percent } from '../utils/format';
import { sumBy, investmentMonthlyGrowthRate, investmentTotalGrowthRate, investmentGrowthSeries } from '../utils/calc';

const INVESTMENT_TYPES = [
  { id: 'dse_stock', name: 'DSE Stock' },
  { id: 'unit_trust', name: 'Unit Trust / Fund' },
  { id: 'fixed_deposit', name: 'Fixed Deposit' },
  { id: 'bond', name: 'Bond' },
  { id: 'business', name: 'Business' },
  { id: 'other', name: 'Other' },
];
const typeName = Object.fromEntries(INVESTMENT_TYPES.map((t) => [t.id, t.name]));

const emptyForm = () => ({
  name: '',
  type: 'dse_stock',
  symbol: '',
  amountInvested: '',
  currentValue: '',
  units: '',
  buyDate: '',
  notes: '',
});

function InvestmentForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initial || emptyForm());
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Please enter an investment name.'); return; }
    const amountInvested = Number(form.amountInvested);
    const currentValue = Number(form.currentValue);
    if (Number.isNaN(amountInvested) || amountInvested < 0) { setErr('Enter a valid invested amount.'); return; }
    if (Number.isNaN(currentValue) || currentValue < 0) { setErr('Enter a valid current value.'); return; }
    setErr('');
    onSubmit({
      name: form.name.trim(),
      type: form.type,
      symbol: (form.symbol || '').trim().toUpperCase(),
      amountInvested: Math.round(amountInvested),
      currentValue: Math.round(currentValue),
      units: form.units === '' ? 0 : Number(form.units),
      buyDate: form.buyDate || '',
      notes: (form.notes || '').trim(),
    });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="inv-name">Investment name</label>
          <input id="inv-name" className="input" placeholder="e.g. CRDB Bank Shares" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="inv-type">Type</label>
          <select id="inv-type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {INVESTMENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="inv-symbol">Symbol / ticker <span className="text-ink-faint font-normal">(optional)</span></label>
          <input id="inv-symbol" className="input" placeholder="e.g. CRDB" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="inv-units">Units / shares <span className="text-ink-faint font-normal">(optional)</span></label>
          <input id="inv-units" className="input" type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 1000" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="inv-invested">Amount invested (TZS)</label>
          <input id="inv-invested" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 1500000" value={form.amountInvested} onChange={(e) => setForm({ ...form, amountInvested: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="inv-current">Current value (TZS)</label>
          <input id="inv-current" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 1750000" value={form.currentValue} onChange={(e) => setForm({ ...form, currentValue: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="inv-date">Buy / start date <span className="text-ink-faint font-normal">(optional)</span></label>
        <input id="inv-date" className="input" type="date" value={form.buyDate} onChange={(e) => setForm({ ...form, buyDate: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="inv-notes">Notes <span className="text-ink-faint font-normal">(optional)</span></label>
        <input id="inv-notes" className="input" placeholder="Any notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={160} />
      </div>
      <p className="text-[12px] text-ink-muted bg-[#F7F8F7] border border-line-light rounded-[10px] px-3 py-2.5 leading-relaxed">
        Tip: after saving, use <span className="font-semibold text-ink">Add monthly value</span> to record month-by-month values. This is what powers the monthly growth rate.
      </p>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{submitLabel || 'Save investment'}</button>
      </div>
    </form>
  );
}

function SnapshotForm({ investment, onSubmit, onCancel }) {
  const [month, setMonth] = useState(monthISO(new Date()));
  const [value, setValue] = useState(String(investment?.currentValue ?? ''));
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    const v = Number(value);
    if (!month) { setErr('Select a month.'); return; }
    if (Number.isNaN(v) || v < 0) { setErr('Enter a valid value.'); return; }
    onSubmit({ month, value: Math.round(v) });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <p className="text-[13px] text-ink-muted leading-relaxed">
        Record the value of <span className="font-semibold text-ink">{investment?.name}</span> for a specific month. This builds your monthly growth history.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="snap-month">Month</label>
          <input id="snap-month" className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="snap-value">Value at month end (TZS)</label>
          <input id="snap-value" className="input" type="number" min="0" step="1" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">Save value</button>
      </div>
    </form>
  );
}

function InvestmentCard({ inv, onEdit, onDelete, onAddSnapshot, onView }) {
  const monthly = investmentMonthlyGrowthRate(inv);
  const totalGrowth = investmentTotalGrowthRate(inv);
  const up = monthly === null ? null : monthly >= 0;
  const totalUp = totalGrowth === null ? null : totalGrowth >= 0;
  const gain = (Number(inv.currentValue) || 0) - (Number(inv.amountInvested) || 0);

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="pill bg-[#F3F5F3] text-ink-muted border border-line-light">{typeName[inv.type] || 'Investment'}</span>
            {inv.symbol && <span className="pill bg-primary-soft text-primary border border-[#D3E8E1] font-bold tracking-[0.02em]">{inv.symbol}</span>}
          </div>
          <h3 className="text-[17px] font-bold text-ink tracking-[-0.01em] truncate">{inv.name}</h3>
          {inv.notes && <p className="text-[12px] text-ink-muted mt-1 truncate">{inv.notes}</p>}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => onEdit(inv)} aria-label="Edit"><Pencil size={16} /></button>
          <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(inv.id)} aria-label="Delete"><Trash2 size={16} /></button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-[11px] text-ink-muted uppercase tracking-[0.05em]">Current value</p>
          <p className="text-[20px] font-bold text-ink mt-1 tabular-nums">{formatTZS(inv.currentValue)}</p>
        </div>
        <div>
          <p className="text-[11px] text-ink-muted uppercase tracking-[0.05em]">Invested</p>
          <p className="text-[16px] font-semibold text-ink-muted mt-1.5 tabular-nums">{formatTZS(inv.amountInvested)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-3 rounded-[12px] bg-[#F7F8F7] border border-line-light mb-4">
        <div>
          <p className="text-[11px] text-ink-muted">Monthly growth</p>
          <p className={`text-[16px] font-bold mt-1 tabular-nums ${up === null ? 'text-ink-muted' : up ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
            {monthly === null ? '—' : percent(monthly)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-muted">Total gain/loss</p>
          <p className={`text-[16px] font-bold mt-1 tabular-nums ${totalUp === null ? 'text-ink-muted' : totalUp ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
            {totalGrowth === null ? '—' : <>{gain >= 0 ? '+' : ''}{formatTZSShort(gain)} <span className="text-[12px] font-semibold">({percent(totalGrowth)})</span></>}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button className="btn btn-secondary btn-sm flex-1 !justify-center" onClick={() => onAddSnapshot(inv)}>
          <CalendarPlus size={15} /> Add monthly value
        </button>
        <button className="btn btn-ghost btn-sm border border-line !justify-center" onClick={() => onView(inv)}>
          <LineChartIcon size={15} /> History
        </button>
      </div>
    </div>
  );
}

function InvestmentHistoryModal({ investment, onClose }) {
  const series = useMemo(() => investmentGrowthSeries(investment), [investment]);
  const monthly = investmentMonthlyGrowthRate(investment);
  const totalGrowth = investmentTotalGrowthRate(investment);

  return (
    <Modal open={!!investment} onClose={onClose} title={investment?.name || 'Investment history'} wide>
      {investment && (
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="p-3 rounded-[10px] bg-[#F7F8F7] border border-line-light">
              <p className="text-[11px] text-ink-muted uppercase tracking-[0.04em]">Current value</p>
              <p className="text-[16px] font-bold text-ink mt-1 tabular-nums">{formatTZS(investment.currentValue)}</p>
            </div>
            <div className="p-3 rounded-[10px] bg-[#F7F8F7] border border-line-light">
              <p className="text-[11px] text-ink-muted uppercase tracking-[0.04em]">Invested</p>
              <p className="text-[16px] font-bold text-ink mt-1 tabular-nums">{formatTZS(investment.amountInvested)}</p>
            </div>
            <div className="p-3 rounded-[10px] bg-[#F7F8F7] border border-line-light">
              <p className="text-[11px] text-ink-muted uppercase tracking-[0.04em]">Monthly growth</p>
              <p className={`text-[16px] font-bold mt-1 tabular-nums ${monthly === null ? 'text-ink-muted' : monthly >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>{monthly === null ? '—' : percent(monthly)}</p>
            </div>
            <div className="p-3 rounded-[10px] bg-[#F7F8F7] border border-line-light">
              <p className="text-[11px] text-ink-muted uppercase tracking-[0.04em]">Total growth</p>
              <p className={`text-[16px] font-bold mt-1 tabular-nums ${totalGrowth === null ? 'text-ink-muted' : totalGrowth >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>{totalGrowth === null ? '—' : percent(totalGrowth)}</p>
            </div>
          </div>

          {series.length > 0 ? (
            <div className="mb-6">
              <p className="text-[13px] font-semibold text-ink mb-3">Value over time</p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#ECEEEB" vertical={false} />
                    <XAxis dataKey="month" tickFormatter={formatMonthShort} tick={{ fontSize: 12, fill: '#7A8A84' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => formatTZSShort(v)} tick={{ fontSize: 12, fill: '#7A8A84' }} axisLine={false} tickLine={false} width={60} />
                    <Tooltip
                      formatter={(value) => [formatTZS(value), 'Value']}
                      labelFormatter={(label) => formatMonth(label)}
                      contentStyle={{ borderRadius: '10px', border: '1px solid #E6E7E3', boxShadow: '0 4px 12px rgba(0,0,0,0.06)', fontSize: '13px' }}
                    />
                    <Line type="monotone" dataKey="value" stroke="#0F6E56" strokeWidth={2.5} dot={{ r: 3, fill: '#0F6E56' }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-[12px] bg-[#F7F8F7] border border-line-light mb-5 text-[13px] text-ink-muted">
              No monthly snapshots yet. Add monthly values to see the growth chart.
            </div>
          )}

          <div>
            <p className="text-[13px] font-semibold text-ink mb-3">Monthly history</p>
            {series.length === 0 ? (
              <p className="text-[13px] text-ink-muted">No history recorded.</p>
            ) : (
              <div className="border border-line-light rounded-[12px] overflow-hidden">
                <div className="grid grid-cols-3 gap-2 px-4 py-2.5 bg-[#F8F9F8] border-b border-line-light text-[11px] font-semibold text-ink-muted uppercase tracking-[0.05em]">
                  <span>Month</span>
                  <span className="text-right">Value</span>
                  <span className="text-right">Growth</span>
                </div>
                <div className="divide-y divide-line-light max-h-[260px] overflow-y-auto">
                  {[...series].reverse().map((row) => (
                    <div key={row.month} className="grid grid-cols-3 gap-2 px-4 py-2.5 text-[13px]">
                      <span className="text-ink">{formatMonth(row.month)}</span>
                      <span className="text-right font-medium text-ink tabular-nums">{formatTZS(row.value)}</span>
                      <span className={`text-right font-semibold tabular-nums ${row.growth === null ? 'text-ink-muted' : row.growth >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
                        {row.growth === null ? '—' : percent(row.growth)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Investments() {
  const { data, addInvestment, updateInvestment, removeInvestment, addInvestmentSnapshot } = useData();
  const investments = data.investments || [];

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [snapshotInv, setSnapshotInv] = useState(null);
  const [historyInv, setHistoryInv] = useState(null);

  const totalInvested = sumBy(investments, (i) => i.amountInvested);
  const totalCurrent = sumBy(investments, (i) => i.currentValue);
  const totalGain = totalCurrent - totalInvested;
  const totalGainPct = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

  // average monthly growth across investments that have a monthly rate
  const monthlyRates = investments.map((i) => investmentMonthlyGrowthRate(i)).filter((v) => v !== null);
  const avgMonthly = monthlyRates.length ? monthlyRates.reduce((a, b) => a + b, 0) / monthlyRates.length : null;

  const handleAdd = async (payload) => {
    // also seed first snapshot if current value provided
    const inv = await addInvestment(payload);
    if (payload.currentValue > 0) {
      await addInvestmentSnapshot(inv.id, { month: monthISO(new Date()), value: payload.currentValue });
    }
    setShowAdd(false);
  };
  const handleEdit = async (payload) => { await updateInvestment(editing.id, payload); setEditing(null); };
  const handleDelete = async (id) => { if (confirm('Delete this investment?')) await removeInvestment(id); };
  const handleSnapshot = async (snap) => {
    await addInvestmentSnapshot(snapshotInv.id, snap);
    setSnapshotInv(null);
  };

  // keep history modal in sync with latest data
  const historyInvLive = historyInv ? investments.find((i) => i.id === historyInv.id) || historyInv : null;

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">Grow your wealth</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">Investments</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">Track your investments and monitor monthly growth in TZS.</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add investment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Total invested</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(totalInvested)}</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Current value</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(totalCurrent)}</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Total gain / loss</p>
          <p className={`mt-2 text-[24px] font-bold tabular-nums tracking-[-0.01em] ${totalGain >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
            {totalGain >= 0 ? '+' : ''}{formatTZS(totalGain)}
          </p>
          <p className={`text-[12px] mt-1 font-medium ${totalGain >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>{percent(totalGainPct)} overall</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Avg. monthly growth</p>
          <p className={`mt-2 text-[24px] font-bold tabular-nums tracking-[-0.01em] ${avgMonthly === null ? 'text-ink' : avgMonthly >= 0 ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
            {avgMonthly === null ? '—' : percent(avgMonthly)}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">Across tracked investments</p>
        </div>
      </div>

      {investments.length === 0 ? (
        <div className="card">
          <div className="empty-state py-14">
            <div className="empty-icon"><TrendingUp size={24} /></div>
            <h3>No investments yet</h3>
            <p>Add your DSE stocks, funds, or other investments to track value and monthly growth.</p>
            <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}><Plus size={16} /> Add investment</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {investments.map((inv) => (
            <InvestmentCard
              key={inv.id}
              inv={inv}
              onEdit={setEditing}
              onDelete={handleDelete}
              onAddSnapshot={setSnapshotInv}
              onView={setHistoryInv}
            />
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add investment">
        <InvestmentForm onSubmit={handleAdd} onCancel={() => setShowAdd(false)} submitLabel="Add investment" />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit investment">
        {editing && (
          <InvestmentForm
            initial={{
              name: editing.name, type: editing.type, symbol: editing.symbol || '',
              amountInvested: editing.amountInvested, currentValue: editing.currentValue,
              units: editing.units ?? '', buyDate: editing.buyDate || '', notes: editing.notes || '',
            }}
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        )}
      </Modal>
      <Modal open={!!snapshotInv} onClose={() => setSnapshotInv(null)} title="Add monthly value">
        {snapshotInv && <SnapshotForm investment={snapshotInv} onSubmit={handleSnapshot} onCancel={() => setSnapshotInv(null)} />}
      </Modal>
      <InvestmentHistoryModal investment={historyInvLive} onClose={() => setHistoryInv(null)} />
    </div>
  );
}
