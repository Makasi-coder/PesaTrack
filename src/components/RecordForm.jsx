import { useState } from 'react';
import { ArrowLeftRight, TrendingDown, TrendingUp } from 'lucide-react';
import { todayISO } from '../store/DataContext';
import { formatTZS } from '../utils/format';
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

const emptyTransfer = (accounts, investments) => ({
  fromType: 'account',
  fromId: accounts[0]?.id || '',
  toType: accounts.length > 1 ? 'account' : 'investment',
  toId: accounts.length > 1 ? (accounts[1]?.id || '') : (investments?.[0]?.id || ''),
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

export default function RecordForm({ accounts, investments, categories, onSubmitExpense, onSubmitIncome, onSubmitTransfer, onCancel, initialType = 'expense', initialExpense = null, initialIncome = null, initialTransfer = null, submitLabel = null, lockType = false }) {
  const t = useT();
  const [type, setType] = useState(initialType); // expense | income | transfer
  const [expense, setExpense] = useState(() => initialExpense ? {
    amount: initialExpense.amount ?? '',
    category: initialExpense.category || 'food',
    note: initialExpense.note || '',
    date: initialExpense.date || todayISO(),
    accountId: initialExpense.accountId || '',
  } : emptyExpense(accounts));
  const [income, setIncome] = useState(() => initialIncome ? {
    amount: initialIncome.amount ?? '',
    source: initialIncome.source || '',
    note: initialIncome.note || '',
    date: initialIncome.date || todayISO(),
    accountId: initialIncome.accountId || '',
  } : emptyIncome(accounts));
  const [transfer, setTransfer] = useState(() => initialTransfer ? {
    fromType: initialTransfer.fromType || 'account',
    fromId: initialTransfer.fromId || initialTransfer.fromAccountId || '',
    toType: initialTransfer.toType || 'account',
    toId: initialTransfer.toId || initialTransfer.toAccountId || '',
    amount: initialTransfer.amount ?? '',
    note: initialTransfer.note || '',
    date: initialTransfer.date || todayISO(),
  } : emptyTransfer(accounts, investments));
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
      {!lockType && (
        <div className="flex gap-2 mb-5">
          <TypePill active={type === 'expense'} onClick={() => { setType('expense'); setErr(''); }} icon={TrendingDown} label={t('records.expense')} tone="danger" />
          <TypePill active={type === 'income'} onClick={() => { setType('income'); setErr(''); }} icon={TrendingUp} label={t('records.income')} tone="success" />
          <TypePill active={type === 'transfer'} onClick={() => { setType('transfer'); setErr(''); }} icon={ArrowLeftRight} label={t('records.transfer')} tone="primary" />
        </div>
      )}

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
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : (submitLabel || t('common.save'))}</button>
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
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : (submitLabel || t('common.save'))}</button>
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
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : (submitLabel || t('common.save'))}</button>
          </div>
        </form>
      )}
    </div>
  );
}
