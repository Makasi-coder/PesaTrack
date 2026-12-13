import { useMemo, useState } from 'react';
import { Plus, ArrowLeftRight, TrendingDown, TrendingUp, Trash2, Receipt, Wallet, Landmark } from 'lucide-react';
import { useData, todayISO, monthISO } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatDate } from '../utils/format';
import { useT, categoryLabel } from '../i18n';

const emptyExpense = (accounts) => ({
  amount: '',
  category: 'food',
  note: '',
  date: todayISO(),
  accountId: accounts[0]?.id || '',
});

const emptyIncome = (accounts) => ({
  amount: '',
  source: '',
  note: '',
  date: todayISO(),
  accountId: accounts[0]?.id || '',
});

const emptyTransfer = (accounts) => ({
  fromType: 'account',
  fromId: accounts[0]?.id || '',
  toType: accounts.length > 1 ? 'account' : 'investment',
  toId: accounts.length > 1 ? (accounts[1]?.id || '') : '',
  amount: '',
  note: '',
  date: todayISO(),
});

function TypePill({ active, onClick, icon: Icon, label, tone = 'primary' }) {
  const activeCls = tone === 'danger'
    ? 'bg-danger-soft text-[#C04343] border-[#F2DADA]'
    : tone === 'success'
    ? 'bg-success-soft text-[#1F8A58] border-[#D6ECE1]'
    : 'bg-primary-soft text-primary border-[#CFE5DD]';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 min-w-[100px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[12px] border text-[14px] font-semibold transition-colors ${active ? activeCls : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}

function EndpointSelect({ label, type, id, onTypeChange, onIdChange, accounts, investments, excludeType, excludeId }) {
  const options = type === 'investment' ? investments : accounts;
  return (
    <div>
      <label className="label">{label}</label>
      <div className="grid grid-cols-2 gap-2">
        <select className="input" value={type} onChange={(e) => onTypeChange(e.target.value)}>
          <option value="account">Account</option>
          <option value="investment">Investment</option>
        </select>
        <select className="input" value={id} onChange={(e) => onIdChange(e.target.value)}>
          <option value="">{type === 'investment' ? 'Select investment' : 'Select account'}</option>
          {options.map((o) => {
            const disabled = excludeType === type && excludeId === o.id;
            return (
              <option key={o.id} value={o.id} disabled={disabled}>
                {o.name}{type === 'account' ? ` (${formatTZS(o.balance)})` : ''}
              </option>
            );
          })}
        </select>
      </div>
    </div>
  );
}

function RecordForm({ accounts, investments, categories, onSubmitExpense, onSubmitIncome, onSubmitTransfer, onCancel }) {
  const t = useT();
  const [type, setType] = useState('expense'); // expense | income | transfer
  const [expense, setExpense] = useState(() => emptyExpense(accounts));
  const [income, setIncome] = useState(() => emptyIncome(accounts));
  const [transfer, setTransfer] = useState(() => emptyTransfer(accounts));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submitExpense = async (e) => {
    e.preventDefault();
    const amount = Number(expense.amount);
    if (!amount || amount <= 0) { setErr('Enter a valid amount greater than 0.'); return; }
    if (!expense.date) { setErr('Please select a date.'); return; }
    setErr(''); setBusy(true);
    try {
      await onSubmitExpense({
        amount: Math.round(amount),
        category: expense.category || 'other',
        note: (expense.note || '').trim(),
        date: expense.date,
        accountId: expense.accountId || '',
      });
    } catch (e2) {
      setErr(e2?.message || 'Could not save expense.');
    } finally { setBusy(false); }
  };

  const submitIncome = async (e) => {
    e.preventDefault();
    const amount = Number(income.amount);
    if (!amount || amount <= 0) { setErr('Enter a valid amount greater than 0.'); return; }
    if (!income.date) { setErr('Please select a date.'); return; }
    setErr(''); setBusy(true);
    try {
      await onSubmitIncome({
        amount: Math.round(amount),
        source: (income.source || '').trim(),
        note: (income.note || '').trim(),
        date: income.date,
        accountId: income.accountId || '',
      });
    } catch (e2) {
      setErr(e2?.message || 'Could not save income.');
    } finally { setBusy(false); }
  };

  const submitTransfer = async (e) => {
    e.preventDefault();
    const amount = Number(transfer.amount);
    if (!amount || amount <= 0) { setErr('Enter a valid amount greater than 0.'); return; }
    if (!transfer.fromId || !transfer.toId) { setErr('Select both source and destination.'); return; }
    if (transfer.fromType === transfer.toType && transfer.fromId === transfer.toId) { setErr('Choose two different accounts/investments.'); return; }
    setErr(''); setBusy(true);
    try {
      await onSubmitTransfer({ ...transfer, amount: Math.round(amount) });
    } catch (e2) {
      setErr(e2?.message || 'Could not save transfer.');
    } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="flex gap-2 mb-5">
        <TypePill active={type === 'expense'} onClick={() => { setType('expense'); setErr(''); }} icon={TrendingDown} label={t('records.expense')} tone="danger" />
        <TypePill active={type === 'income'} onClick={() => { setType('income'); setErr(''); }} icon={TrendingUp} label={t('records.income')} tone="success" />
        <TypePill active={type === 'transfer'} onClick={() => { setType('transfer'); setErr(''); }} icon={ArrowLeftRight} label={t('records.transfer')} tone="primary" />
      </div>

      {err && <div className="mb-4 px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}

      {type === 'expense' && (
        <form onSubmit={submitExpense} className="space-y-4">
          <div>
            <label className="label" htmlFor="rec-exp-amount">{t('exp.amount')}</label>
            <input id="rec-exp-amount" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 25000" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} autoFocus />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="rec-exp-category">{t('exp.category')}</label>
              <select id="rec-exp-category" className="input" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{categoryLabel(t, c)}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rec-exp-date">{t('exp.date')}</label>
              <input id="rec-exp-date" className="input" type="date" value={expense.date} onChange={(e) => setExpense({ ...expense, date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="rec-exp-account">{t('exp.fromAccount')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
            <select id="rec-exp-account" className="input" value={expense.accountId || ''} onChange={(e) => setExpense({ ...expense, accountId: e.target.value })}>
              <option value="">{t('exp.noAccount')}</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatTZS(a.balance)})</option>)}
            </select>
            <p className="text-[11px] text-ink-muted mt-1.5">{t('exp.accountHint')}</p>
          </div>
          <div>
            <label className="label" htmlFor="rec-exp-note">{t('exp.note')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
            <input id="rec-exp-note" className="input" type="text" placeholder={t('exp.notePlaceholder')} value={expense.note} onChange={(e) => setExpense({ ...expense, note: e.target.value })} maxLength={120} />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : t('common.save')}</button>
          </div>
        </form>
      )}

      {type === 'income' && (
        <form onSubmit={submitIncome} className="space-y-4">
          <div>
            <label className="label" htmlFor="rec-inc-amount">{t('common.amount')} (TZS)</label>
            <input id="rec-inc-amount" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 500000" value={income.amount} onChange={(e) => setIncome({ ...income, amount: e.target.value })} autoFocus />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="rec-inc-source">{t('records.incomeSource')}</label>
              <input id="rec-inc-source" className="input" type="text" placeholder="e.g. Salary, Business, Gift" value={income.source} onChange={(e) => setIncome({ ...income, source: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="rec-inc-date">{t('common.date')}</label>
              <input id="rec-inc-date" className="input" type="date" value={income.date} onChange={(e) => setIncome({ ...income, date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="rec-inc-account">{t('records.incomeTo')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
            <select id="rec-inc-account" className="input" value={income.accountId || ''} onChange={(e) => setIncome({ ...income, accountId: e.target.value })}>
              <option value="">{t('exp.noAccount')}</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatTZS(a.balance)})</option>)}
            </select>
            <p className="text-[11px] text-ink-muted mt-1.5">If selected, the income amount will be added to this account balance.</p>
          </div>
          <div>
            <label className="label" htmlFor="rec-inc-note">{t('common.note')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
            <input id="rec-inc-note" className="input" type="text" placeholder="Add a note" value={income.note} onChange={(e) => setIncome({ ...income, note: e.target.value })} maxLength={120} />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : t('common.save')}</button>
          </div>
        </form>
      )}

      {type === 'transfer' && (
        <form onSubmit={submitTransfer} className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <EndpointSelect
              label={t('records.from')}
              type={transfer.fromType}
              id={transfer.fromId}
              onTypeChange={(v) => setTransfer({ ...transfer, fromType: v, fromId: '' })}
              onIdChange={(v) => setTransfer({ ...transfer, fromId: v })}
              accounts={accounts}
              investments={investments}
              excludeType={transfer.toType}
              excludeId={transfer.toId}
            />
            <EndpointSelect
              label={t('records.to')}
              type={transfer.toType}
              id={transfer.toId}
              onTypeChange={(v) => setTransfer({ ...transfer, toType: v, toId: '' })}
              onIdChange={(v) => setTransfer({ ...transfer, toId: v })}
              accounts={accounts}
              investments={investments}
              excludeType={transfer.fromType}
              excludeId={transfer.fromId}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="rec-tr-amount">{t('common.amount')} (TZS)</label>
              <input id="rec-tr-amount" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 50000" value={transfer.amount} onChange={(e) => setTransfer({ ...transfer, amount: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="rec-tr-date">{t('common.date')}</label>
              <input id="rec-tr-date" className="input" type="date" value={transfer.date} onChange={(e) => setTransfer({ ...transfer, date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="rec-tr-note">{t('common.note')} <span className="text-ink-faint font-normal">({t('common.optional')})</span></label>
            <input id="rec-tr-note" className="input" type="text" placeholder="e.g. Move to investment" value={transfer.note} onChange={(e) => setTransfer({ ...transfer, note: e.target.value })} />
          </div>
          <p className="text-[11px] text-ink-muted">Transfers can move money between accounts and investments. Account balances and investment values are adjusted automatically.</p>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : t('common.save')}</button>
          </div>
        </form>
      )}
    </div>
  );
}

function RecordRow({ record, categoryMap, accountMap, investmentMap, onDelete }) {
  const t = useT();
  const type = record._type;

  if (type === 'transfer') {
    const fromType = record.fromType || 'account';
    const toType = record.toType || 'account';
    const fromId = record.fromId || record.fromAccountId;
    const toId = record.toId || record.toAccountId;
    const fromName = fromType === 'investment' ? (investmentMap[fromId]?.name || 'Investment') : (accountMap[fromId]?.name || 'Account');
    const toName = toType === 'investment' ? (investmentMap[toId]?.name || 'Investment') : (accountMap[toId]?.name || 'Account');
    return (
      <div className="px-5 py-3.5 flex items-center gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
          <ArrowLeftRight size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[14px] font-medium text-ink truncate">{fromName} <span className="text-ink-muted">→</span> {toName}</p>
            <span className="inline-flex px-1.5 py-0.5 rounded-md bg-primary-soft text-primary text-[10px] font-bold uppercase tracking-[0.03em]">Transfer</span>
          </div>
          <p className="text-[12px] text-ink-muted">{record.note ? `${record.note} · ` : ''}{formatDate(record.date)}</p>
        </div>
        <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(record.amount)}</p>
        <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(record)} aria-label="Delete record">
          <Trash2 size={15} />
        </button>
      </div>
    );
  }

  if (type === 'income') {
    const acc = accountMap[record.accountId];
    return (
      <div className="px-5 py-3.5 flex items-center gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-success-soft text-[#1F8A58] flex items-center justify-center flex-shrink-0">
          <TrendingUp size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[14px] font-medium text-ink truncate">{record.source || record.note || 'Income'}</p>
            <span className="inline-flex px-1.5 py-0.5 rounded-md bg-success-soft text-[#1F8A58] text-[10px] font-bold uppercase tracking-[0.03em]">Income</span>
          </div>
          <p className="text-[12px] text-ink-muted">{[record.note && record.source ? record.note : null, acc?.name, formatDate(record.date)].filter(Boolean).join(' · ')}</p>
        </div>
        <p className="text-[14px] font-semibold text-[#1F8A58] tabular-nums">+{formatTZS(record.amount)}</p>
        <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(record)} aria-label="Delete record">
          <Trash2 size={15} />
        </button>
      </div>
    );
  }

  // expense
  const cat = categoryMap[record.category];
  const acc = accountMap[record.accountId];
  return (
    <div className="px-5 py-3.5 flex items-center gap-3">
      <div className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: (cat?.color || '#8A9A93') + '1A', color: cat?.color || '#6B7C76' }}>
        <span className="text-[12px] font-bold">{(cat?.name || 'O').charAt(0)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-medium text-ink truncate">{record.note || (cat ? categoryLabel(t, cat) : 'Expense')}</p>
          <span className="inline-flex px-1.5 py-0.5 rounded-md bg-danger-soft text-[#C04343] text-[10px] font-bold uppercase tracking-[0.03em]">Expense</span>
        </div>
        <p className="text-[12px] text-ink-muted">{[cat ? categoryLabel(t, cat) : 'Other', acc?.name, formatDate(record.date)].filter(Boolean).join(' · ')}</p>
      </div>
      <p className="text-[14px] font-semibold text-ink tabular-nums">-{formatTZS(record.amount)}</p>
      <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(record)} aria-label="Delete record">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export default function Records() {
  const t = useT();
  const { data, categories, addExpense, removeExpense, addIncome, removeIncome, addTransfer, removeTransfer } = useData();
  const accounts = data.accounts || [];
  const investments = data.investments || [];
  const expenses = data.expenses || [];
  const incomes = data.incomes || [];
  const transfers = data.transfers || [];

  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState('all'); // all | expense | income | transfer
  const [month, setMonth] = useState(monthISO(new Date()));

  const accountMap = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a])), [accounts]);
  const investmentMap = useMemo(() => Object.fromEntries(investments.map((a) => [a.id, a])), [investments]);
  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);

  const allRecords = useMemo(() => {
    const list = [
      ...expenses.map((e) => ({ ...e, _type: 'expense' })),
      ...incomes.map((e) => ({ ...e, _type: 'income' })),
      ...transfers.map((e) => ({ ...e, _type: 'transfer' })),
    ];
    list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    return list;
  }, [expenses, incomes, transfers]);

  const monthOptions = useMemo(() => {
    const set = new Set([monthISO(new Date())]);
    allRecords.forEach((r) => { if (r.date) set.add(r.date.slice(0, 7)); });
    return Array.from(set).sort().reverse();
  }, [allRecords]);

  const filtered = useMemo(() => {
    return allRecords.filter((r) => {
      if (filter !== 'all' && r._type !== filter) return false;
      if (month !== 'all' && (r.date || '').slice(0, 7) !== month) return false;
      return true;
    });
  }, [allRecords, filter, month]);

  const totals = useMemo(() => {
    const expense = filtered.filter((r) => r._type === 'expense').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const income = filtered.filter((r) => r._type === 'income').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const transfer = filtered.filter((r) => r._type === 'transfer').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    return { expense, income, transfer };
  }, [filtered]);

  const handleDelete = async (record) => {
    if (!confirm(t('records.deleteConfirm'))) return;
    if (record._type === 'expense') await removeExpense(record.id);
    else if (record._type === 'income') await removeIncome(record.id);
    else if (record._type === 'transfer') await removeTransfer(record.id);
  };

  const handleAddExpense = async (payload) => { await addExpense(payload); setShowAdd(false); };
  const handleAddIncome = async (payload) => { await addIncome(payload); setShowAdd(false); };
  const handleAddTransfer = async (payload) => { await addTransfer(payload); setShowAdd(false); };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">{t('nav.records')}</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">{t('records.title')}</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">{t('records.subtitle')}</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> {t('records.add')}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('records.income')}</p>
          <p className="mt-2 text-[24px] font-bold text-[#1F8A58] tabular-nums tracking-[-0.01em]">{formatTZS(totals.income)}</p>
          <p className="text-[12px] text-ink-muted mt-1">Selected period</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('records.expense')}</p>
          <p className="mt-2 text-[24px] font-bold text-[#C04343] tabular-nums tracking-[-0.01em]">{formatTZS(totals.expense)}</p>
          <p className="text-[12px] text-ink-muted mt-1">Selected period</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">{t('records.transfer')}</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(totals.transfer)}</p>
          <p className="text-[12px] text-ink-muted mt-1">Moved between accounts/investments</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-line-light flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div>
            <h3 className="text-[16px] font-bold text-ink">{t('records.allRecords')}</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">{filtered.length} record{filtered.length === 1 ? '' : 's'}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <select className="input !w-auto min-w-[150px]" value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="all">All months</option>
              {monthOptions.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select className="input !w-auto min-w-[140px]" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All types</option>
              <option value="expense">{t('records.expense')}</option>
              <option value="income">{t('records.income')}</option>
              <option value="transfer">{t('records.transfer')}</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state py-14">
            <div className="empty-icon"><Receipt size={24} /></div>
            <h3>{t('records.noRecords')}</h3>
            <p>{t('records.addFirst')}</p>
            <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}><Plus size={16} /> {t('records.add')}</button>
          </div>
        ) : (
          <div className="divide-y divide-line-light">
            {filtered.map((r) => (
              <RecordRow
                key={`${r._type}-${r.id}`}
                record={r}
                categoryMap={categoryMap}
                accountMap={accountMap}
                investmentMap={investmentMap}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={t('records.add')} wide>
        <RecordForm
          accounts={accounts}
          investments={investments}
          categories={categories}
          onSubmitExpense={handleAddExpense}
          onSubmitIncome={handleAddIncome}
          onSubmitTransfer={handleAddTransfer}
          onCancel={() => setShowAdd(false)}
        />
      </Modal>
    </div>
  );
}
