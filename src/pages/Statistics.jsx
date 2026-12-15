import { useMemo, useState } from 'react';
import {
  ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, Legend, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { useData, monthISO } from '../store/DataContext';
import { useT, categoryLabel } from '../i18n';
import { formatTZS, formatTZSShort, formatMonth } from '../utils/format';
import { sumBy, expenseTotal, categoryTotals, getMonthExpenses, getCurrentMonthExpenses } from '../utils/calc';

function getMonthIncomes(incomes, ym) {
  return (incomes || []).filter((e) => (e.date || '').slice(0, 7) === ym);
}
function getCurrentMonthIncomes(incomes) {
  return getMonthIncomes(incomes, monthISO(new Date()));
}

const PIE_COLORS = ['#0F6E56', '#D89C2A', '#4A90D9', '#E67E5A', '#8B6FD6', '#4DB6AC', '#E06B8D', '#7A8A84', '#F59E0B', '#6366F1', '#14B8A6', '#64748B', '#EC4899'];

function monthLabel(ym) {
  if (!ym || ym === 'all') return 'All';
  try { return formatMonth(ym); } catch { return ym; }
}

function lastNMonths(n = 6) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(monthISO(x));
  }
  return out;
}

function StatBox({ label, value, sub, tone = 'default' }) {
  const toneCls = tone === 'good' ? 'text-[#1F8A58]' : tone === 'bad' ? 'text-[#C04343]' : 'text-ink';
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[12px] text-ink-muted uppercase tracking-[0.05em] font-medium">{label}</p>
      <p className={`mt-2 text-[22px] sm:text-[24px] font-bold tabular-nums tracking-[-0.01em] ${toneCls}`}>{value}</p>
      {sub && <p className="text-[12px] text-ink-muted mt-1.5 leading-relaxed">{sub}</p>}
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3.5 py-2 rounded-[10px] text-[13px] font-semibold whitespace-nowrap border transition-colors ${active ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
    >
      {children}
    </button>
  );
}

export default function Statistics() {
  const t = useT();
  const { data, categories } = useData();
  const expenses = data.expenses || [];
  const incomes = data.incomes || [];
  const accounts = data.accounts || [];
  const assets = data.assets || [];
  const investments = data.investments || [];
  const transfers = data.transfers || [];

  const [tab, setTab] = useState('overview');
  const [monthsRange, setMonthsRange] = useState(6);
  const [reportMonth, setReportMonth] = useState(monthISO(new Date()));

  const catMap = useMemo(() => Object.fromEntries((categories || []).map((c) => [c.id, c])), [categories]);

  const months = useMemo(() => lastNMonths(monthsRange), [monthsRange]);

  const monthOptions = useMemo(() => {
    const set = new Set([monthISO(new Date())]);
    expenses.forEach((e) => e.date && set.add(e.date.slice(0, 7)));
    incomes.forEach((e) => e.date && set.add(e.date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [expenses, incomes]);

  const monthlySeries = useMemo(() => {
    return months.map((ym) => {
      const mExpenses = getMonthExpenses(expenses, ym);
      const mIncomes = getMonthIncomes(incomes, ym);
      const expTotal = expenseTotal(mExpenses);
      const incTotal = sumBy(mIncomes, (i) => i.amount);
      const net = incTotal - expTotal;
      return {
        month: ym,
        label: new Date(ym + '-01').toLocaleDateString('en-US', { month: 'short' }),
        income: incTotal,
        expenses: expTotal,
        net,
      };
    });
  }, [months, expenses, incomes]);

  const totalAccountBalance = sumBy(accounts, (a) => a.balance);
  const totalAssets = sumBy(assets, (a) => a.value);
  const totalInvestments = sumBy(investments, (i) => i.currentValue);
  const netWorth = totalAccountBalance + totalAssets + totalInvestments;

  // Balance trend approximation: work backwards from current account balance using monthly net cashflow
  const balanceTrend = useMemo(() => {
    // build map of net cashflow per month
    const netByMonth = {};
    for (const row of monthlySeries) netByMonth[row.month] = row.net;
    // also include months beyond the selected window? no, use selected window
    // We only know current total account balance now. Approximate backwards.
    let running = totalAccountBalance;
    const rev = [...monthlySeries].reverse();
    const points = [];
    // current point (end of latest month in series / now)
    for (const row of rev) {
      // "running" is balance at end of this month; before this month it was running - net
      points.push({ month: row.month, label: row.label, balance: running });
      running = running - (row.net || 0);
    }
    points.reverse();
    // points now are end-of-month approximations
    return points;
  }, [monthlySeries, totalAccountBalance]);

  const thisMonth = monthISO(new Date());
  const thisMonthExpenses = useMemo(() => getCurrentMonthExpenses(expenses), [expenses]);
  const thisMonthIncomes = useMemo(() => getCurrentMonthIncomes(incomes), [incomes]);
  const thisMonthExpenseTotal = expenseTotal(thisMonthExpenses);
  const thisMonthIncomeTotal = sumBy(thisMonthIncomes, (i) => i.amount);
  const thisMonthNet = thisMonthIncomeTotal - thisMonthExpenseTotal;

  // Outlook
  const outlook = useMemo(() => {
    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(0, daysInMonth - dayOfMonth);
    const dailySpend = dayOfMonth > 0 ? thisMonthExpenseTotal / dayOfMonth : 0;
    const projectedMonthExpense = Math.round(dailySpend * daysInMonth);
    const projectedRemainingExpense = Math.round(dailySpend * remainingDays);

    const last3 = lastNMonths(3).filter((m) => m !== thisMonth);
    const last3Expenses = last3.map((m) => expenseTotal(getMonthExpenses(expenses, m)));
    const last3Incomes = last3.map((m) => sumBy(getMonthIncomes(incomes, m), (i) => i.amount));
    const avgExpense = last3Expenses.length ? Math.round(sumBy(last3Expenses, (x) => x) / last3Expenses.length) : 0;
    const avgIncome = last3Incomes.length ? Math.round(sumBy(last3Incomes, (x) => x) / last3Incomes.length) : 0;

    const projectedEndBalance = totalAccountBalance + (avgIncome - thisMonthIncomeTotal > 0 ? 0 : 0) - projectedRemainingExpense;
    // better: projected end balance = current balance - projected remaining expense + projected remaining income
    // but we don't know remaining income. Use a simpler: current balance - projected remaining expense.
    const projectedEndBalanceSimple = totalAccountBalance - projectedRemainingExpense;

    return {
      dayOfMonth,
      daysInMonth,
      remainingDays,
      dailySpend: Math.round(dailySpend),
      projectedMonthExpense,
      projectedRemainingExpense,
      avgExpense,
      avgIncome,
      projectedEndBalance: projectedEndBalanceSimple,
    };
  }, [thisMonthExpenseTotal, thisMonthIncomeTotal, totalAccountBalance, expenses, incomes, thisMonth]);

  // Spending
  const spendingMonth = reportMonth;
  const spendingMonthExpenses = useMemo(() => getMonthExpenses(expenses, spendingMonth), [expenses, spendingMonth]);
  const spendingTotal = expenseTotal(spendingMonthExpenses);
  const spendingByCategory = useMemo(() => {
    const totals = categoryTotals(spendingMonthExpenses);
    return totals.map((row, i) => {
      const cat = catMap[row.category];
      return {
        id: row.category,
        name: cat ? categoryLabel(t, cat) : row.category,
        value: row.total,
        color: cat?.color || PIE_COLORS[i % PIE_COLORS.length],
      };
    });
  }, [spendingMonthExpenses, catMap, t]);

  // Reports
  const reportExpenses = useMemo(() => getMonthExpenses(expenses, reportMonth), [expenses, reportMonth]);
  const reportIncomes = useMemo(() => getMonthIncomes(incomes, reportMonth), [incomes, reportMonth]);
  const reportExpenseTotal = expenseTotal(reportExpenses);
  const reportIncomeTotal = sumBy(reportIncomes, (i) => i.amount);
  const reportNet = reportIncomeTotal - reportExpenseTotal;
  const reportTopExpenses = useMemo(() => {
    return [...reportExpenses].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0)).slice(0, 8);
  }, [reportExpenses]);
  const reportCategoryTotals = useMemo(() => {
    const totals = categoryTotals(reportExpenses);
    return totals.map((row, i) => {
      const cat = catMap[row.category];
      return { name: cat ? categoryLabel(t, cat) : row.category, value: row.total, color: cat?.color || PIE_COLORS[i % PIE_COLORS.length] };
    });
  }, [reportExpenses, catMap, t]);

  // Assets
  const assetsTotal = sumBy(assets, (a) => a.value);
  const assetsByType = useMemo(() => {
    const map = {};
    for (const a of assets) {
      const k = a.type || 'other';
      map[k] = (map[k] || 0) + (Number(a.value) || 0);
    }
    const labels = { cash: 'Cash', property: 'Property', vehicle: 'Vehicle', investment: 'Investment', electronics: 'Electronics', other: 'Other' };
    return Object.entries(map).map(([k, v], i) => ({ name: labels[k] || k, value: v, color: PIE_COLORS[i % PIE_COLORS.length] })).sort((a, b) => b.value - a.value);
  }, [assets]);

  const maxNet = Math.max(1, ...monthlySeries.map((m) => Math.abs(m.net)));

  return (
    <div className="page-wrap">
      <div className="mb-6">
        <p className="text-[13px] font-medium text-primary mb-1">{t('nav.statistics')}</p>
        <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">Statistics</h2>
        <p className="text-[14px] text-ink-muted mt-1.5">Balance trend, outlook, cashflow, spending, reports and assets.</p>
      </div>

      <div className="flex gap-2 flex-wrap mb-6">
        {[
          ['overview', 'Overview'],
          ['balance_trend', 'Balance trend'],
          ['outlook', 'Outlook'],
          ['cashflow', 'Cashflow'],
          ['spending', 'Spending'],
          ['reports', 'Reports'],
          ['assets', 'Assets'],
        ].map(([id, label]) => (
          <TabButton key={id} active={tab === id} onClick={() => setTab(id)}>{label}</TabButton>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatBox label="Net worth" value={formatTZS(netWorth, { compact: netWorth >= 1000000 })} sub={`Accounts ${formatTZSShort(totalAccountBalance)} · Assets ${formatTZSShort(totalAssets)} · Investments ${formatTZSShort(totalInvestments)}`} />
            <StatBox label="This month income" value={formatTZS(thisMonthIncomeTotal, { compact: true })} sub={monthLabel(thisMonth)} tone="good" />
            <StatBox label="This month spending" value={formatTZS(thisMonthExpenseTotal, { compact: true })} sub={monthLabel(thisMonth)} tone="bad" />
            <StatBox label="This month net" value={`${thisMonthNet >= 0 ? '+' : ''}${formatTZS(thisMonthNet, { compact: Math.abs(thisMonthNet) >= 1000000 })}`} sub={thisMonthNet >= 0 ? 'Positive cashflow' : 'Spending exceeded income'} tone={thisMonthNet >= 0 ? 'good' : 'bad'} />
          </div>

          <div className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="section-title">Cashflow (last {monthsRange} months)</h3>
                <p className="section-sub">Income vs expenses</p>
              </div>
              <select className="input !w-auto" value={monthsRange} onChange={(e) => setMonthsRange(Number(e.target.value))}>
                <option value={3}>3 months</option>
                <option value={6}>6 months</option>
                <option value={12}>12 months</option>
              </select>
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEDEA" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F7F79' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6F7F79' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatTZSShort(v)} width={56} />
                  <Tooltip formatter={(v) => formatTZS(v)} contentStyle={{ borderRadius: 10, border: '1px solid #E6E7E3', fontSize: 13 }} />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill="#1F8A58" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#D06A6A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'balance_trend' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatBox label="Current account balance" value={formatTZS(totalAccountBalance)} sub={`${accounts.length} account${accounts.length === 1 ? '' : 's'}`} />
            <StatBox label="Net worth" value={formatTZS(netWorth)} sub="Accounts + assets + investments" />
            <StatBox label="Trend period" value={`${monthsRange} months`} sub="Approximate from current balance and monthly cashflow" />
          </div>
          <div className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="section-title">Account balance trend</h3>
                <p className="section-sub">Approximate end-of-month balances (based on current balance and recorded cashflow)</p>
              </div>
              <select className="input !w-auto" value={monthsRange} onChange={(e) => setMonthsRange(Number(e.target.value))}>
                <option value={3}>3 months</option>
                <option value={6}>6 months</option>
                <option value={12}>12 months</option>
              </select>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={balanceTrend} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F6E56" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0F6E56" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEDEA" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F7F79' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6F7F79' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatTZSShort(v)} width={64} />
                  <Tooltip formatter={(v) => formatTZS(v)} contentStyle={{ borderRadius: 10, border: '1px solid #E6E7E3', fontSize: 13 }} />
                  <Area type="monotone" dataKey="balance" name="Balance" stroke="#0F6E56" fill="url(#balGrad)" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[12px] text-ink-muted mt-3">Note: this is an approximation based on recorded income/expenses and your current account total.</p>
          </div>
        </div>
      )}

      {tab === 'outlook' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatBox label="Spent so far (this month)" value={formatTZS(thisMonthExpenseTotal)} sub={`${outlook.dayOfMonth} of ${outlook.daysInMonth} days`} tone="bad" />
            <StatBox label="Projected month-end spending" value={formatTZS(outlook.projectedMonthExpense)} sub={`~${formatTZS(outlook.dailySpend)}/day`} />
            <StatBox label="Projected remaining spending" value={formatTZS(outlook.projectedRemainingExpense)} sub={`${outlook.remainingDays} days left`} />
            <StatBox label="Projected end balance" value={formatTZS(outlook.projectedEndBalance)} sub="Current balance minus projected remaining spending" tone={outlook.projectedEndBalance >= 0 ? 'good' : 'bad'} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Outlook summary</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 py-2 border-b border-line-light">
                  <span className="text-[14px] text-ink-muted">Current account balance</span>
                  <span className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(totalAccountBalance)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-line-light">
                  <span className="text-[14px] text-ink-muted">Income this month</span>
                  <span className="text-[14px] font-semibold text-[#1F8A58] tabular-nums">{formatTZS(thisMonthIncomeTotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-line-light">
                  <span className="text-[14px] text-ink-muted">Spending this month</span>
                  <span className="text-[14px] font-semibold text-[#C04343] tabular-nums">{formatTZS(thisMonthExpenseTotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-line-light">
                  <span className="text-[14px] text-ink-muted">Avg monthly income (last 3 months)</span>
                  <span className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(outlook.avgIncome)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2 border-b border-line-light">
                  <span className="text-[14px] text-ink-muted">Avg monthly spending (last 3 months)</span>
                  <span className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(outlook.avgExpense)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[14px] text-ink-muted">Avg monthly net (last 3 months)</span>
                  <span className={`text-[14px] font-semibold tabular-nums ${(outlook.avgIncome - outlook.avgExpense) >= 0 ? 'text-[#1F8A58]' : 'text-[#C04343]'}`}>{formatTZS(outlook.avgIncome - outlook.avgExpense)}</span>
                </div>
              </div>
            </div>
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">This month progress</h3>
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-[13px] text-ink-muted">Month elapsed</span>
                    <span className="text-[13px] font-semibold text-ink">{Math.round((outlook.dayOfMonth / outlook.daysInMonth) * 100)}%</span>
                  </div>
                  <div className="h-2 bg-[#EEF0EE] rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(outlook.dayOfMonth / outlook.daysInMonth) * 100}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-[13px] text-ink-muted">Spending vs avg monthly spending</span>
                    <span className="text-[13px] font-semibold text-ink">{outlook.avgExpense > 0 ? Math.round((thisMonthExpenseTotal / outlook.avgExpense) * 100) : 0}%</span>
                  </div>
                  <div className="h-2 bg-[#EEF0EE] rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${thisMonthExpenseTotal > outlook.avgExpense ? 'bg-[#D06A6A]' : 'bg-[#D89C2A]'}`} style={{ width: `${Math.min(100, outlook.avgExpense > 0 ? (thisMonthExpenseTotal / outlook.avgExpense) * 100 : 0)}%` }} />
                  </div>
                  <p className="text-[12px] text-ink-muted mt-1.5">{formatTZS(thisMonthExpenseTotal)} of {formatTZS(outlook.avgExpense)} average</p>
                </div>
                <div className="p-4 rounded-[12px] bg-[#F7F8F7] border border-line-light">
                  <p className="text-[13px] font-medium text-ink">Outlook note</p>
                  <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
                    {outlook.projectedEndBalance >= 0
                      ? `At your current spending pace, your account balance may end the month around ${formatTZS(outlook.projectedEndBalance)}.`
                      : `At your current spending pace, your account balance may go negative by month end (about ${formatTZS(Math.abs(outlook.projectedEndBalance))} short). Consider reducing spending.`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cashflow' && (
        <div className="space-y-5">
          <div className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="section-title">Cashflow analysis</h3>
                <p className="section-sub">Income, expenses and net cashflow by month</p>
              </div>
              <select className="input !w-auto" value={monthsRange} onChange={(e) => setMonthsRange(Number(e.target.value))}>
                <option value={3}>3 months</option>
                <option value={6}>6 months</option>
                <option value={12}>12 months</option>
              </select>
            </div>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEDEA" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6F7F79' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6F7F79' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatTZSShort(v)} width={56} />
                  <Tooltip formatter={(v) => formatTZS(v)} contentStyle={{ borderRadius: 10, border: '1px solid #E6E7E3', fontSize: 13 }} />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill="#1F8A58" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#D06A6A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name="Net" fill="#4A90D9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-line-light">
              <h3 className="section-title">Monthly breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr className="border-b border-line-light bg-[#FAFAF8]">
                    <th className="text-left px-5 py-3 text-[12px] font-semibold text-ink-muted">Month</th>
                    <th className="text-right px-5 py-3 text-[12px] font-semibold text-ink-muted">Income</th>
                    <th className="text-right px-5 py-3 text-[12px] font-semibold text-ink-muted">Expenses</th>
                    <th className="text-right px-5 py-3 text-[12px] font-semibold text-ink-muted">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  {[...monthlySeries].reverse().map((m) => (
                    <tr key={m.month}>
                      <td className="px-5 py-3 text-[14px] text-ink">{monthLabel(m.month)}</td>
                      <td className="px-5 py-3 text-[14px] text-[#1F8A58] tabular-nums text-right">{formatTZS(m.income)}</td>
                      <td className="px-5 py-3 text-[14px] text-[#C04343] tabular-nums text-right">{formatTZS(m.expenses)}</td>
                      <td className={`px-5 py-3 text-[14px] font-semibold tabular-nums text-right ${m.net >= 0 ? 'text-[#1F8A58]' : 'text-[#C04343]'}`}>{m.net >= 0 ? '+' : ''}{formatTZS(m.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'spending' && (
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h3 className="section-title">Spending analysis</h3>
              <p className="section-sub">{monthLabel(spendingMonth)}</p>
            </div>
            <select className="input !w-auto" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)}>
              {monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatBox label="Total spending" value={formatTZS(spendingTotal)} sub={monthLabel(spendingMonth)} tone="bad" />
            <StatBox label="Transactions" value={String(spendingMonthExpenses.length)} sub="Expense records" />
            <StatBox label="Average transaction" value={formatTZS(spendingMonthExpenses.length ? Math.round(spendingTotal / spendingMonthExpenses.length) : 0)} sub="Per expense record" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">By category</h3>
              {spendingByCategory.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-8 text-center">No spending data for this month.</p>
              ) : (
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={spendingByCategory} dataKey="value" nameKey="name" innerRadius={65} outerRadius={100} paddingAngle={3} cornerRadius={5} stroke="none">
                        {spendingByCategory.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(v) => formatTZS(v)} contentStyle={{ borderRadius: 10, border: '1px solid #E6E7E3', fontSize: 13 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Category breakdown</h3>
              {spendingByCategory.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-8 text-center">No spending data for this month.</p>
              ) : (
                <div className="space-y-3">
                  {spendingByCategory.map((c) => {
                    const pctVal = spendingTotal > 0 ? (c.value / spendingTotal) * 100 : 0;
                    return (
                      <div key={c.id} className="flex items-center gap-3">
                        <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: c.color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-3 mb-1.5">
                            <span className="text-[13px] text-ink truncate">{c.name}</span>
                            <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(c.value)}</span>
                          </div>
                          <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pctVal}%`, backgroundColor: c.color }} />
                          </div>
                        </div>
                        <span className="text-[11px] text-ink-muted tabular-nums w-10 text-right">{pctVal.toFixed(0)}%</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h3 className="section-title">Monthly report</h3>
              <p className="section-sub">{monthLabel(reportMonth)}</p>
            </div>
            <select className="input !w-auto" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)}>
              {monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatBox label="Income" value={formatTZS(reportIncomeTotal)} sub={monthLabel(reportMonth)} tone="good" />
            <StatBox label="Expenses" value={formatTZS(reportExpenseTotal)} sub={monthLabel(reportMonth)} tone="bad" />
            <StatBox label="Net" value={`${reportNet >= 0 ? '+' : ''}${formatTZS(reportNet)}`} sub={reportNet >= 0 ? 'Surplus' : 'Deficit'} tone={reportNet >= 0 ? 'good' : 'bad'} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Top spending categories</h3>
              {reportCategoryTotals.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-6">No expenses for this month.</p>
              ) : (
                <div className="space-y-3">
                  {reportCategoryTotals.slice(0, 8).map((c) => {
                    const pctVal = reportExpenseTotal > 0 ? (c.value / reportExpenseTotal) * 100 : 0;
                    return (
                      <div key={c.name} className="flex items-center gap-3">
                        <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: c.color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <span className="text-[13px] text-ink truncate">{c.name}</span>
                            <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(c.value)}</span>
                          </div>
                          <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pctVal}%`, backgroundColor: c.color }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Largest expenses</h3>
              {reportTopExpenses.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-6">No expenses for this month.</p>
              ) : (
                <div className="divide-y divide-line-light">
                  {reportTopExpenses.map((e) => {
                    const cat = catMap[e.category];
                    return (
                      <div key={e.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[14px] text-ink truncate">{e.note || (cat ? categoryLabel(t, cat) : 'Expense')}</p>
                          <p className="text-[12px] text-ink-muted">{cat ? categoryLabel(t, cat) : 'Other'} · {e.date}</p>
                        </div>
                        <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(e.amount)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 sm:p-6">
            <h3 className="section-title mb-4">Accounts snapshot</h3>
            {accounts.length === 0 ? (
              <p className="text-[14px] text-ink-muted">No accounts yet.</p>
            ) : (
              <div className="space-y-3">
                {accounts.map((a) => {
                  const pct = totalAccountBalance > 0 ? (Math.max(0, Number(a.balance) || 0) / totalAccountBalance) * 100 : 0;
                  return (
                    <div key={a.id} className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: a.color || '#0F6E56' }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span className="text-[13px] text-ink truncate">{a.name}</span>
                          <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(a.balance)}</span>
                        </div>
                        <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: a.color || '#0F6E56' }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'assets' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatBox label="Total assets" value={formatTZS(assetsTotal)} sub={`${assets.length} asset${assets.length === 1 ? '' : 's'}`} />
            <StatBox label="Total investments" value={formatTZS(totalInvestments)} sub={`${investments.length} investment${investments.length === 1 ? '' : 's'}`} />
            <StatBox label="Net worth" value={formatTZS(netWorth)} sub="Accounts + assets + investments" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Assets by type</h3>
              {assetsByType.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-8 text-center">No assets yet.</p>
              ) : (
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={assetsByType} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3} cornerRadius={5} stroke="none">
                        {assetsByType.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(v) => formatTZS(v)} contentStyle={{ borderRadius: 10, border: '1px solid #E6E7E3', fontSize: 13 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Asset list</h3>
              {assets.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-6">No assets recorded yet.</p>
              ) : (
                <div className="divide-y divide-line-light">
                  {[...assets].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)).map((a) => (
                    <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-ink truncate">{a.name}</p>
                        <p className="text-[12px] text-ink-muted capitalize">{(a.type || 'other').replace('_', ' ')}{a.note ? ` · ${a.note}` : ''}</p>
                      </div>
                      <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(a.value)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
