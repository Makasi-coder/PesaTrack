import { Link } from 'react-router-dom';
import { useT, categoryLabel } from '../i18n';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Target,
  BarChart3,
  Plus,
  ArrowUpRight,
  Landmark,
  ArrowLeftRight,
  Smartphone,
  Banknote,
  SlidersHorizontal,
  X,
  GripVertical,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useData } from '../store/DataContext';
import { formatTZS, formatTZSShort, formatDate, formatMonth, percent } from '../utils/format';
import {
  getCurrentMonthExpenses,
  getMonthExpenses,
  getPreviousMonthYM,
  expenseTotal,
  categoryTotals,
  sumBy,
  investmentMonthlyGrowthRate,
  goalProgress,
} from '../utils/calc';
import { monthISO } from '../store/DataContext';
import Modal from '../components/Modal';
import RecordForm from '../components/RecordForm';

function StatCard({ label, value, sub, icon: Icon, tone = 'default', to }) {
  const toneMap = {
    default: { iconBg: '#F3F5F3', iconColor: '#5F716A' },
    green: { iconBg: '#EAF5F1', iconColor: '#0F6E56' },
    gold: { iconBg: '#FBF3E2', iconColor: '#C98A1A' },
    blue: { iconBg: '#EDF3FC', iconColor: '#3A7BD5' },
    rose: { iconBg: '#FBEFEF', iconColor: '#D06A6A' },
  };
  const t = toneMap[tone] || toneMap.default;
  const content = (
    <div className="card p-5 h-full hover:shadow-[0_2px_8px_rgba(24,42,36,0.05)] transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-muted">{label}</p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold text-ink tracking-[-0.02em] tabular-nums leading-tight">{value}</p>
          {sub && <p className="mt-2 text-[12px] text-ink-muted leading-relaxed">{sub}</p>}
        </div>
        <div
          className="w-10 h-10 rounded-[12px] flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: t.iconBg, color: t.iconColor }}
        >
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
  if (to) return <Link to={to} className="block">{content}</Link>;
  return content;
}

function CategoryDot({ color }) {
  return <span className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />;
}

const PIE_COLORS = ['#0F6E56', '#D89C2A', '#4A90D9', '#E67E5A', '#8B6FD6', '#4DB6AC', '#E06B8D', '#7A8A84'];

const ALL_WIDGETS = [
  { id: 'stats', label: 'Overview cards', description: 'Net worth, spending, investments, goals summary' },
  { id: 'accounts', label: 'Accounts', description: 'Your account balances and total' },
  { id: 'spending', label: 'Spending by category', description: 'Monthly category breakdown chart' },
  { id: 'goals', label: 'Goals snapshot', description: 'Top goals progress' },
  { id: 'recent', label: 'Recent expenses', description: 'Latest transactions' },
  { id: 'investments', label: 'Investments snapshot', description: 'Investment performance and DSE link' },
];

const DEFAULT_WIDGETS = ALL_WIDGETS.map((w) => w.id);

export default function Dashboard() {
  const t = useT();
  const { data, categories, user, settings, updateSettings, addExpense, addIncome, addTransfer } = useData();
  const expenses = data.expenses || [];
  const assets = data.assets || [];
  const goals = data.goals || [];
  const investments = data.investments || [];
  const accounts = data.accounts || [];

  const [showCustomize, setShowCustomize] = useState(false);
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [addRecordType, setAddRecordType] = useState('expense');

  const openAddRecord = (type = 'expense') => { setAddRecordType(type); setShowAddRecord(true); };
  const handleAddExpense = async (payload) => { await addExpense(payload); setShowAddRecord(false); };
  const handleAddIncome = async (payload) => { await addIncome(payload); setShowAddRecord(false); };
  const handleAddTransfer = async (payload) => { await addTransfer(payload); setShowAddRecord(false); };
  const selectedWidgets = Array.isArray(settings?.dashboardWidgets) && settings.dashboardWidgets.length
    ? settings.dashboardWidgets
    : DEFAULT_WIDGETS;
  const showWidget = (id) => selectedWidgets.includes(id);

  const toggleWidget = async (id) => {
    const current = Array.isArray(settings?.dashboardWidgets) && settings.dashboardWidgets.length
      ? settings.dashboardWidgets
      : DEFAULT_WIDGETS;
    let next;
    if (current.includes(id)) {
      next = current.filter((w) => w !== id);
      // don't allow empty - keep at least one
      if (next.length === 0) next = [id];
    } else {
      // add in canonical order
      next = DEFAULT_WIDGETS.filter((w) => current.includes(w) || w === id);
    }
    await updateSettings({ dashboardWidgets: next });
  };

  const resetWidgets = async () => {
    await updateSettings({ dashboardWidgets: DEFAULT_WIDGETS });
  };

  const now = new Date();
  const ym = monthISO(now);
  const prevYm = getPreviousMonthYM();

  const thisMonth = useMemo(() => getCurrentMonthExpenses(expenses), [expenses]);
  const prevMonth = useMemo(() => getMonthExpenses(expenses, prevYm), [expenses, prevYm]);
  const thisMonthTotal = expenseTotal(thisMonth);
  const prevMonthTotal = expenseTotal(prevMonth);
  const monthDelta = prevMonthTotal > 0 ? ((thisMonthTotal - prevMonthTotal) / prevMonthTotal) * 100 : null;

  const totalAssets = sumBy(assets, (a) => a.value);
  const totalInvestments = sumBy(investments, (i) => i.currentValue);
  const totalAccountBalance = sumBy(accounts, (a) => a.balance);
  const netWorth = totalAssets + totalInvestments + totalAccountBalance;

  const catTotals = useMemo(() => categoryTotals(thisMonth), [thisMonth]);
  const catMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => { m[c.id] = c; });
    return m;
  }, [categories]);

  const pieData = catTotals.slice(0, 7).map((c, i) => ({
    name: catMap[c.category] ? categoryLabel(t, catMap[c.category]) : c.category,
    value: c.total,
    color: catMap[c.category]?.color || PIE_COLORS[i % PIE_COLORS.length],
  }));
  if (catTotals.length > 7) {
    const rest = catTotals.slice(7).reduce((s, c) => s + c.total, 0);
    pieData.push({ name: 'Other', value: rest, color: '#A8B5AF' });
  }

  const recentExpenses = [...expenses]
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 5);

  const goalsSorted = [...goals].sort((a, b) => goalProgress(b) - goalProgress(a)).slice(0, 3);

  const investTotalInvested = sumBy(investments, (i) => i.amountInvested);
  const investGain = totalInvestments - investTotalInvested;
  const investGainPct = investTotalInvested > 0 ? (investGain / investTotalInvested) * 100 : 0;

  const greetingName = user?.displayName || settings?.displayName || '';

  const showSpending = showWidget('spending');
  const showGoals = showWidget('goals');
  const showRecent = showWidget('recent');
  const showInvestments = showWidget('investments');

  return (
    <div className="page-wrap">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">{t('dash.overview')}</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">
            {greetingName ? `${t('dash.greeting')}, ${greetingName.split(' ')[0]}` : t('dash.title')}
          </h2>
          <p className="text-[14px] text-ink-muted mt-1.5">
            {formatMonth(ym)} · Tracking in TZS
          </p>
        </div>
        <button className="btn btn-secondary self-start sm:self-auto" onClick={() => setShowCustomize(true)}>
          <SlidersHorizontal size={16} /> Customize widgets
        </button>
      </div>

      {showWidget('stats') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <StatCard
            label={t('dash.netWorth')}
            value={formatTZS(netWorth, { compact: netWorth >= 1000000 })}
            sub={`Accounts ${formatTZSShort(totalAccountBalance)} · Assets ${formatTZSShort(totalAssets)} · Invest ${formatTZSShort(totalInvestments)}`}
            icon={Wallet}
            tone="green"
            to="/assets"
          />
          <StatCard
            label={t('dash.spentThisMonth')}
            value={formatTZS(thisMonthTotal, { compact: thisMonthTotal >= 1000000 })}
            sub={monthDelta === null ? 'No previous month data' : `${monthDelta > 0 ? '↑' : monthDelta < 0 ? '↓' : '•'} ${Math.abs(monthDelta).toFixed(1)}% vs last month`}
            icon={Receipt}
            tone="rose"
            to="/expenses"
          />
          <StatCard
            label={t('dash.investmentsValue')}
            value={formatTZS(totalInvestments, { compact: totalInvestments >= 1000000 })}
            sub={`${investGain >= 0 ? '+' : ''}${formatTZSShort(investGain)} (${percent(investGainPct)}) overall`}
            icon={TrendingUp}
            tone="blue"
            to="/investments"
          />
          <StatCard
            label={t('dash.goalsProgress')}
            value={`${goals.length ? Math.round(sumBy(goals, (g) => goalProgress(g)) / goals.length) : 0}%`}
            sub={`${goals.filter((g) => goalProgress(g) >= 100).length} of ${goals.length} goals completed`}
            icon={Target}
            tone="gold"
            to="/goals"
          />
        </div>
      )}

      {showWidget('accounts') && (
        <div className="card p-5 sm:p-6 mb-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="section-title">{t('dash.accounts')}</h3>
              <p className="section-sub">{t('dash.accountsSub')}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/accounts" className="text-[13px] font-semibold text-primary hover:text-primary-dark inline-flex items-center gap-1">
                {t('accounts.manage')} <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          {accounts.length === 0 ? (
            <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[14px] text-ink-muted">{t('dash.noAccounts')}</p>
              </div>
              <Link to="/accounts" className="btn btn-primary btn-sm inline-flex self-start"><Plus size={16} /> {t('dash.addAccount')}</Link>
            </div>
          ) : (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 p-4 rounded-[14px] bg-[#F7F8F7] border border-line-light">
                <div>
                  <p className="text-[12px] text-ink-muted uppercase tracking-[0.05em] font-medium">{t('dash.totalBalance')}</p>
                  <p className="text-[24px] font-bold text-ink tabular-nums mt-1">{formatTZS(totalAccountBalance)}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openAddRecord('expense')}>
                    <Plus size={15} /> {t('records.add')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAddRecord('transfer')}>
                    <ArrowLeftRight size={15} /> {t('dash.transfer')}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {accounts.map((a) => {
                  const AccIcon = a.type === 'mobile_money' ? Smartphone : a.type === 'cash' ? Banknote : a.type === 'bank' ? Landmark : Wallet;
                  return (
                    <div key={a.id} className="rounded-[14px] p-4 border border-line-light bg-surface relative overflow-hidden">
                      <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: a.color || '#0F6E56' }} />
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: (a.color || '#0F6E56') + '18', color: a.color || '#0F6E56' }}>
                          <AccIcon size={17} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-ink truncate">{a.name}</p>
                          <p className="text-[11px] text-ink-muted capitalize">{a.type === 'mobile_money' ? 'Mobile Money' : a.type}</p>
                        </div>
                      </div>
                      <p className="text-[20px] font-bold text-ink tabular-nums">{formatTZS(a.balance)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {(showSpending || showGoals) && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-5">
          {showSpending && (
            <div className={`${showGoals ? 'xl:col-span-2' : 'xl:col-span-3'} card p-5 sm:p-6`}>
              <div className="flex items-start justify-between gap-4 mb-5">
                <div>
                  <h3 className="section-title">{t('dash.spendingByCategory')}</h3>
                  <p className="section-sub">{formatMonth(ym)} · {thisMonth.length} transaction{thisMonth.length === 1 ? '' : 's'}</p>
                </div>
                <Link to="/expenses" className="text-[13px] font-semibold text-primary hover:text-primary-dark inline-flex items-center gap-1">
                  {t('dash.seeAll')} <ArrowRight size={15} />
                </Link>
              </div>

              {catTotals.length === 0 ? (
                <div className="py-10 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#F3F5F3] text-ink-muted flex items-center justify-center mx-auto mb-3">
                    <Receipt size={22} />
                  </div>
                  <p className="text-[14px] font-medium text-ink">{t('dash.noExpensesThisMonth')}</p>
                  <p className="text-[13px] text-ink-muted mt-1 mb-4">{t('dash.addFirstExpense')}</p>
                  <Link to="/expenses" className="btn btn-primary btn-sm inline-flex">
                    <Plus size={16} /> Add expense
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 items-center">
                  <div className="h-[220px] relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={68}
                          outerRadius={96}
                          paddingAngle={3}
                          cornerRadius={5}
                          stroke="none"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatTZS(value)}
                          contentStyle={{ borderRadius: '10px', border: '1px solid #E6E7E3', boxShadow: '0 4px 12px rgba(0,0,0,0.06)', fontSize: '13px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[11px] text-ink-muted font-medium uppercase tracking-[0.06em]">Total</span>
                      <span className="text-[18px] font-bold text-ink tabular-nums mt-0.5">{formatTZSShort(thisMonthTotal)}</span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {catTotals.slice(0, 6).map((c) => {
                      const cat = catMap[c.category];
                      const pctVal = thisMonthTotal > 0 ? (c.total / thisMonthTotal) * 100 : 0;
                      return (
                        <div key={c.category} className="flex items-center gap-3">
                          <CategoryDot color={cat?.color || '#8A9A93'} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-3 mb-1.5">
                              <span className="text-[13px] text-ink truncate">{cat ? categoryLabel(t, cat) : c.category}</span>
                              <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(c.total)}</span>
                            </div>
                            <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${pctVal}%`, backgroundColor: cat?.color || '#8A9A93' }} />
                            </div>
                          </div>
                          <span className="text-[11px] text-ink-muted tabular-nums w-10 text-right">{pctVal.toFixed(0)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {showGoals && (
            <div className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h3 className="section-title">{t('dash.goalsSnapshot')}</h3>
                  <p className="section-sub">{t('dash.topPriorities')}</p>
                </div>
                <Link to="/goals" className="text-[13px] font-semibold text-primary hover:text-primary-dark inline-flex items-center gap-1">
                  {t('dash.view')} <ArrowRight size={15} />
                </Link>
              </div>
              {goalsSorted.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-[14px] text-ink-muted">{t('dash.noGoalsYet')}</p>
                  <Link to="/goals" className="text-[13px] font-semibold text-primary mt-2 inline-block">{t('dash.createGoal')}</Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {goalsSorted.map((g) => {
                    const p = goalProgress(g);
                    return (
                      <div key={g.id}>
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-ink truncate">{g.name}</p>
                            <p className="text-[11px] text-ink-muted">{g.type === 'long' ? 'Long-term' : 'Short-term'}</p>
                          </div>
                          <span className="text-[13px] font-semibold text-ink tabular-nums">{p.toFixed(0)}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${p}%`, backgroundColor: p >= 100 ? '#2E9B6A' : '#0F6E56' }} />
                        </div>
                        <p className="text-[11px] text-ink-muted mt-1.5 tabular-nums">
                          {formatTZSShort(g.savedAmount)} of {formatTZSShort(g.targetAmount)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {(showRecent || showInvestments) && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {showRecent && (
            <div className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h3 className="section-title">{t('dash.recentExpenses')}</h3>
                  <p className="section-sub">{t('dash.latestTransactions')}</p>
                </div>
                <Link to="/expenses" className="text-[13px] font-semibold text-primary hover:text-primary-dark inline-flex items-center gap-1">
                  {t('dash.seeAll')} <ArrowRight size={15} />
                </Link>
              </div>
              {recentExpenses.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-8 text-center">{t('dash.noExpensesYet')}</p>
              ) : (
                <div className="divide-y divide-line-light">
                  {recentExpenses.map((e) => {
                    const cat = catMap[e.category];
                    return (
                      <div key={e.id} className="py-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: (cat?.color || '#8A9A93') + '1A', color: cat?.color || '#6B7C76' }}>
                          <span className="text-[12px] font-bold">{(cat?.name || 'O').charAt(0)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium text-ink truncate">{e.note || (cat ? categoryLabel(t, cat) : 'Expense')}</p>
                          <p className="text-[12px] text-ink-muted">{cat ? categoryLabel(t, cat) : 'Other'} · {formatDate(e.date)}</p>
                        </div>
                        <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(e.amount)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {showInvestments && (
            <div className="card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h3 className="section-title">{t('dash.investments')}</h3>
                  <p className="section-sub">{t('dash.performance')}</p>
                </div>
                <Link to="/investments" className="text-[13px] font-semibold text-primary hover:text-primary-dark inline-flex items-center gap-1">
                  {t('dash.view')} <ArrowRight size={15} />
                </Link>
              </div>
              {investments.length === 0 ? (
                <p className="text-[14px] text-ink-muted py-8 text-center">{t('dash.noInvestmentsYet')}</p>
              ) : (
                <div className="divide-y divide-line-light">
                  {investments.slice(0, 5).map((inv) => {
                    const growth = investmentMonthlyGrowthRate(inv);
                    const up = growth === null ? null : growth >= 0;
                    return (
                      <div key={inv.id} className="py-3 flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0 ${up === null ? 'bg-[#F3F5F3] text-ink-muted' : up ? 'bg-success-soft text-[#1F8A58]' : 'bg-danger-soft text-[#D04A4A]'}`}>
                          {up === null ? <TrendingUp size={16} /> : up ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium text-ink truncate">{inv.name}</p>
                          <p className="text-[12px] text-ink-muted">{inv.symbol ? `${inv.symbol} · ` : ''}{inv.type === 'dse_stock' ? 'DSE Stock' : inv.type === 'unit_trust' ? 'Unit Trust' : inv.type === 'fixed_deposit' ? 'Fixed Deposit' : 'Investment'}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(inv.currentValue)}</p>
                          <p className={`text-[12px] font-medium tabular-nums ${up === null ? 'text-ink-muted' : up ? 'text-[#1F8A58]' : 'text-[#D04A4A]'}`}>
                            {growth === null ? '—' : percent(growth)} / mo
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <Link to="/market" className="mt-4 flex items-center justify-between gap-3 p-3 rounded-[12px] bg-[#F6F8F6] border border-[#EAEDEA] hover:bg-[#F1F4F2] transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-primary-soft text-primary flex items-center justify-center">
                    <BarChart3 size={17} />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-ink">DSE market review</p>
                    <p className="text-[11px] text-ink-muted">See live Dar es Salaam Stock Exchange prices</p>
                  </div>
                </div>
                <ArrowUpRight size={17} className="text-ink-muted" />
              </Link>
            </div>
          )}
        </div>
      )}

      <Modal open={showCustomize} onClose={() => setShowCustomize(false)} title="Customize homepage widgets">
        <p className="text-[13px] text-ink-muted mb-4 leading-relaxed">Choose which widgets appear on your homepage. Your choice is saved to your account/settings.</p>
        <div className="space-y-2">
          {ALL_WIDGETS.map((w) => {
            const enabled = showWidget(w.id);
            return (
              <label key={w.id} className={`flex items-start gap-3 p-3 rounded-[12px] border cursor-pointer transition-colors ${enabled ? 'bg-primary-soft/40 border-[#CFE5DD]' : 'bg-surface border-line-light hover:bg-[#FAFAF8]'}`}>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleWidget(w.id)}
                  className="mt-1 h-4 w-4 rounded border-line accent-[#0F6E56]"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-ink">{w.label}</p>
                  <p className="text-[12px] text-ink-muted mt-0.5">{w.description}</p>
                </div>
              </label>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-3 mt-5 pt-4 border-t border-line-light">
          <button type="button" className="text-[13px] font-medium text-ink-muted hover:text-ink" onClick={resetWidgets}>Reset to default</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCustomize(false)}>Done</button>
        </div>
      </Modal>

      <Modal open={showAddRecord} onClose={() => setShowAddRecord(false)} title={t('records.add')} wide>
        <RecordForm
          key={addRecordType}
          initialType={addRecordType}
          accounts={accounts}
          investments={investments}
          categories={categories}
          onSubmitExpense={handleAddExpense}
          onSubmitIncome={handleAddIncome}
          onSubmitTransfer={handleAddTransfer}
          onCancel={() => setShowAddRecord(false)}
        />
      </Modal>
    </div>
  );
}
