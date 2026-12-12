import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Wallet, Landmark, Home, Car, Package, MoreHorizontal } from 'lucide-react';
import { useData } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatTZSShort } from '../utils/format';
import { sumBy } from '../utils/calc';

const ASSET_TYPES = [
  { id: 'cash', name: 'Cash / Bank', icon: Landmark },
  { id: 'property', name: 'Property', icon: Home },
  { id: 'vehicle', name: 'Vehicle', icon: Car },
  { id: 'equipment', name: 'Equipment', icon: Package },
  { id: 'other', name: 'Other', icon: MoreHorizontal },
];

const typeMap = Object.fromEntries(ASSET_TYPES.map((t) => [t.id, t]));

const emptyForm = () => ({ name: '', type: 'cash', value: '', note: '' });

function AssetForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initial || emptyForm());
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Please enter an asset name.'); return; }
    const value = Number(form.value);
    if (Number.isNaN(value) || value < 0) { setErr('Enter a valid value (0 or more).'); return; }
    setErr('');
    onSubmit({
      name: form.name.trim(),
      type: form.type,
      value: Math.round(value),
      note: (form.note || '').trim(),
    });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div>
        <label className="label" htmlFor="asset-name">Asset name</label>
        <input id="asset-name" className="input" placeholder="e.g. CRDB Savings Account" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="asset-type">Type</label>
          <select id="asset-type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {ASSET_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="asset-value">Current value (TZS)</label>
          <input id="asset-value" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 2500000" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="asset-note">Note <span className="text-ink-faint font-normal">(optional)</span></label>
        <input id="asset-note" className="input" placeholder="Any details..." value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={140} />
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{submitLabel || 'Save asset'}</button>
      </div>
    </form>
  );
}

export default function Assets() {
  const { data, addAsset, updateAsset, removeAsset } = useData();
  const assets = data.assets || [];
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filterType, setFilterType] = useState('all');

  const total = sumBy(assets, (a) => a.value);
  const filtered = filterType === 'all' ? assets : assets.filter((a) => a.type === filterType);

  const byType = useMemo(() => {
    const map = {};
    assets.forEach((a) => { map[a.type] = (map[a.type] || 0) + (Number(a.value) || 0); });
    return ASSET_TYPES.map((t) => ({ ...t, total: map[t.id] || 0 })).filter((t) => t.total > 0).sort((a, b) => b.total - a.total);
  }, [assets]);

  const handleAdd = async (payload) => { await addAsset(payload); setShowAdd(false); };
  const handleEdit = async (payload) => { await updateAsset(editing.id, payload); setEditing(null); };
  const handleDelete = async (id) => { if (confirm('Delete this asset?')) await removeAsset(id); };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">What you own</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">Assets</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">Keep track of your assets and their value in TZS.</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add asset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card p-5 lg:col-span-1 bg-gradient-to-br from-[#0F6E56] to-[#0A5845] text-white border-0">
          <p className="text-[12px] font-medium text-white/75 uppercase tracking-[0.06em]">Total asset value</p>
          <p className="mt-3 text-[32px] font-bold tracking-[-0.02em] tabular-nums">{formatTZS(total)}</p>
          <p className="mt-2 text-[13px] text-white/75">{assets.length} asset{assets.length === 1 ? '' : 's'} tracked</p>
        </div>
        <div className="card p-5 lg:col-span-2">
          <p className="text-[13px] font-semibold text-ink mb-4">Breakdown by type</p>
          {byType.length === 0 ? (
            <p className="text-[14px] text-ink-muted py-4">Add assets to see a breakdown.</p>
          ) : (
            <div className="space-y-3">
              {byType.map((t) => {
                const pct = total > 0 ? (t.total / total) * 100 : 0;
                const Icon = t.icon;
                return (
                  <div key={t.id} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#F4F6F5] text-ink-muted flex items-center justify-center flex-shrink-0">
                      <Icon size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span className="text-[13px] text-ink">{t.name}</span>
                        <span className="text-[13px] font-semibold text-ink tabular-nums">{formatTZS(t.total)}</span>
                      </div>
                      <div className="h-1.5 bg-[#EEF0EE] rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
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

      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => setFilterType('all')} className={`pill border transition-colors ${filterType === 'all' ? 'bg-primary-soft text-primary border-[#CFE5DD]' : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}>All</button>
          {ASSET_TYPES.map((t) => (
            <button key={t.id} onClick={() => setFilterType(t.id)} className={`pill border transition-colors ${filterType === t.id ? 'bg-primary-soft text-primary border-[#CFE5DD]' : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="empty-state py-14">
            <div className="empty-icon"><Wallet size={24} /></div>
            <h3>No assets yet</h3>
            <p>Add your bank accounts, property, or other assets to track your net worth.</p>
            <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}><Plus size={16} /> Add asset</button>
          </div>
        ) : (
          <div className="divide-y divide-line-light">
            {filtered.map((a) => {
              const t = typeMap[a.type] || typeMap.other;
              const Icon = t.icon;
              return (
                <div key={a.id} className="px-5 py-4 flex items-center gap-4 hover:bg-[#FAFBFA] transition-colors group">
                  <div className="w-10 h-10 rounded-[12px] bg-[#F3F6F4] text-primary flex items-center justify-center flex-shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium text-ink truncate">{a.name}</p>
                    <p className="text-[12px] text-ink-muted mt-0.5">{t.name}{a.note ? ` · ${a.note}` : ''}</p>
                  </div>
                  <p className="text-[16px] font-semibold text-ink tabular-nums flex-shrink-0">{formatTZS(a.value)}</p>
                  <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => setEditing(a)} aria-label="Edit asset"><Pencil size={16} /></button>
                    <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => handleDelete(a.id)} aria-label="Delete asset"><Trash2 size={16} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add asset">
        <AssetForm onSubmit={handleAdd} onCancel={() => setShowAdd(false)} submitLabel="Add asset" />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit asset">
        {editing && <AssetForm initial={{ name: editing.name, type: editing.type, value: editing.value, note: editing.note || '' }} onSubmit={handleEdit} onCancel={() => setEditing(null)} submitLabel="Save changes" />}
      </Modal>
    </div>
  );
}
