import { monthISO } from '../store/DataContext';

export function sumBy(items, fn) {
  return (items || []).reduce((acc, item) => acc + (Number(fn(item)) || 0), 0);
}

export function groupBy(items, fn) {
  return (items || []).reduce((acc, item) => {
    const key = fn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

export function getMonthExpenses(expenses, ym) {
  return (expenses || []).filter((e) => (e.date || '').slice(0, 7) === ym);
}

export function getCurrentMonthExpenses(expenses) {
  return getMonthExpenses(expenses, monthISO(new Date()));
}

export function getPreviousMonthYM() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return monthISO(d);
}

export function expenseTotal(expenses) {
  return sumBy(expenses, (e) => e.amount);
}

export function categoryTotals(expenses) {
  const map = {};
  for (const e of expenses || []) {
    const k = e.category || 'other';
    map[k] = (map[k] || 0) + (Number(e.amount) || 0);
  }
  return Object.entries(map)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

export function monthlyTotals(expenses, monthsBack = 6) {
  const now = new Date();
  const result = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = monthISO(d);
    const total = expenseTotal(getMonthExpenses(expenses, ym));
    result.push({ month: ym, total });
  }
  return result;
}

export function investmentMonthlyGrowthRate(investment) {
  // Returns the latest month-over-month growth rate as a percentage (e.g. 3.5 means +3.5%)
  const snaps = [...(investment?.snapshots || [])]
    .filter((s) => s && s.month && Number(s.value) > 0)
    .sort((a, b) => a.month.localeCompare(b.month));
  if (snaps.length < 2) {
    // fallback: use amountInvested vs currentValue as a single-period growth
    const invested = Number(investment?.amountInvested) || 0;
    const current = Number(investment?.currentValue) || 0;
    if (invested > 0 && current > 0) {
      return ((current - invested) / invested) * 100;
    }
    return null;
  }
  const prev = Number(snaps[snaps.length - 2].value) || 0;
  const curr = Number(snaps[snaps.length - 1].value) || 0;
  if (prev <= 0) return null;
  return ((curr - prev) / prev) * 100;
}

export function investmentTotalGrowthRate(investment) {
  const invested = Number(investment?.amountInvested) || 0;
  const current = Number(investment?.currentValue) || 0;
  if (invested <= 0) return null;
  return ((current - invested) / invested) * 100;
}

export function investmentGrowthSeries(investment) {
  const snaps = [...(investment?.snapshots || [])]
    .filter((s) => s && s.month)
    .sort((a, b) => a.month.localeCompare(b.month));
  return snaps.map((s, i) => {
    let growth = null;
    if (i > 0) {
      const prev = Number(snaps[i - 1].value) || 0;
      const curr = Number(s.value) || 0;
      if (prev > 0) growth = ((curr - prev) / prev) * 100;
    }
    return { month: s.month, value: Number(s.value) || 0, growth };
  });
}

export function goalProgress(goal) {
  const target = Number(goal?.targetAmount) || 0;
  const saved = Number(goal?.savedAmount) || 0;
  if (target <= 0) return 0;
  return Math.min(100, (saved / target) * 100);
}

export function daysUntil(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const n0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d0 - n0) / 86400000);
}
