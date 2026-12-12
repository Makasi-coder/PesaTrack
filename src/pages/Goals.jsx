import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Target, Calendar, TrendingUp, CheckCircle2, Clock } from 'lucide-react';
import { useData, todayISO } from '../store/DataContext';
import Modal from '../components/Modal';
import { formatTZS, formatTZSShort, formatDate } from '../utils/format';
import { goalProgress, daysUntil, sumBy } from '../utils/calc';

const emptyForm = () => ({
  name: '',
  type: 'short',
  targetAmount: '',
  savedAmount: '',
  deadline: '',
  note: '',
});

function GoalForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initial || emptyForm());
  const [err, setErr] = useState('');

  const handle = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setErr('Please enter a goal name.'); return; }
    const target = Number(form.targetAmount);
    const saved = Number(form.savedAmount);
    if (!target || target <= 0) { setErr('Enter a target amount greater than 0.'); return; }
    if (Number.isNaN(saved) || saved < 0) { setErr('Saved amount cannot be negative.'); return; }
    setErr('');
    onSubmit({
      name: form.name.trim(),
      type: form.type,
      targetAmount: Math.round(target),
      savedAmount: Math.round(saved),
      deadline: form.deadline || '',
      note: (form.note || '').trim(),
    });
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div>
        <label className="label" htmlFor="goal-name">Goal name</label>
        <input id="goal-name" className="input" placeholder="e.g. Emergency Fund" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="goal-type">Goal type</label>
          <select id="goal-type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="short">Short-term</option>
            <option value="long">Long-term</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="goal-deadline">Target date <span className="text-ink-faint font-normal">(optional)</span></label>
          <input id="goal-deadline" className="input" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="goal-target">Target amount (TZS)</label>
          <input id="goal-target" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 3000000" value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="goal-saved">Saved so far (TZS)</label>
          <input id="goal-saved" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 500000" value={form.savedAmount} onChange={(e) => setForm({ ...form, savedAmount: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="goal-note">Note <span className="text-ink-faint font-normal">(optional)</span></label>
        <input id="goal-note" className="input" placeholder="Why this goal matters..." value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={140} />
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{submitLabel || 'Save goal'}</button>
      </div>
    </form>
  );
}

function AddSavingsForm({ goal, onSubmit, onCancel }) {
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  const handle = (e) => {
    e.preventDefault();
    const v = Number(amount);
    if (!v || v <= 0) { setErr('Enter an amount greater than 0.'); return; }
    onSubmit(v);
  };
  return (
    <form onSubmit={handle} className="space-y-4">
      {err && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}
      <div className="p-4 rounded-[12px] bg-[#F7F8F7] border border-line-light">
        <p className="text-[13px] text-ink-muted">Current progress</p>
        <p className="text-[18px] font-bold text-ink mt-1 tabular-nums">{formatTZS(goal.savedAmount)} <span className="text-ink-muted font-medium text-[14px]">/ {formatTZS(goal.targetAmount)}</span></p>
      </div>
      <div>
        <label className="label" htmlFor="add-amount">Amount to add (TZS)</label>
        <input id="add-amount" className="input" type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 50000" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">Add to goal</button>
      </div>
    </form>
  );
}

function GoalCard({ goal, onEdit, onDelete, onAddSavings }) {
  const p = goalProgress(goal);
  const remaining = Math.max(0, (Number(goal.targetAmount) || 0) - (Number(goal.savedAmount) || 0));
  const days = daysUntil(goal.deadline);
  const done = p >= 100;

  return (
    <div className="card p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className={`pill ${goal.type === 'long' ? 'bg-[#EEF2FB] text-[#4A6FAE] border border-[#DEE7F6]' : 'bg-gold-soft text-[#A86F10] border border-[#F2E6C8]'}`}>
              {goal.type === 'long' ? 'Long-term' : 'Short-term'}
            </span>
            {done && (
              <span className="pill bg-success-soft text-[#1F8A58] border border-[#D6ECE1]">
                <CheckCircle2 size={12} /> Completed
              </span>
            )}
          </div>
          <h3 className="text-[17px] font-bold text-ink tracking-[-0.01em] truncate">{goal.name}</h3>
          {goal.note && <p className="text-[13px] text-ink-muted mt-1 line-clamp-2">{goal.note}</p>}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button className="p-2 text-ink-muted hover:text-primary hover:bg-primary-soft rounded-lg" onClick={() => onEdit(goal)} aria-label="Edit goal"><Pencil size={16} /></button>
          <button className="p-2 text-ink-muted hover:text-[#D04A4A] hover:bg-danger-soft rounded-lg" onClick={() => onDelete(goal.id)} aria-label="Delete goal"><Trash2 size={16} /></button>
        </div>
      </div>

      <div className="mb-3">
        <div className="flex items-end justify-between gap-3 mb-2">
          <span className="text-[28px] font-bold text-ink tabular-nums tracking-[-0.02em]">{p.toFixed(0)}<span className="text-[16px] text-ink-muted font-semibold">%</span></span>
          <span className="text-[12px] text-ink-muted tabular-nums">{formatTZS(goal.savedAmount)} / {formatTZS(goal.targetAmount)}</span>
        </div>
        <div className="progress-track h-[10px]">
          <div className="progress-fill" style={{ width: `${p}%`, backgroundColor: done ? '#2E9B6A' : '#0F6E56' }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-auto pt-3 border-t border-line-light">
        <div>
          <p className="text-[11px] text-ink-muted uppercase tracking-[0.05em]">Remaining</p>
          <p className="text-[14px] font-semibold text-ink mt-1 tabular-nums">{formatTZS(remaining)}</p>
        </div>
        <div>
          <p className="text-[11px] text-ink-muted uppercase tracking-[0.05em]">Target date</p>
          <p className="text-[14px] font-semibold text-ink mt-1">
            {goal.deadline ? (
              <span className="inline-flex items-center gap-1.5">
                {formatDate(goal.deadline)}
              </span>
            ) : '—'}
          </p>
          {days !== null && (
            <p className={`text-[11px] mt-0.5 ${days < 0 ? 'text-[#D05A5A]' : 'text-ink-muted'}`}>
              {days < 0 ? `${Math.abs(days)} days overdue` : days === 0 ? 'Due today' : `${days} days left`}
            </p>
          )}
        </div>
      </div>

      {!done && (
        <button
          onClick={() => onAddSavings(goal)}
          className="mt-4 w-full btn btn-secondary btn-sm !justify-center"
        >
          <Plus size={15} /> Add savings
        </button>
      )}
    </div>
  );
}

export default function Goals() {
  const { data, addGoal, updateGoal, removeGoal } = useData();
  const goals = data.goals || [];
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [addSavingsGoal, setAddSavingsGoal] = useState(null);
  const [tab, setTab] = useState('all'); // all | short | long

  const filtered = useMemo(() => {
    if (tab === 'all') return goals;
    return goals.filter((g) => g.type === tab);
  }, [goals, tab]);

  const shortGoals = goals.filter((g) => g.type === 'short');
  const longGoals = goals.filter((g) => g.type === 'long');
  const totalTarget = sumBy(goals, (g) => g.targetAmount);
  const totalSaved = sumBy(goals, (g) => g.savedAmount);
  const overallPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

  const handleAdd = async (payload) => { await addGoal(payload); setShowAdd(false); };
  const handleEdit = async (payload) => { await updateGoal(editing.id, payload); setEditing(null); };
  const handleDelete = async (id) => { if (confirm('Delete this goal?')) await removeGoal(id); };
  const handleAddSavings = async (amount) => {
    if (!addSavingsGoal) return;
    await updateGoal(addSavingsGoal.id, { savedAmount: (Number(addSavingsGoal.savedAmount) || 0) + amount });
    setAddSavingsGoal(null);
  };

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[13px] font-medium text-primary mb-1">Plan ahead</p>
          <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">Goals</h2>
          <p className="text-[14px] text-ink-muted mt-1.5">Set short-term and long-term goals and track your progress.</p>
        </div>
        <button className="btn btn-primary self-start sm:self-auto" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> New goal
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Total saved</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{formatTZS(totalSaved)}</p>
          <p className="text-[12px] text-ink-muted mt-1">of {formatTZS(totalTarget)} target</p>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Overall progress</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{overallPct.toFixed(0)}%</p>
          <div className="progress-track mt-3">
            <div className="progress-fill" style={{ width: `${overallPct}%` }} />
          </div>
        </div>
        <div className="card p-5">
          <p className="text-[12px] font-medium text-ink-muted uppercase tracking-[0.05em]">Goals</p>
          <p className="mt-2 text-[24px] font-bold text-ink tabular-nums tracking-[-0.01em]">{goals.length}</p>
          <p className="text-[12px] text-ink-muted mt-1">{shortGoals.length} short-term · {longGoals.length} long-term</p>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-5">
        {[
          { id: 'all', label: 'All goals' },
          { id: 'short', label: 'Short-term' },
          { id: 'long', label: 'Long-term' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-[10px] text-[13px] font-semibold border transition-colors ${tab === t.id ? 'bg-primary text-white border-primary' : 'bg-white text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state py-14">
            <div className="empty-icon"><Target size={24} /></div>
            <h3>No goals yet</h3>
            <p>Create a short-term or long-term goal to start saving with purpose.</p>
            <button className="btn btn-primary btn-sm mt-5" onClick={() => setShowAdd(true)}><Plus size={16} /> Create a goal</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              onEdit={setEditing}
              onDelete={handleDelete}
              onAddSavings={setAddSavingsGoal}
            />
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Create a goal">
        <GoalForm onSubmit={handleAdd} onCancel={() => setShowAdd(false)} submitLabel="Create goal" />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit goal">
        {editing && (
          <GoalForm
            initial={{
              name: editing.name, type: editing.type, targetAmount: editing.targetAmount,
              savedAmount: editing.savedAmount, deadline: editing.deadline || '', note: editing.note || '',
            }}
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        )}
      </Modal>
      <Modal open={!!addSavingsGoal} onClose={() => setAddSavingsGoal(null)} title={`Add savings: ${addSavingsGoal?.name || ''}`}>
        {addSavingsGoal && <AddSavingsForm goal={addSavingsGoal} onSubmit={handleAddSavings} onCancel={() => setAddSavingsGoal(null)} />}
      </Modal>
    </div>
  );
}
