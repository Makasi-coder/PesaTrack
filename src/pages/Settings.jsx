import { useState, useRef } from 'react';
import { User, Cloud, CloudOff, LogOut, LogIn, Mail, Lock, UserPlus, Trash2, Shield, Smartphone, Info, ExternalLink, Sun, Moon, Globe, Upload, FileSpreadsheet } from 'lucide-react';
import { useData, todayISO } from '../store/DataContext';
import { useT, categoryLabel } from '../i18n';
import Modal from '../components/Modal';

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function toCSV(rows, columns) {
  const header = columns.map(csvEscape).join(',');
  const body = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','));
  return [header, ...body].join('\n');
}
function parseCSV(text) {
  const rows = [];
  let i = 0, field = '', row = [], inQuotes = false;
  const src = text.replace(/^\uFEFF/, ''); // strip BOM
  // Auto-detect delimiter from the first line
  const firstLine = src.split(/\r?\n/)[0] || '';
  const candidates = [',', ';', '\t'];
  let delim = ',';
  let bestCount = -1;
  for (const c of candidates) {
    // count occurrences outside quotes (simple heuristic)
    let count = 0, inQ = false;
    for (let k = 0; k < firstLine.length; k++) {
      const ch2 = firstLine[k];
      if (ch2 === '"') inQ = !inQ;
      else if (!inQ && ch2 === c) count++;
    }
    if (count > bestCount) { bestCount = count; delim = c; }
  }
  while (i < src.length) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    } else {
      if (ch === '"') { inQuotes = true; i++; continue; }
      if (ch === delim) { row.push(field); field = ''; i++; continue; }
      if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        row = []; i++; continue;
      }
      field += ch; i++; continue;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); if (row.some((c) => c.trim() !== '')) rows.push(row); }
  if (rows.length === 0) return { headers: [], rows: [] };
  const headers = rows[0].map((h) => h.trim());
  const data = rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] !== undefined ? String(r[idx]).trim() : ''; });
    return obj;
  });
  return { headers, rows: data, delimiter: delim };
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function guessMapping(headers) {
  const lower = headers.map((h) => h.toLowerCase().trim());
  const find = (...candidates) => {
    for (const c of candidates) {
      const idx = lower.findIndex((h) => h === c || h.includes(c));
      if (idx >= 0) return headers[idx];
    }
    return '';
  };
  return {
    date: find('date', 'transaction date', 'posted', 'time'),
    amount: find('amount', 'value', 'sum', 'total', 'debit', 'credit'),
    type: find('type', 'record type', 'transaction type', 'kind'),
    category: find('category', 'group', 'expense category'),
    note: find('note', 'description', 'details', 'memo', 'narration', 'name', 'title', 'payee'),
    account: find('account', 'wallet', 'from account', 'source account'),
    source: find('source', 'income source'),
    from: find('from', 'from account', 'sender'),
    to: find('to', 'to account', 'recipient', 'destination'),
  };
}

const DASHBOARD_WIDGETS = [
  { id: 'stats', label: 'Overview cards', description: 'Net worth, spending, investments, goals summary' },
  { id: 'accounts', label: 'Accounts', description: 'Your account balances and total' },
  { id: 'spending', label: 'Spending by category', description: 'Monthly category breakdown chart' },
  { id: 'goals', label: 'Goals snapshot', description: 'Top goals progress' },
  { id: 'recent', label: 'Recent expenses', description: 'Latest transactions' },
  { id: 'investments', label: 'Investments snapshot', description: 'Investment performance and DSE link' },
];
const DEFAULT_WIDGETS = DASHBOARD_WIDGETS.map((w) => w.id);

function Section({ title, description, children }) {
  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-5">
        <h3 className="text-[17px] font-bold text-ink tracking-[-0.01em]">{title}</h3>
        {description && <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function AuthBlock() {
  const { configured, user, loginEmail, registerEmail, loginGoogle, logout } = useData();
  const [mode, setMode] = useState('login'); // login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!configured) {
    return (
      <div className="rounded-[14px] bg-[#F7F8F7] border border-line-light p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-gold-soft text-[#C98A1A] flex items-center justify-center flex-shrink-0">
            <CloudOff size={19} />
          </div>
          <div>
            <p className="text-[15px] font-semibold text-ink">Cloud sync is not configured (demo mode)</p>
            <p className="text-[13px] text-ink-muted mt-1.5 leading-relaxed">
              Your data is currently saved locally in this browser only. To enable accounts and cloud sync across devices, add your Firebase project config in <code className="px-1.5 py-0.5 bg-white border border-line rounded text-[12px]">src/firebase.js</code>.
            </p>
            <div className="mt-4 text-[13px] text-ink-muted space-y-1.5 leading-relaxed">
              <p className="font-semibold text-ink">Setup steps:</p>
              <ol className="list-decimal pl-5 space-y-1">
                <li>Create a Firebase project at <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">console.firebase.google.com</a>.</li>
                <li>Enable <span className="font-medium text-ink">Authentication</span> (Email/Password and Google).</li>
                <li>Create a <span className="font-medium text-ink">Firestore Database</span>.</li>
                <li>Copy your web app config into <code className="px-1.5 py-0.5 bg-white border border-line rounded text-[12px]">src/firebase.js</code>.</li>
                <li>Rebuild/restart the app — sign-in and sync will activate automatically.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-[14px] bg-primary-soft border border-[#D3E8E1]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center text-[15px] font-bold">
            {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-ink truncate">{user.displayName || 'PesaTrack user'}</p>
            <p className="text-[13px] text-ink-muted truncate">{user.email}</p>
          </div>
        </div>
        <button
          className="btn btn-secondary btn-sm self-start sm:self-auto"
          onClick={async () => { setBusy(true); try { await logout(); } finally { setBusy(false); } }}
          disabled={busy}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await registerEmail(name, email, password);
      } else {
        await loginEmail(email, password);
      }
      setName(''); setEmail(''); setPassword('');
    } catch (e) {
      setErr(e.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErr('');
    setBusy(true);
    try {
      await loginGoogle();
    } catch (e) {
      setErr(e.message || 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex gap-2 mb-5">
        <button onClick={() => setMode('login')} className={`px-4 py-2 rounded-[10px] text-[13px] font-semibold border transition-colors ${mode === 'login' ? 'bg-primary text-white border-primary' : 'bg-white text-ink-muted border-line'}`}>Sign in</button>
        <button onClick={() => setMode('register')} className={`px-4 py-2 rounded-[10px] text-[13px] font-semibold border transition-colors ${mode === 'register' ? 'bg-primary text-white border-primary' : 'bg-white text-ink-muted border-line'}`}>Create account</button>
      </div>

      {err && <div className="mb-4 px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{err}</div>}

      <form onSubmit={handleSubmit} className="space-y-4 max-w-[460px]">
        {mode === 'register' && (
          <div>
            <label className="label" htmlFor="auth-name">Full name</label>
            <div className="relative">
              <User size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input id="auth-name" className="input !pl-9" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="auth-email">Email</label>
          <div className="relative">
            <Mail size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input id="auth-email" className="input !pl-9" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="auth-pass">Password</label>
          <div className="relative">
            <Lock size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input id="auth-pass" className="input !pl-9" type="password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          </div>
        </div>
        <div className="flex items-center gap-3 pt-1 flex-wrap">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {mode === 'register' ? <><UserPlus size={17} /> Create account</> : <><LogIn size={17} /> Sign in</>}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleGoogle} disabled={busy}>
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Continue with Google
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Settings() {
  const t = useT();
  const { settings, updateSettings, data, clearAllData, configured, user, syncStatus, addExpense, addIncome, addTransfer, accounts = [], categories = [], investments = [] } = useData();
  const [name, setName] = useState(settings.displayName || '');
  const [savedMsg, setSavedMsg] = useState('');
  const theme = settings?.theme === 'dark' ? 'dark' : 'light';
  const language = settings?.language === 'sw' ? 'sw' : 'en';

  // CSV import state
  const fileRef = useRef(null);
  const [csvImport, setCsvImport] = useState(null); // { headers, rows, fileName, mapping, defaultType }
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [importErr, setImportErr] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await updateSettings({ displayName: name.trim() });
    setSavedMsg('Saved.');
    setTimeout(() => setSavedMsg(''), 2000);
  };


  const handleExportCSV = () => {
    const accountMap = Object.fromEntries((data.accounts || []).map((a) => [a.id, a.name]));
    const investmentMap = Object.fromEntries((data.investments || []).map((a) => [a.id, a.name]));
    const rows = [];

    for (const e of (data.expenses || [])) {
      rows.push({
        record_type: 'expense',
        date: e.date || '',
        amount: e.amount ?? '',
        category: e.category || '',
        source: '',
        note: e.note || '',
        account: accountMap[e.accountId] || '',
        from: '',
        to: '',
      });
    }
    for (const inc of (data.incomes || [])) {
      rows.push({
        record_type: 'income',
        date: inc.date || '',
        amount: inc.amount ?? '',
        category: '',
        source: inc.source || '',
        note: inc.note || '',
        account: accountMap[inc.accountId] || '',
        from: '',
        to: '',
      });
    }
    for (const tr of (data.transfers || [])) {
      const fromType = tr.fromType || 'account';
      const toType = tr.toType || 'account';
      const fromId = tr.fromId || tr.fromAccountId;
      const toId = tr.toId || tr.toAccountId;
      const fromName = fromType === 'investment' ? (investmentMap[fromId] || '') : (accountMap[fromId] || '');
      const toName = toType === 'investment' ? (investmentMap[toId] || '') : (accountMap[toId] || '');
      rows.push({
        record_type: 'transfer',
        date: tr.date || '',
        amount: tr.amount ?? '',
        category: '',
        source: '',
        note: tr.note || '',
        account: '',
        from: fromName,
        to: toName,
      });
    }

    rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const csv = toCSV(rows, ['record_type', 'date', 'amount', 'category', 'source', 'note', 'account', 'from', 'to']);
    downloadBlob(csv, `pesatrack-records-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
  };

  const handlePickCSV = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportErr('');
    setImportMsg('');
    try {
      const text = await file.text();
      const parsed = parseCSV(text);
      if (!parsed.headers.length) throw new Error('No columns found in the CSV file.');
      if (!parsed.rows.length) throw new Error('The CSV file has no data rows.');
      setCsvImport({
        fileName: file.name,
        headers: parsed.headers,
        rows: parsed.rows,
        mapping: guessMapping(parsed.headers),
        defaultType: 'expense',
      });
    } catch (err) {
      setImportErr(err?.message || 'Could not read the CSV file.');
    }
  };

  const setMap = (key, value) => {
    setCsvImport((prev) => prev ? ({ ...prev, mapping: { ...prev.mapping, [key]: value } }) : prev);
  };

  const runImport = async () => {
    if (!csvImport) return;
    setImportBusy(true);
    setImportErr('');
    setImportMsg('');
    const { rows, mapping, defaultType } = csvImport;
    const accountNameToId = Object.fromEntries((data.accounts || []).map((a) => [String(a.name).toLowerCase().trim(), a.id]));
    const investmentNameToId = Object.fromEntries((data.investments || []).map((a) => [String(a.name).toLowerCase().trim(), a.id]));
    const categoryIds = new Set((categories || []).map((c) => c.id));
    const categoryNameToId = {};
    for (const c of (categories || [])) {
      categoryNameToId[String(c.name).toLowerCase().trim()] = c.id;
      categoryNameToId[String(c.id).toLowerCase().trim()] = c.id;
    }
    // Built-in aliases for common CSV exports (including Wallet/PesaTrack-style exports)
    const CATEGORY_ALIASES = {
      'food & drinks': 'food',
      'groceries': 'food',
      'restaurant, fast-food': 'food',
      'bar, cafe': 'food',
      'food': 'food',
      'fuel': 'transport',
      'public transport': 'transport',
      'transportation': 'transport',
      'taxi': 'transport',
      'parking': 'transport',
      'vehicle maintenance': 'transport',
      'spare parts': 'transport',
      'car wash': 'transport',
      'vehicle insurance': 'transport',
      'vehicle': 'transport',
      'rent': 'rent',
      'housing': 'rent',
      'electricity bill': 'utilities',
      'water bill': 'utilities',
      'internet': 'utilities',
      'energy, utilities': 'utilities',
      'cooking gas': 'utilities',
      'tv, streaming': 'utilities',
      'phone, cell phone': 'utilities',
      'software, apps, games': 'software_subscriptions',
      'software subscription': 'software_subscriptions',
      'app subscription': 'software_subscriptions',
      'subscriptions': 'software_subscriptions',
      'health care, doctor': 'health',
      'drug-store, chemist': 'health',
      'health and beauty': 'health',
      'education': 'education',
      'entertainment': 'entertainment',
      'culture, sport events': 'entertainment',
      'active sport, fitness': 'entertainment',
      'hobbies': 'entertainment',
      'holiday, trips, hotels': 'entertainment',
      'shopping': 'shopping',
      'clothes & shoes': 'shopping',
      'electronics, accessories': 'shopping',
      'home, garden': 'shopping',
      'houseware/ utensils': 'shopping',
      'jewels, accessories': 'shopping',
      'services': 'shopping',
      'maintenance, repairs': 'shopping',
      'haircut and scrub': 'beauty',
      'wellness, beauty': 'beauty',
      'supporting parents': 'social_contributions',
      'helping relatives': 'social_contributions',
      'social contributions': 'social_contributions',
      'charity, gifts': 'social_contributions',
      'church offerings': 'social_contributions',
      'burial & condolences': 'social_contributions',
      'gifts, joy': 'social_contributions',
      'gifts': 'social_contributions',
      'wedding contributions': 'social_contributions',
      'lending, renting': 'social_contributions',
      'charges, fees': 'transaction_fees',
      'financial expenses': 'transaction_fees',
      'fines': 'transaction_fees',
      'loan, interests': 'transaction_fees',
      'dues & grants': 'transaction_fees',
      'savings': 'savings',
      'financial investments': 'savings',
      'interests, dividends': 'savings',
      'income': 'other',
      'wage, invoices': 'other',
      'checks, coupons': 'other',
      'refunds (tax, purchase)': 'other',
      'lottery, gambling': 'betting',
      'betting': 'betting',
      'sports betting': 'betting',
      'miscellaneous': 'other',
      'other expenses': 'other',
      'communication, pc': 'utilities',
    };

    let imported = 0;
    let skipped = 0;
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        const rawDate = mapping.date ? r[mapping.date] : '';
        let date = (rawDate || '').slice(0, 10);
        // handle DD/MM/YYYY or MM/DD/YYYY loosely
        if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(rawDate)) {
          const parts = rawDate.split(/[\/\-]/);
          if (parts.length === 3) {
            let [a, b, c] = parts;
            if (c.length === 2) c = '20' + c;
            // prefer DD/MM/YYYY if a > 12, else keep as DD/MM/YYYY for TZ users
            const dd = a.padStart(2, '0');
            const mm = b.padStart(2, '0');
            if (Number(a) > 12) {
              date = `${c}-${mm}-${dd}`;
            } else {
              // ambiguous; assume DD/MM/YYYY
              date = `${c}-${mm}-${dd}`;
            }
          }
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = todayISO();

        const rawAmount = mapping.amount ? r[mapping.amount] : '';
        const amount = Math.round(Number(String(rawAmount).replace(/[^0-9.\-]/g, '')));
        if (!amount || Math.abs(amount) <= 0) { skipped++; continue; }

        const rawType = (mapping.type ? r[mapping.type] : defaultType || '').toLowerCase().trim();
        let type = defaultType || 'expense';
        if (rawType.includes('income') || rawType.includes('mapato') || rawType.includes('credit') || rawType === 'in') type = 'income';
        else if (rawType.includes('transfer') || rawType.includes('uhamisho')) type = 'transfer';
        else if (rawType.includes('expense') || rawType.includes('matumizi') || rawType.includes('debit') || rawType === 'out') type = 'expense';
        else if (mapping.type && rawType) type = defaultType || 'expense';

        const note = mapping.note ? (r[mapping.note] || '') : '';
        const accountName = mapping.account ? String(r[mapping.account] || '').toLowerCase().trim() : '';
        const accountId = accountNameToId[accountName] || '';

        if (type === 'income') {
          const source = mapping.source ? (r[mapping.source] || '') : (mapping.category ? (r[mapping.category] || '') : '');
          await addIncome({ amount: Math.abs(amount), source, note, date, accountId });
          imported++;
        } else if (type === 'transfer') {
          const fromName = mapping.from ? String(r[mapping.from] || '').toLowerCase().trim() : accountName;
          const toName = mapping.to ? String(r[mapping.to] || '').toLowerCase().trim() : '';
          const fromAcc = accountNameToId[fromName];
          const fromInv = investmentNameToId[fromName];
          const toAcc = accountNameToId[toName];
          const toInv = investmentNameToId[toName];
          const fromType = fromAcc ? 'account' : (fromInv ? 'investment' : 'account');
          const toType = toAcc ? 'account' : (toInv ? 'investment' : 'account');
          const fromId = fromAcc || fromInv || '';
          const toId = toAcc || toInv || '';
          if (!fromId || !toId) { skipped++; continue; }
          await addTransfer({ fromType, fromId, toType, toId, amount: Math.abs(amount), note, date });
          imported++;
        } else {
          // expense
          const rawCat = mapping.category ? String(r[mapping.category] || '').toLowerCase().trim() : '';
          let category = 'other';
          if (rawCat) {
            if (categoryNameToId[rawCat]) category = categoryNameToId[rawCat];
            else if (categoryIds.has(rawCat)) category = rawCat;
            else if (CATEGORY_ALIASES[rawCat]) category = CATEGORY_ALIASES[rawCat];
            else {
              // fuzzy contains match
              const found = (categories || []).find((c) => rawCat.includes(c.id) || rawCat.includes(String(c.name).toLowerCase()) || String(c.name).toLowerCase().includes(rawCat));
              if (found) category = found.id;
              else {
                // try alias contains match
                const aliasKey = Object.keys(CATEGORY_ALIASES).find((k) => rawCat.includes(k) || k.includes(rawCat));
                if (aliasKey) category = CATEGORY_ALIASES[aliasKey];
              }
            }
          }
          await addExpense({ amount: Math.abs(amount), category, note, date, accountId });
          imported++;
        }
      } catch (err) {
        skipped++;
        if (errors.length < 5) errors.push(`Row ${i + 2}: ${err?.message || 'failed'}`);
      }
    }

    setImportBusy(false);
    setImportMsg(`Imported ${imported} record${imported === 1 ? '' : 's'}${skipped ? `, skipped ${skipped}` : ''}.${errors.length ? ' Issues: ' + errors.join(' | ') : ''}`);
    if (imported > 0) {
      // keep modal open to show result, but user can close
    }
  };

  const handleClear = async () => {
    if (!confirm('This will delete all your expenses, assets, goals and investments from this device. Continue?')) return;
    clearAllData();
  };


  return (
    <div className="page-wrap">
      <div className="mb-6">
        <p className="text-[13px] font-medium text-primary mb-1">{t('settings.title')}</p>
        <h2 className="text-[26px] sm:text-[30px] font-bold text-ink tracking-[-0.02em]">{t('settings.title')}</h2>
        <p className="text-[14px] text-ink-muted mt-1.5">{t('settings.subtitle')}</p>
      </div>

      <div className="space-y-5 max-w-[900px]">
        <Section title="Account & cloud sync" description="Sign in to sync your data across devices. When Firebase is not configured, PesaTrack runs in local demo mode.">
          <AuthBlock />
        </Section>

        <Section title="Profile" description="Personalise how PesaTrack addresses you.">
          <form onSubmit={handleSaveProfile} className="flex flex-col sm:flex-row gap-3 max-w-[520px]">
            <div className="flex-1">
              <label className="label" htmlFor="display-name">Display name</label>
              <input id="display-name" className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="sm:self-end">
              <button type="submit" className="btn btn-primary w-full sm:w-auto">Save</button>
            </div>
          </form>
          {savedMsg && <p className="text-[13px] text-[#1F8A58] mt-2">{savedMsg}</p>}
          <div className="mt-5 pt-5 border-t border-line-light">
            <label className="label">Currency</label>
            <div className="inline-flex items-center gap-2 px-3 py-2.5 rounded-[10px] bg-[#F7F8F7] border border-line-light text-[14px] text-ink">
              <span className="font-semibold">TZS</span>
              <span className="text-ink-muted">— Tanzanian Shilling</span>
            </div>
            <p className="text-[12px] text-ink-muted mt-2">PesaTrack is configured for Tanzania (TZS) by default.</p>
          </div>
        </Section>

        <Section title={t('settings.appearance') + ' & ' + t('settings.language')} description={t('settings.themeHint') + ' ' + t('settings.languageHint')}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="label mb-3">{t('settings.appearance')}</p>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border text-[14px] font-medium transition-colors ${theme === 'light' ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
                >
                  <Sun size={16} /> {t('settings.lightMode')}
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border text-[14px] font-medium transition-colors ${theme === 'dark' ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
                >
                  <Moon size={16} /> {t('settings.darkMode')}
                </button>
              </div>
            </div>
            <div>
              <p className="label mb-3">{t('settings.language')}</p>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => updateSettings({ language: 'en' })}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border text-[14px] font-medium transition-colors ${language === 'en' ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
                >
                  <Globe size={16} /> English
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ language: 'sw' })}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border text-[14px] font-medium transition-colors ${language === 'sw' ? 'bg-primary text-white border-primary' : 'bg-surface text-ink-muted border-line hover:bg-[#F7F8F7]'}`}
                >
                  <Globe size={16} /> Kiswahili
                </button>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Homepage widgets" description="Choose which widgets appear on your homepage. You can also remove a widget directly from the homepage.">
          <div className="space-y-2">
            {DASHBOARD_WIDGETS.map((w) => {
              const selected = Array.isArray(settings?.dashboardWidgets) && settings.dashboardWidgets.length ? settings.dashboardWidgets : DEFAULT_WIDGETS;
              const enabled = selected.includes(w.id);
              return (
                <label key={w.id} className={`flex items-start gap-3 p-3 rounded-[12px] border cursor-pointer transition-colors ${enabled ? 'bg-primary-soft/40 border-[#CFE5DD]' : 'bg-surface border-line-light hover:bg-[#FAFAF8]'}`}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={async () => {
                      const current = Array.isArray(settings?.dashboardWidgets) && settings.dashboardWidgets.length ? settings.dashboardWidgets : DEFAULT_WIDGETS;
                      let next;
                      if (current.includes(w.id)) {
                        next = current.filter((x) => x !== w.id);
                        if (next.length === 0) next = [w.id];
                      } else {
                        next = DEFAULT_WIDGETS.filter((x) => current.includes(x) || x === w.id);
                      }
                      await updateSettings({ dashboardWidgets: next });
                    }}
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
          <div className="mt-4">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateSettings({ dashboardWidgets: DEFAULT_WIDGETS })}>Reset to default</button>
          </div>
        </Section>

        <Section title="Your data" description="Export or import your records, or manage local data on this device.">
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-secondary" onClick={handleExportCSV}>
              <FileSpreadsheet size={17} /> Export records CSV
            </button>
            <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={17} /> Import CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handlePickCSV} />
            <button className="btn btn-danger" onClick={handleClear}>
              <Trash2 size={17} /> Clear all data
            </button>
          </div>
          {importErr && <p className="text-[13px] text-[#C04343] mt-3">{importErr}</p>}
          {importMsg && <p className="text-[13px] text-[#1F8A58] mt-3">{importMsg}</p>}
          <p className="text-[12px] text-ink-muted mt-4 leading-relaxed">
            Export CSV includes records (expenses, income, transfers). CSV import lets you map columns from your previous app.
          </p>
        </Section>

        <Section title="About PesaTrack" description="What this app does.">
          <div className="grid grid-cols-1 gap-4">
            <div className="p-4 rounded-[12px] bg-[#F7F8F7] border border-line-light">
              <div className="flex items-center gap-2 mb-2 text-ink">
                <WalletIcon />
                <p className="text-[14px] font-semibold">What you can track</p>
              </div>
              <ul className="text-[13px] text-ink-muted space-y-1.5 leading-relaxed">
                <li>• Daily expenses in TZS (categorized)</li>
                <li>• Assets and net worth</li>
                <li>• Short-term and long-term goals</li>
                <li>• Investments and monthly growth rate</li>
                <li>• DSE share prices (refreshable)</li>
              </ul>
            </div>
          </div>
          <div className="mt-4 p-4 rounded-[12px] bg-primary-soft border border-[#D3E8E1] flex items-start gap-3">
            <Smartphone size={18} className="text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[14px] font-semibold text-ink">Install on your phone</p>
              <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
                This web app is PWA-ready. You can install it like an app from your browser.
              </p>
              <div className="mt-3 space-y-2 text-[13px] text-ink-muted leading-relaxed">
                <p><span className="font-medium text-ink">Android (Chrome):</span> Open the browser menu (⋮) and tap <span className="font-medium text-ink">"Add to Home screen"</span> or <span className="font-medium text-ink">"Install app"</span>.</p>
                <p><span className="font-medium text-ink">iPhone (Safari):</span> Tap the <span className="font-medium text-ink">Share</span> button, scroll down, then tap <span className="font-medium text-ink">"Add to Home Screen"</span> and confirm <span className="font-medium text-ink">Add</span>.</p>
              </div>
            </div>
          </div>
        </Section>
      </div>

      <Modal open={!!csvImport} onClose={() => { if (!importBusy) setCsvImport(null); }} title="Import CSV" wide>
        {csvImport && (
          <div className="space-y-4">
            <div className="p-3 rounded-[10px] bg-[#F7F8F7] border border-line-light text-[13px] text-ink-muted">
              <span className="font-medium text-ink">{csvImport.fileName}</span> — {csvImport.rows.length} row{csvImport.rows.length === 1 ? '' : 's'} found.
            </div>

            <div>
              <p className="text-[14px] font-semibold text-ink mb-1">Map columns</p>
              <p className="text-[12px] text-ink-muted mb-3">Match your CSV columns to PesaTrack fields. Leave a field unmapped if it doesn't exist.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: 'date', label: 'Date' },
                  { key: 'amount', label: 'Amount *' },
                  { key: 'type', label: 'Type (expense/income/transfer)' },
                  { key: 'category', label: 'Category (for expenses)' },
                  { key: 'note', label: 'Note / description' },
                  { key: 'account', label: 'Account name' },
                  { key: 'source', label: 'Income source' },
                  { key: 'from', label: 'Transfer from' },
                  { key: 'to', label: 'Transfer to' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="label">{f.label}</label>
                    <select className="input" value={csvImport.mapping[f.key] || ''} onChange={(e) => setMap(f.key, e.target.value)}>
                      <option value="">— Not mapped —</option>
                      {csvImport.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Default record type (when Type is not mapped)</label>
                <select className="input" value={csvImport.defaultType} onChange={(e) => setCsvImport((p) => ({ ...p, defaultType: e.target.value }))}>
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <p className="text-[13px] font-semibold text-ink mb-2">Preview (first 5 rows)</p>
              <div className="overflow-x-auto border border-line-light rounded-[10px]">
                <table className="w-full min-w-[520px] text-[12px]">
                  <thead>
                    <tr className="bg-[#FAFAF8] border-b border-line-light">
                      {csvImport.headers.slice(0, 6).map((h) => <th key={h} className="text-left px-3 py-2 font-semibold text-ink-muted">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-light">
                    {csvImport.rows.slice(0, 5).map((r, idx) => (
                      <tr key={idx}>
                        {csvImport.headers.slice(0, 6).map((h) => <td key={h} className="px-3 py-2 text-ink-muted truncate max-w-[180px]">{r[h]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {importErr && <div className="px-3 py-2.5 rounded-[10px] bg-danger-soft text-[#C04343] text-[13px]">{importErr}</div>}
            {importMsg && <div className="px-3 py-2.5 rounded-[10px] bg-success-soft text-[#1F8A58] text-[13px]">{importMsg}</div>}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" className="btn btn-secondary" onClick={() => setCsvImport(null)} disabled={importBusy}>Close</button>
              <button type="button" className="btn btn-primary" onClick={runImport} disabled={importBusy}>
                {importBusy ? 'Importing...' : `Import ${csvImport.rows.length} rows`}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function WalletIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-primary">
      <path d="M21 12V7.5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V15" />
      <path d="M16 12h6v3h-6a1.5 1.5 0 0 1 0-3Z" />
    </svg>
  );
}
