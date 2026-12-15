import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, ArrowLeftRight, TrendingDown, TrendingUp, Trash2, Receipt, Pencil } from 'lucide-react';
import { useData, monthISO } from '../store/DataContext';
import Modal from '../components/Modal';
import RecordForm from '../components/RecordForm';
import { formatTZS, formatDate } from '../utils/format';
import { useT, categoryLabel } from '../i18n';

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
        <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => onEdit(record)} aria-label="Edit record">
          <Pencil size={15} />
        </button>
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
        <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => onEdit(record)} aria-label="Edit record">
          <Pencil size={15} />
        </button>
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
      <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => onEdit(record)} aria-label="Edit record">
        <Pencil size={15} />
      </button>
      <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(record)} aria-label="Delete record">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export default function Records() {
  const t = useT();
  const { data, categories, addExpense, updateExpense, removeExpense, addIncome, updateIncome, removeIncome, addTransfer, updateTransfer, removeTransfer } = useData();
  const accounts = data.accounts || [];
  const investments = data.investments || [];
  const expenses = data.expenses || [];
  const incomes = data.incomes || [];
  const transfers = data.transfers || [];

  const [searchParams, setSearchParams] = useSearchParams();
  const [showAdd, setShowAdd] = useState(false);
  const [addType, setAddType] = useState('expense');
  const [editing, setEditing] = useState(null); // record with _type
  const [filter, setFilter] = useState('all'); // all | expense | income | transfer
  const [month, setMonth] = useState(monthISO(new Date()));

  // Support deep-linking like /records?add=transfer (used by dashboard/accounts)
  useEffect(() => {
    const add = searchParams.get('add');
    if (add) {
      const type = ['expense', 'income', 'transfer'].includes(add) ? add : 'expense';
      setAddType(type);
      setShowAdd(true);
      // clear the param so refresh doesn't keep reopening
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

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

  const openAdd = (type = 'expense') => { setAddType(type); setShowAdd(true); };
  const handleAddExpense = async (payload) => { await addExpense(payload); setShowAdd(false); };
  const handleAddIncome = async (payload) => { await addIncome(payload); setShowAdd(false); };
  const handleAddTransfer = async (payload) => { await addTransfer(payload); setShowAdd(false); };

  const handleEdit = (record) => { setEditing(record); };
  const handleUpdateExpense = async (payload) => { await updateExpense(editing.id, payload); setEditing(null); };
  const handleUpdateIncome = async (payload) => { await updateIncome(editing.id, payload); setEditing(null); };
  const handleUpdateTransfer = async (payload) => { await updateTransfer(editing.id, payload); setEditing(null); };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">{t('nav.records')}</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">{t('records.title')}</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">{t('records.subtitle')}</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => openAdd('expense')}>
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
            <button className="btn btn-primary btn-sm mt-5" onClick={() => openAdd('expense')}><Plus size={16} /> {t('records.add')}</button>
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
                onEdit={handleEdit}
              />
            ))}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={t('records.add')} wide>
        <RecordForm
          key={addType}
          initialType={addType}
          accounts={accounts}
          investments={investments}
          categories={categories}
          onSubmitExpense={handleAddExpense}
          onSubmitIncome={handleAddIncome}
          onSubmitTransfer={handleAddTransfer}
          onCancel={() => setShowAdd(false)}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit record" wide>
        {editing && (
          <RecordForm
            key={`edit-${editing._type}-${editing.id}`}
            initialType={editing._type}
            lockType
            initialExpense={editing._type === 'expense' ? editing : null}
            initialIncome={editing._type === 'income' ? editing : null}
            initialTransfer={editing._type === 'transfer' ? editing : null}
            accounts={accounts}
            investments={investments}
            categories={categories}
            onSubmitExpense={handleUpdateExpense}
            onSubmitIncome={handleUpdateIncome}
            onSubmitTransfer={handleUpdateTransfer}
            onCancel={() => setEditing(null)}
            submitLabel={t('common.saveChanges')}
          />
        )}
      </Modal>
    </div>
  );
}
