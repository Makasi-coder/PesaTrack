import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Pencil, X, Calendar, Filter, Receipt, Landmark } from 'lucide-react';
import { useData, todayISO, monthISO } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatDate, formatMonth, relativeDay } from '../utils/format';
import { expenseTotal, categoryTotals, getMonthExpenses } from '../utils/calc';
import { useT, categoryLabel } from '../i18n';

const emptyForm = () => ({
  amount: '',
  category: 'food',
  note: '',
  date: todayISO(),
  accountId: '',
});

function ExpenseForm({ initial, categories, accounts = [], onSubmit, onCancel, submitLabel }) {
  const t = useT();
  const [form, setForm] = useState(() => {
    if (initial) return initial;
    const base = emptyForm();
    // Default to first account if available (expenses should come from accounts)
    if (accounts.length > 0) base.accountId = accounts[0].id;
    return base;
  });
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) { setErr('Enter a valid amount greater than 0.'); return; }
    if (!form.date) { setErr('Please select a date.'); return; }
    setErr('');
    onSubmit({
      amount: Math.round(amount),
      category: form.category || 'other',
      note: (form.note || '').trim(),
      date: form.date,
      accountId: form.accountId || '',
    });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div>
        <label className="label" htmlFor="exp-amount">{t('exp.amount')}</label>
        <input
          id="exp-amount"
          className="input"
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          placeholder="e.g. 25000"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          autoFocus
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="exp-category">{t('exp.category')}</label>
          <select
            id="exp-category"
            className="input"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{categoryLabel(t, c)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="exp-date">{t('exp.date')}</label>
          <input
            id="exp-date"
            className="input"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="exp-account">{t('exp.fromAccount')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
        <select
          id="exp-account"
          className="input"
          value={form.accountId || ''}
          onChange={(e) => setForm({ ...form, accountId: e.target.value })}
        >
          <option value="">{t('exp.noAccount')}</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name} ({formatTZS(a.balance)})</option>
          ))}
        </select>
        <p className="text-[11px] text-ink-muted mt-1.5">{t('exp.accountHint')}</p>
      </div>
      <div>
        <label className="label" htmlFor="exp-note">{t('exp.note')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
        <input
          id="exp-note"
          className="input"
          type="text"
          placeholder={t('exp.notePlaceholder')}
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          maxLength={120}
        />
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
        <button type="submit" className="btn btn-primary">{submitLabel || t('common.save')}</button>
      </div>
    </form>
  );
}

export default function Expenses() {
  const t = useT();
  const { data, categories, addExpense, updateExpense, removeExpense } = useData();
  const expenses = data.expenses || [];
  const accounts = data.accounts || [];
  const accountMap = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a])), [accounts]);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterMonth, setFilterMonth] = useState(monthISO(new Date()));

  const catMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => { m[c.id] = c; });
    return m;
  }, [categories]);

  const monthOptions = useMemo(() => {
    const set = new Set();
    expenses.forEach((e) => { if (e.date) set.add(e.date.slice(0, 7)); });
    set.add(monthISO(new Date()));
    return Array.from(set).sort().reverse();
  }, [expenses]);

  const filtered = useMemo(() => {
    let list = [...expenses];
    if (filterMonth !== 'all') list = list.filter((e) => (e.date || '').slice(0, 7) === filterMonth);
    if (filterCat !== 'all') list = list.filter((e) => e.category === filterCat);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((e) =>
        (e.note || '').toLowerCase().includes(q) ||
        (catMap[e.category]?.name || '').toLowerCase().includes(q) ||
        String(e.amount).includes(q)
      );
    }
    list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    return list;
  }, [expenses, filterMonth, filterCat, query, catMap]);

  const total = expenseTotal(filtered);
  const catTotals = useMemo(() => categoryTotals(filtered), [filtered]);

  const grouped = useMemo(() => {
    const groups = [];
    const map = new Map();
    filtered.forEach((e) => {
      const key = e.date || 'unknown';
      if (!map.has(key)) { map.set(key, []); groups.push({ date: key, items: map.get(key) }); }
      map.get(key).push(e);
    });
    return groups;
  }, [filtered]);

  const handleAdd = async (payload) => {
    await addExpense(payload);
    setShowAdd(false);
  };

  const handleEdit = async (payload) => {
    await updateExpense(editing.id, payload);
    setEditing(null);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this expense?')) return;
    await removeExpense(id);
  };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">{t('nav.expenses')}</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">{t('exp.title')}</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">{t('exp.subtitle')}</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> {t('exp.add')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('exp.totalShown')}</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(total)}</p>
          <p className="text-[12px] text-ink-muted mt-1">{filtered.length} transaction{filtered.length === 1 ? '' : 's'}</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('exp.topCategory')}</p>
          <p className="mt-2 text-[20px] font-bold text-ink truncate">
            {catTotals[0] ? (catMap[catTotals[0].category] ? categoryLabel(t, catMap[catTotals[0].category]) : catTotals[0].category) : '—'}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">
            {catTotals[0] ? formatTZS(catTotals[0].total) : 'No data for this period'}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('exp.dailyAverage')}</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">
            {(() => {
              if (filtered.length === 0) return 'TZS 0';
              const days = new Set(filtered.map((e) => e.date)).size || 1;
              return formatTZS(Math.round(total / days));
            })()}
          </p>
          <p className="text-[12px] text-ink-muted mt-1">Based on active days</p>
        </div>
      </div>

      <div className="card p-4 sm:p-5 mb-5">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              className="input !pl-9"
              placeholder={t('exp.search')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-faint hover:text-ink rounded"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="flex gap-3 flex-col sm:flex-row">
            <select className="input sm:w-[190px]" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
              <option value="all">{t('exp.allMonths')}</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>{formatMonth(m)}</option>
              ))}
            </select>
            <select className="input sm:w-[200px]" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
              <option value="all">{t('exp.allCategories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{categoryLabel(t, c)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="empty-state py-14">
            <div className="empty-icon"><Receipt size={24} /></div>
            <h3>{t('exp.noFound')}</h3>
            <p>{expenses.length === 0 ? t('exp.noneYet') : t('exp.tryDifferent')}</p>
            {expenses.length === 0 && (
              <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}>
                <Plus size={16} /> Add expense
              </button>
            )}
          </div>
        ) : (
          <div>
            {grouped.map((group) => (
              <div key={group.date}>
                <div className="px-5 py-2.5 bg-[#F8F9F8] border-b border-line-light flex items-center justify-between gap-3">
                  <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-[0.05em]">
                    {relativeDay(group.date)}
                  </span>
                  <span className="text-[12px] font-medium text-ink-muted tabular-nums">
                    {formatTZS(expenseTotal(group.items))}
                  </span>
                </div>
                <div className="divide-y divide-line-light">
                  {group.items.map((e) => {
                    const cat = catMap[e.category];
                    return (
                      <div key={e.id} className="px-5 py-3.5 flex items-center gap-3 sm:gap-4 hover:bg-[#FAFBFA] transition-colors group">
                        <div
                          className="w-10 h-10 rounded-[11px] flex items-center justify-center flex-shrink-0 text-[13px] font-bold"
                          style={{ backgroundColor: (cat?.color || '#8A9A93') + '18', color: cat?.color || '#6B7C76' }}
                        >
                          {(cat?.name || 'O').charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium text-ink truncate">{e.note || (cat ? categoryLabel(t, cat) : 'Expense')}</p>
                          <p className="text-[12px] text-ink-muted mt-0.5">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat?.color || '#8A9A93' }}></span>
                              {cat ? categoryLabel(t, cat) : 'Other'}
                              {e.accountId && accountMap[e.accountId] ? ` · ${accountMap[e.accountId].name}` : ''}
                            </span>
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-[15px] font-semibold text-ink tabular-nums">{formatTZS(e.amount)}</p>
                        </div>
                        <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
                          <button
                            className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg transition-colors"
                            onClick={() => setEditing(e)}
                            aria-label="Edit expense"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg transition-colors"
                            onClick={() => handleDelete(e.id)}
                            aria-label="Delete expense"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={t('exp.add')}>
        <ExpenseForm
          categories={categories}
          accounts={accounts}
          onSubmit={handleAdd}
          onCancel={() => setShowAdd(false)}
          submitLabel={t('exp.add')}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={t('exp.edit')}>
        {editing && (
          <ExpenseForm
            initial={{ amount: editing.amount, category: editing.category, note: editing.note || '', date: editing.date || todayISO(), accountId: editing.accountId || '' }}
            categories={categories}
            accounts={accounts}
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
            submitLabel={t('common.saveChanges')}
          />
        )}
      </Modal>
    </div>
  );
}
