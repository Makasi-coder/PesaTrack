import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, ArrowLeftRight, Landmark, Smartphone, Banknote, Wallet, X } from 'lucide-react';
import { useData, todayISO } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatDate } from '../utils/format';
import { useT } from '../i18n';

const ACCOUNT_TYPES = [
  { id: 'bank', icon: Landmark },
  { id: 'mobile_money', icon: Smartphone },
  { id: 'cash', icon: Banknote },
  { id: 'other', icon: Wallet },
];

const COLORS = [
  '#0F6E56', '#1E7DB6', '#D92D20', '#D89C2A', '#7C5CDB', '#1F9D63',
  '#E06B8D', '#4DB6AC', '#F97316', '#334155', '#0EA5A3', '#A855F7',
];

function typeLabel(t, typeId) {
  const map = {
    bank: t('accounts.bank'),
    mobile_money: t('accounts.mobile'),
    cash: t('accounts.cash'),
    other: t('accounts.other'),
  };
  return map[typeId] || typeId;
}

function AccountIcon({ type, className }) {
  const Icon = ACCOUNT_TYPES.find((x) => x.id === type)?.icon || Wallet;
  return <Icon size={18} className={className} />;
}

function AccountForm({ initial, onSubmit, onCancel, submitLabel }) {
  const t = useT();
  const [form, setForm] = useState(initial || { name: '', type: 'bank', balance: '', color: COLORS[0] });
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Enter an account name.'); return; }
    const balance = Number(form.balance);
    if (Number.isNaN(balance)) { setErr('Enter a valid balance.'); return; }
    setErr('');
    onSubmit({
      name: form.name.trim(),
      type: form.type,
      balance: Math.round(balance),
      color: form.color || COLORS[0],
    });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div>
        <label className="label">{t('accounts.name')}</label>
        <input className="input" placeholder="e.g. CRDB Bank / M-Pesa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">{t('accounts.type')}</label>
          <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {ACCOUNT_TYPES.map((type) => (
              <option key={type.id} value={type.id}>{typeLabel(t, type.id)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t('accounts.balance')}</label>
          <input className="input" type="number" inputMode="numeric" placeholder="e.g. 250000" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label">{t('accounts.color')}</label>
        <div className="flex flex-wrap gap-2 items-center">
          {COLORS.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setForm({ ...form, color: c })}
              className="w-8 h-8 rounded-full border-2 transition-transform hover:scale-105"
              style={{ backgroundColor: c, borderColor: form.color === c ? 'var(--color-ink)' : 'transparent', boxShadow: form.color === c ? `0 0 0 2px var(--color-surface), 0 0 0 4px ${c}` : 'none' }}
              aria-label={`Select color ${c}`}
            />
          ))}
          <label className="ml-1 inline-flex items-center gap-2 text-[12px] text-ink-muted cursor-pointer">
            <span className="px-2 py-1 rounded-md border border-line bg-surface">{t('accounts.pickColor')}</span>
            <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-8 h-8 rounded border-0 p-0 bg-transparent" />
          </label>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
        <button type="submit" className="btn btn-primary">{submitLabel || t('common.save')}</button>
      </div>
    </form>
  );
}

function TransferForm({ accounts, onSubmit, onCancel }) {
  const t = useT();
  const [form, setForm] = useState({
    fromAccountId: accounts[0]?.id || '',
    toAccountId: accounts[1]?.id || accounts[0]?.id || '',
    amount: '',
    note: '',
    date: todayISO(),
  });
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.fromAccountId || !form.toAccountId) { setErr('Select both accounts.'); return; }
    if (form.fromAccountId === form.toAccountId) { setErr('Choose two different accounts.'); return; }
    if (!amount || amount <= 0) { setErr('Enter a valid amount.'); return; }
    setErr('');
    onSubmit({ ...form, amount: Math.round(amount) });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">{t('accounts.transferFrom')}</label>
          <select className="input" value={form.fromAccountId} onChange={(e) => setForm({ ...form, fromAccountId: e.target.value })}>
            <option value="">Select account</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatTZS(a.balance)})</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t('accounts.transferTo')}</label>
          <select className="input" value={form.toAccountId} onChange={(e) => setForm({ ...form, toAccountId: e.target.value })}>
            <option value="">Select account</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">{t('accounts.transferAmount')}</label>
          <input className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 50000" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </div>
        <div>
          <label className="label">{t('common.date')}</label>
          <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label">{t('accounts.transferNote')}</label>
        <input className="input" placeholder="e.g. Top up M-Pesa" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{t('common.cancel')}</button>
        <button type="submit" className="btn btn-primary">{t('accounts.send')}</button>
      </div>
    </form>
  );
}

export default function Accounts() {
  const t = useT();
  const { accounts, transfers, addAccount, updateAccount, removeAccount, addTransfer, removeTransfer } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showTransfer, setShowTransfer] = useState(false);
  const [err, setErr] = useState('');

  const total = useMemo(() => accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [accounts]);
  const sortedTransfers = useMemo(() => [...transfers].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')), [transfers]);
  const accountMap = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a])), [accounts]);

  const handleAdd = async (payload) => { await addAccount(payload); setShowAdd(false); };
  const handleEdit = async (payload) => { await updateAccount(editing.id, payload); setEditing(null); };
  const handleDelete = async (id) => { if (confirm(t('accounts.deleteConfirm'))) await removeAccount(id); };
  const handleTransfer = async (payload) => {
    try {
      setErr('');
      await addTransfer(payload);
      setShowTransfer(false);
    } catch (e) {
      setErr(e.message || 'Transfer failed');
    }
  };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">{t('dash.accounts')}</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">{t('accounts.title')}</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">{t('dash.accountsSub')}</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button className="btn btn-secondary" onClick={() => setShowTransfer(true)} disabled={accounts.length < 2}>
            <ArrowLeftRight size={17} /> {t('dash.transfer')}
          </button>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={18} /> {t('accounts.add')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card p-5 text-white border-0 lg:col-span-1" style={{ background: 'linear-gradient(135deg, #0F6E56 0%, #0A5845 100%)' }}>
          <p className="text-[12px] font-medium text-white/75 uppercase tracking-[0.06em]">{t('dash.totalBalance')}</p>
          <p className="mt-3 text-[32px] font-bold tracking-[-0.02em] tabular-nums">{formatTZS(total)}</p>
          <p className="mt-2 text-[13px] text-white/75">{accounts.length} account{accounts.length === 1 ? '' : 's'}</p>
        </div>
        <div className="card p-5 lg:col-span-2">
          <p className="text-[13px] font-semibold text-ink mb-4">{t('dash.accounts')}</p>
          {accounts.length === 0 ? (
            <p className="text-[14px] text-ink-muted py-4">{t('dash.noAccounts')}</p>
          ) : (
            <div className="space-y-3">
              {accounts.map((a) => {
                const pct = total > 0 ? (Math.max(0, Number(a.balance) || 0) / total) * 100 : 0;
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: (a.color || '#0F6E56') + '1A', color: a.color || '#0F6E56' }}>
                      <AccountIcon type={a.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-[13px] text-ink truncate">{a.name}</span>
                        <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(a.balance)}</span>
                      </div>
                      <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: a.color || '#0F6E56' }} />
                      </div>
                    </div>
                    <span className="text-[11px] text-ink-muted w-10 text-right tabular-nums">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mb-5">
        <h3 className="section-title mb-3">{t('dash.accounts')}</h3>
        {accounts.length === 0 ? (
          <div className="card">
            <div className="empty-state py-14">
              <div className="empty-icon"><Landmark size={24} /></div>
              <h3>{t('accounts.title')}</h3>
              <p>{t('dash.noAccounts')}</p>
              <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}><Plus size={16} /> {t('accounts.add')}</button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {accounts.map((a) => (
              <div key={a.id} className="card p-5 overflow-hidden relative">
                <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: a.color || '#0F6E56' }} />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[12px] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: (a.color || '#0F6E56') + '18', color: a.color || '#0F6E56' }}>
                      <AccountIcon type={a.type} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-ink truncate">{a.name}</p>
                      <p className="text-[12px] text-ink-muted">{typeLabel(t, a.type)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => setEditing(a)} aria-label="Edit"><Pencil size={16} /></button>
                    <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => handleDelete(a.id)} aria-label="Delete"><Trash2 size={16} /></button>
                  </div>
                </div>
                <div className="mt-5">
                  <p className="text-[11px] text-ink-muted uppercase tracking-[0.05em]">{t('common.balance')}</p>
                  <p className="mt-1 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(a.balance)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-line-light flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-bold text-ink">{t('accounts.transfer')}</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">Move money between your accounts.</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowTransfer(true)} disabled={accounts.length < 2}>
            <ArrowLeftRight size={15} /> {t('dash.transfer')}
          </button>
        </div>
        {sortedTransfers.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-ink-muted">No transfers yet.</div>
        ) : (
          <div className="divide-y divide-line-light">
            {sortedTransfers.map((tr) => {
              const from = accountMap[tr.fromAccountId];
              const to = accountMap[tr.toAccountId];
              return (
                <div key={tr.id} className="px-5 py-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-primary-soft text-primary flex items-center justify-center flex-shrink-0">
                    <ArrowLeftRight size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-ink truncate">
                      {(from?.name || 'Account')} <span className="text-ink-muted">→</span> {(to?.name || 'Account')}
                    </p>
                    <p className="text-[12px] text-ink-muted">{tr.note ? `${tr.note} · ` : ''}{formatDate(tr.date)}</p>
                  </div>
                  <p className="text-[14px] font-semibold text-ink tabular-nums">{formatTZS(tr.amount)}</p>
                  <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => { if (confirm('Delete this transfer? This will reverse the balance change.')) removeTransfer(tr.id); }} aria-label="Delete transfer">
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={t('accounts.add')}>
        <AccountForm onSubmit={handleAdd} onCancel={() => setShowAdd(false)} submitLabel={t('accounts.add')} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={t('accounts.edit')}>
        {editing && <AccountForm initial={{ name: editing.name, type: editing.type, balance: editing.balance, color: editing.color || COLORS[0] }} onSubmit={handleEdit} onCancel={() => setEditing(null)} submitLabel={t('common.saveChanges')} />}
      </Modal>
      <Modal open={showTransfer} onClose={() => { setShowTransfer(false); setErr(''); }} title={t('accounts.transfer')}>
        {err && <div className="mb-4 px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
        <TransferForm accounts={accounts} onSubmit={handleTransfer} onCancel={() => { setShowTransfer(false); setErr(''); }} />
      </Modal>
    </div>
  );
}
