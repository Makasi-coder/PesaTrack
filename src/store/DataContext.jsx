import { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  getDocs,
} from 'firebase/firestore';
import { getFirebase, isFirebaseConfigured } from '../firebase';

const DataContext = createContext(null);

const STORAGE_KEY = 'pesatrack_v1';

const DEFAULT_CATEGORIES = [
  { id: 'food', name: 'Food & Groceries', color: '#E67E5A', icon: 'utensils' },
  { id: 'transport', name: 'Transport', color: '#4A90D9', icon: 'car' },
  { id: 'rent', name: 'Rent & Housing', color: '#8B6FD6', icon: 'home' },
  { id: 'utilities', name: 'Utilities', color: '#4DB6AC', icon: 'zap' },
  { id: 'health', name: 'Health', color: '#E06B8D', icon: 'heart' },
  { id: 'education', name: 'Education', color: '#5C8BD6', icon: 'book' },
  { id: 'entertainment', name: 'Entertainment', color: '#F0A24A', icon: 'film' },
  { id: 'shopping', name: 'Shopping', color: '#9B7ED9', icon: 'shopping-bag' },
  { id: 'beauty', name: 'Beauty & Personal Care', color: '#EC4899', icon: 'sparkles' },
  { id: 'betting', name: 'Betting', color: '#F59E0B', icon: 'ticket' },
  { id: 'software_subscriptions', name: 'Software & App Subscriptions', color: '#6366F1', icon: 'monitor' },
  { id: 'social_contributions', name: 'Social Contributions', color: '#14B8A6', icon: 'users' },
  { id: 'transaction_fees', name: 'Transaction Fees', color: '#64748B', icon: 'receipt' },
  { id: 'savings', name: 'Savings', color: '#3DAF7A', icon: 'piggy-bank' },
  { id: 'other', name: 'Other', color: '#8A9A93', icon: 'more-horizontal' },
];

function uid() {
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthISO(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function seedData() {
  const now = new Date();
  const ym = monthISO(now);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const prev2 = new Date(now.getFullYear(), now.getMonth() - 2, 10);
  const ymPrev = monthISO(prev);
  const ymPrev2 = monthISO(prev2);
  const d = (offset) => {
    const x = new Date(now);
    x.setDate(now.getDate() - offset);
    return x.toISOString().slice(0, 10);
  };

  const acc1 = uid();
  const acc2 = uid();
  const acc3 = uid();

  return {
    accounts: [
      { id: acc1, name: 'CRDB Bank', type: 'bank', balance: 2450000, color: '#0F6E56', createdAt: new Date().toISOString() },
      { id: acc2, name: 'M-Pesa', type: 'mobile_money', balance: 185000, color: '#D92D20', createdAt: new Date().toISOString() },
      { id: acc3, name: 'Cash Wallet', type: 'cash', balance: 75000, color: '#D89C2A', createdAt: new Date().toISOString() },
    ],
    transfers: [
      { id: uid(), fromAccountId: acc1, toAccountId: acc2, amount: 100000, note: 'Mobile money top up', date: d(3), createdAt: new Date().toISOString() },
    ],
    incomes: [],
    expenses: [
      { id: uid(), amount: 45000, category: 'food', note: 'Supermarket groceries', date: d(1), createdAt: new Date().toISOString(), accountId: acc1 },
      { id: uid(), amount: 15000, category: 'transport', note: 'Bolt rides', date: d(1), createdAt: new Date().toISOString(), accountId: acc2 },
      { id: uid(), amount: 350000, category: 'rent', note: 'Monthly rent', date: d(5), createdAt: new Date().toISOString(), accountId: acc1 },
      { id: uid(), amount: 25000, category: 'utilities', note: 'LUKU electricity', date: d(3), createdAt: new Date().toISOString(), accountId: acc2 },
      { id: uid(), amount: 12000, category: 'utilities', note: 'Mobile data bundle', date: d(2), createdAt: new Date().toISOString(), accountId: acc2 },
      { id: uid(), amount: 8500, category: 'food', note: 'Lunch', date: d(0), createdAt: new Date().toISOString(), accountId: acc3 },
      { id: uid(), amount: 60000, category: 'health', note: 'Pharmacy', date: d(7), createdAt: new Date().toISOString(), accountId: acc1 },
      { id: uid(), amount: 30000, category: 'entertainment', note: 'Weekend outing', date: d(6), createdAt: new Date().toISOString(), accountId: acc2 },
      { id: uid(), amount: 55000, category: 'food', note: 'Market shopping', date: d(10), createdAt: new Date().toISOString(), accountId: acc3 },
      { id: uid(), amount: 20000, category: 'transport', note: 'Fuel', date: d(4), createdAt: new Date().toISOString(), accountId: acc1 },
      { id: uid(), amount: 80000, category: 'education', note: 'Books & course', date: d(12), createdAt: new Date().toISOString(), accountId: acc1 },
      { id: uid(), amount: 18000, category: 'shopping', note: 'Household items', date: d(8), createdAt: new Date().toISOString(), accountId: acc2 },
    ],
    assets: [
      { id: uid(), name: 'CRDB Savings Account', type: 'cash', value: 2500000, note: 'Emergency + savings', updatedAt: new Date().toISOString() },
      { id: uid(), name: 'M-Pesa Wallet', type: 'cash', value: 185000, note: 'Daily spending', updatedAt: new Date().toISOString() },
      { id: uid(), name: 'Laptop', type: 'equipment', value: 1200000, note: 'MacBook Air', updatedAt: new Date().toISOString() },
      { id: uid(), name: 'Land (Kigamboni plot)', type: 'property', value: 15000000, note: 'Long-term holding', updatedAt: new Date().toISOString() },
    ],
    goals: [
      { id: uid(), name: 'Emergency Fund', type: 'short', targetAmount: 3000000, savedAmount: 1850000, deadline: `${now.getFullYear()}-12-31`, note: '3 months of expenses', createdAt: new Date().toISOString() },
      { id: uid(), name: 'New Phone', type: 'short', targetAmount: 900000, savedAmount: 450000, deadline: `${now.getFullYear()}-09-30`, note: 'Upgrade', createdAt: new Date().toISOString() },
      { id: uid(), name: 'House Down Payment', type: 'long', targetAmount: 30000000, savedAmount: 6500000, deadline: `${now.getFullYear() + 3}-06-30`, note: 'For mortgage down payment', createdAt: new Date().toISOString() },
      { id: uid(), name: 'Retirement Fund', type: 'long', targetAmount: 100000000, savedAmount: 12000000, deadline: `${now.getFullYear() + 15}-01-01`, note: 'Long-term retirement savings', createdAt: new Date().toISOString() },
    ],
    investments: [
      {
        id: uid(),
        name: 'CRDB Bank Shares',
        type: 'dse_stock',
        symbol: 'CRDB',
        amountInvested: 1500000,
        currentValue: 1750000,
        units: 2800,
        buyDate: `${now.getFullYear() - 1}-06-15`,
        notes: 'Long term hold',
        createdAt: new Date().toISOString(),
        snapshots: [
          { month: ymPrev2, value: 1500000 },
          { month: ymPrev, value: 1620000 },
          { month: ym, value: 1750000 },
        ],
      },
      {
        id: uid(),
        name: 'NMB Bank Shares',
        type: 'dse_stock',
        symbol: 'NMB',
        amountInvested: 1000000,
        currentValue: 1180000,
        units: 400,
        buyDate: `${now.getFullYear() - 1}-09-01`,
        notes: 'Dividend play',
        createdAt: new Date().toISOString(),
        snapshots: [
          { month: ymPrev2, value: 1000000 },
          { month: ymPrev, value: 1090000 },
          { month: ym, value: 1180000 },
        ],
      },
      {
        id: uid(),
        name: 'Umoja Fund (UTT)',
        type: 'unit_trust',
        symbol: '',
        amountInvested: 2000000,
        currentValue: 2260000,
        units: 0,
        buyDate: `${now.getFullYear() - 2}-01-10`,
        notes: 'Monthly contribution',
        createdAt: new Date().toISOString(),
        snapshots: [
          { month: ymPrev2, value: 2100000 },
          { month: ymPrev, value: 2180000 },
          { month: ym, value: 2260000 },
        ],
      },
    ],
    settings: {
      displayName: '',
      currency: 'TZS',
      seeded: true,
      theme: 'light',
      language: 'en',
      dashboardWidgets: ['stats','accounts','spending','recent','goals','investments'],
    },
    categories: DEFAULT_CATEGORIES,
  };
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveLocal(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function normalizeData(d) {
  const base = {
    accounts: [],
    transfers: [],
    expenses: [],
    incomes: [],
    assets: [],
    goals: [],
    investments: [],
    settings: { displayName: '', currency: 'TZS', seeded: false, theme: 'light', language: 'en', dashboardWidgets: ['stats','accounts','spending','recent','goals','investments'] },
    categories: DEFAULT_CATEGORIES,
  };
  if (!d || typeof d !== 'object') return base;
  const incomingCategories = Array.isArray(d.categories) && d.categories.length ? d.categories : DEFAULT_CATEGORIES;
  const existingIds = new Set(incomingCategories.map((c) => c.id));
  const mergedCategories = [
    ...incomingCategories,
    ...DEFAULT_CATEGORIES.filter((c) => !existingIds.has(c.id)),
  ];

  return {
    ...base,
    ...d,
    accounts: Array.isArray(d.accounts) ? d.accounts : [],
    transfers: Array.isArray(d.transfers) ? d.transfers : [],
    expenses: Array.isArray(d.expenses) ? d.expenses : [],
    incomes: Array.isArray(d.incomes) ? d.incomes : [],
    assets: Array.isArray(d.assets) ? d.assets : [],
    goals: Array.isArray(d.goals) ? d.goals : [],
    investments: Array.isArray(d.investments) ? d.investments : [],
    categories: mergedCategories,
    settings: { ...base.settings, ...(d.settings || {}) },
  };
}

export function DataProvider({ children }) {
  const configured = isFirebaseConfigured();
  const fb = useMemo(() => (configured ? getFirebase() : { auth: null, db: null, googleProvider: null, configured: false }), [configured]);

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!configured);
  const [data, setData] = useState(() => {
    const local = loadLocal();
    if (local) return normalizeData(local);
    const empty = normalizeData({
      accounts: [],
      transfers: [],
      expenses: [],
      incomes: [],
      assets: [],
      goals: [],
      investments: [],
      categories: DEFAULT_CATEGORIES,
      settings: { displayName: '', currency: 'TZS', seeded: false, theme: 'light', language: 'en', dashboardWidgets: ['stats','accounts','spending','recent','goals','investments'] },
    });
    saveLocal(empty);
    return empty;
  });
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; }, [data]);
  const [syncStatus, setSyncStatus] = useState(configured ? 'idle' : 'local');

  useEffect(() => {
    saveLocal(data);
  }, [data]);

  useEffect(() => {
    if (!fb.auth) {
      setAuthReady(true);
      return;
    }
    // Handle Google redirect sign-in result (fallback when popup is blocked)
    getRedirectResult(fb.auth).catch((err) => {
      console.error('Redirect sign-in error:', err);
    });
    const unsub = onAuthStateChanged(fb.auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, [fb.auth]);

  useEffect(() => {
    if (!fb.db || !user) return;
    setSyncStatus('syncing');
    const colNames = ['accounts', 'transfers', 'expenses', 'assets', 'goals', 'investments'];
    const unsubs = [];
    const seen = { accounts: false, transfers: false, expenses: false, assets: false, goals: false, investments: false };
    const migKey = `pesatrack_migrated_${user.uid}`;
    const migrated = !!localStorage.getItem(migKey);

    colNames.forEach((colName) => {
      const colRef = collection(fb.db, 'users', user.uid, colName);
      const unsub = onSnapshot(
        colRef,
        (snap) => {
          const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setData((prev) => {
            // Avoid wiping local data on first sign-in before migration runs
            const hasLocal = Array.isArray(prev[colName]) && prev[colName].length > 0;
            const isEmptyRemote = items.length === 0;
            const alreadyMigrated = !!localStorage.getItem(migKey);
            if (isEmptyRemote && hasLocal && !alreadyMigrated) {
              return prev;
            }
            return { ...prev, [colName]: items };
          });
          seen[colName] = true;
          if (colNames.every((c) => seen[c])) setSyncStatus('synced');
        },
        (err) => {
          console.error('Firestore snapshot error', colName, err);
          setSyncStatus('error');
        }
      );
      unsubs.push(unsub);
    });

    const settingsRef = doc(fb.db, 'users', user.uid, 'meta', 'settings');
    const unsubSettings = onSnapshot(settingsRef, (snap) => {
      if (snap.exists()) {
        setData((prev) => ({ ...prev, settings: { ...prev.settings, ...snap.data() } }));
      }
    }, () => {});
    unsubs.push(unsubSettings);

    return () => unsubs.forEach((u) => u());
  }, [fb.db, user]);

  useEffect(() => {
    if (!fb.db || !user) return;
    const t = setTimeout(async () => {
      const migKey = `pesatrack_migrated_${user.uid}`;
      if (localStorage.getItem(migKey)) return;
      const local = loadLocal();
      if (!local) return;
      const hasLocalData = (local.expenses?.length || local.assets?.length || local.goals?.length || local.investments?.length || local.accounts?.length || local.transfers?.length);
      const isSeeded = !!(local.settings && local.settings.seeded);
      if (!hasLocalData || isSeeded) {
        localStorage.setItem(migKey, '1');
        return;
      }
      try {
        // If cloud already has data, don't overwrite it with local demo data.
        let cloudHasData = false;
        for (const colName of ['accounts', 'transfers', 'expenses', 'assets', 'goals', 'investments']) {
          const snap = await getDocs(collection(fb.db, 'users', user.uid, colName));
          if (!snap.empty) { cloudHasData = true; break; }
        }
        if (cloudHasData) {
          localStorage.setItem(migKey, '1');
          return;
        }
        setSyncStatus('syncing');
        for (const colName of ['accounts', 'transfers', 'expenses', 'assets', 'goals', 'investments']) {
          const items = local[colName] || [];
          for (const item of items) {
            const { id, ...rest } = item;
            await setDoc(doc(fb.db, 'users', user.uid, colName, id), { ...rest, migratedAt: serverTimestamp() }, { merge: true });
          }
        }
        await setDoc(doc(fb.db, 'users', user.uid, 'meta', 'settings'), { ...(local.settings || {}), migratedAt: serverTimestamp() }, { merge: true });
        localStorage.setItem(migKey, '1');
        setSyncStatus('synced');
      } catch (e) {
        console.error('Migration error', e);
        // Don't mark as migrated so we can retry next time
        setSyncStatus('error');
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [fb.db, user]);

  const upsertItem = useCallback(async (colName, item) => {
    const itemWithId = item.id ? item : { ...item, id: uid() };
    setData((prev) => {
      const list = prev[colName] || [];
      const idx = list.findIndex((x) => x.id === itemWithId.id);
      let next;
      if (idx >= 0) {
        next = [...list];
        next[idx] = { ...next[idx], ...itemWithId };
      } else {
        next = [itemWithId, ...list];
      }
      return { ...prev, [colName]: next, settings: { ...(prev.settings || {}), seeded: false } };
    });
    if (fb.db && user) {
      const { id, ...rest } = itemWithId;
      await setDoc(doc(fb.db, 'users', user.uid, colName, id), { ...rest, updatedAt: serverTimestamp() }, { merge: true });
    }
    return itemWithId;
  }, [fb.db, user]);

  const deleteItem = useCallback(async (colName, id) => {
    setData((prev) => ({ ...prev, [colName]: (prev[colName] || []).filter((x) => x.id !== id), settings: { ...(prev.settings || {}), seeded: false } }));
    if (fb.db && user) {
      await deleteDoc(doc(fb.db, 'users', user.uid, colName, id));
    }
  }, [fb.db, user]);

  const updateSettings = useCallback(async (patch) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    if (fb.db && user) {
      await setDoc(doc(fb.db, 'users', user.uid, 'meta', 'settings'), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
    }
  }, [fb.db, user]);

  const adjustAccountBalance = useCallback(async (accountId, delta) => {
    if (!accountId || !delta) return;
    const acc = (dataRef.current.accounts || []).find((a) => a.id === accountId);
    if (!acc) return;
    const nextBalance = Math.round((Number(acc.balance) || 0) + delta);
    await upsertItem('accounts', { ...acc, balance: nextBalance, updatedAt: new Date().toISOString() });
  }, [data.accounts, upsertItem]);

  // Accounts
  const addAccount = (payload) => upsertItem('accounts', {
    color: '#0F6E56',
    type: 'bank',
    ...payload,
    id: payload.id || uid(),
    balance: Math.round(Number(payload.balance) || 0),
    createdAt: payload.createdAt || new Date().toISOString(),
  });
  const updateAccount = (id, patch) => upsertItem('accounts', { ...patch, id });
  const removeAccount = async (id) => {
    // Also detach account from expenses/transfers (keep history, just remove link)
    const affectedExpenses = (dataRef.current.expenses || []).filter((e) => e.accountId === id);
    for (const e of affectedExpenses) {
      await upsertItem('expenses', { ...e, accountId: '' });
    }
    await deleteItem('accounts', id);
  };

  // Transfers
  const adjustTransferEndpoint = async (type, id, delta, reverse = false) => {
    // delta is the signed effect on the destination when applying transfer (positive means money arrives)
    // For "from" side we apply -amount; for "to" side we apply +amount. Reverse flips the sign.
    const amount = Math.round(Number(delta) || 0);
    if (!id || !amount) return;
    const effective = reverse ? -amount : amount;
    if (type === 'investment') {
      const inv = (dataRef.current.investments || []).find((x) => x.id === id);
      if (!inv) return;
      const nextCurrent = Math.round((Number(inv.currentValue) || 0) + effective);
      const nextInvested = Math.round((Number(inv.amountInvested) || 0) + effective);
      await upsertItem('investments', {
        ...inv,
        currentValue: nextCurrent,
        amountInvested: Math.max(0, nextInvested),
        updatedAt: new Date().toISOString(),
      });
      return;
    }
    // default: account
    const acc = (dataRef.current.accounts || []).find((x) => x.id === id);
    if (!acc) return;
    await upsertItem('accounts', {
      ...acc,
      balance: Math.round((Number(acc.balance) || 0) + effective),
      updatedAt: new Date().toISOString(),
    });
  };

  const addTransfer = async (payload) => {
    const fromType = payload.fromType || 'account';
    const toType = payload.toType || 'account';
    const fromId = payload.fromId || payload.fromAccountId || '';
    const toId = payload.toId || payload.toAccountId || '';
    const transfer = {
      ...payload,
      id: payload.id || uid(),
      fromType,
      toType,
      fromId,
      toId,
      // keep legacy fields for backward compat
      fromAccountId: fromType === 'account' ? fromId : (payload.fromAccountId || ''),
      toAccountId: toType === 'account' ? toId : (payload.toAccountId || ''),
      amount: Math.round(Number(payload.amount) || 0),
      createdAt: payload.createdAt || new Date().toISOString(),
    };
    const amount = Number(transfer.amount) || 0;
    if (amount <= 0) throw new Error('Transfer amount must be greater than 0');
    if (!fromId || !toId) throw new Error('Select both source and destination');
    if (fromType === toType && fromId === toId) throw new Error('Choose two different accounts/investments');

    // Validate endpoints exist
    if (fromType === 'account' && !(dataRef.current.accounts || []).find((a) => a.id === fromId)) throw new Error('Source account not found');
    if (toType === 'account' && !(dataRef.current.accounts || []).find((a) => a.id === toId)) throw new Error('Destination account not found');
    if (fromType === 'investment' && !(dataRef.current.investments || []).find((a) => a.id === fromId)) throw new Error('Source investment not found');
    if (toType === 'investment' && !(dataRef.current.investments || []).find((a) => a.id === toId)) throw new Error('Destination investment not found');

    await adjustTransferEndpoint(fromType, fromId, -amount);
    await adjustTransferEndpoint(toType, toId, amount);
    await upsertItem('transfers', transfer);
    return transfer;
  };

  const removeTransfer = async (id) => {
    const t = (dataRef.current.transfers || []).find((x) => x.id === id);
    if (!t) return;
    const amount = Number(t.amount) || 0;
    const fromType = t.fromType || 'account';
    const toType = t.toType || 'account';
    const fromId = t.fromId || t.fromAccountId || '';
    const toId = t.toId || t.toAccountId || '';
    // reverse transfer
    await adjustTransferEndpoint(fromType, fromId, -amount, true); // reverse: give back to source
    await adjustTransferEndpoint(toType, toId, amount, true);     // reverse: take back from destination
    await deleteItem('transfers', id);
  };

  const updateTransfer = async (id, patch) => {
    const existing = (dataRef.current.transfers || []).find((x) => x.id === id);
    if (!existing) throw new Error('Transfer not found');

    // Reverse old transfer effects
    const oldAmount = Math.round(Number(existing.amount) || 0);
    const oldFromType = existing.fromType || 'account';
    const oldToType = existing.toType || 'account';
    const oldFromId = existing.fromId || existing.fromAccountId || '';
    const oldToId = existing.toId || existing.toAccountId || '';
    await adjustTransferEndpoint(oldFromType, oldFromId, -oldAmount, true);
    await adjustTransferEndpoint(oldToType, oldToId, oldAmount, true);

    // Build new transfer
    const fromType = patch.fromType ?? oldFromType;
    const toType = patch.toType ?? oldToType;
    const fromId = patch.fromId ?? patch.fromAccountId ?? oldFromId;
    const toId = patch.toId ?? patch.toAccountId ?? oldToId;
    const amount = Math.round(Number(patch.amount ?? existing.amount) || 0);
    const next = {
      ...existing,
      ...patch,
      id,
      fromType,
      toType,
      fromId,
      toId,
      fromAccountId: fromType === 'account' ? fromId : '',
      toAccountId: toType === 'account' ? toId : '',
      amount,
      updatedAt: new Date().toISOString(),
    };

    if (amount <= 0) throw new Error('Transfer amount must be greater than 0');
    if (!fromId || !toId) throw new Error('Select both source and destination');
    if (fromType === toType && fromId === toId) throw new Error('Choose two different accounts/investments');

    if (fromType === 'account' && !(dataRef.current.accounts || []).find((a) => a.id === fromId)) throw new Error('Source account not found');
    if (toType === 'account' && !(dataRef.current.accounts || []).find((a) => a.id === toId)) throw new Error('Destination account not found');
    if (fromType === 'investment' && !(dataRef.current.investments || []).find((a) => a.id === fromId)) throw new Error('Source investment not found');
    if (toType === 'investment' && !(dataRef.current.investments || []).find((a) => a.id === toId)) throw new Error('Destination investment not found');

    await adjustTransferEndpoint(fromType, fromId, -amount);
    await adjustTransferEndpoint(toType, toId, amount);
    await upsertItem('transfers', next);
    return next;
  };

  // Expenses (with account balance adjustment)
  const addExpense = async (payload) => {
    const expense = { ...payload, id: payload.id || uid(), createdAt: payload.createdAt || new Date().toISOString() };
    const amount = Math.round(Number(expense.amount) || 0);
    if (expense.accountId) {
      const acc = (dataRef.current.accounts || []).find((a) => a.id === expense.accountId);
      if (acc) {
        await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) - amount), updatedAt: new Date().toISOString() });
      }
    }
    return upsertItem('expenses', { ...expense, amount });
  };

  const updateExpense = async (id, patch) => {
    const existing = (dataRef.current.expenses || []).find((e) => e.id === id);
    if (!existing) return upsertItem('expenses', { ...patch, id });

    const oldAmount = Math.round(Number(existing.amount) || 0);
    const newAmount = Math.round(Number(patch.amount ?? existing.amount) || 0);
    const oldAccountId = existing.accountId || '';
    const newAccountId = (patch.accountId !== undefined ? patch.accountId : existing.accountId) || '';

    if (oldAccountId === newAccountId) {
      // Same account (or both empty): apply net difference
      if (oldAccountId) {
        const acc = (dataRef.current.accounts || []).find((a) => a.id === oldAccountId);
        if (acc) {
          const net = oldAmount - newAmount; // + refund, - extra deduction
          if (net !== 0) {
            await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) + net), updatedAt: new Date().toISOString() });
          }
        }
      }
    } else {
      // Different accounts: refund old, deduct new
      if (oldAccountId) {
        const oldAcc = (dataRef.current.accounts || []).find((a) => a.id === oldAccountId);
        if (oldAcc) {
          await upsertItem('accounts', { ...oldAcc, balance: Math.round((Number(oldAcc.balance) || 0) + oldAmount), updatedAt: new Date().toISOString() });
        }
      }
      if (newAccountId) {
        const newAcc = (dataRef.current.accounts || []).find((a) => a.id === newAccountId);
        if (newAcc) {
          await upsertItem('accounts', { ...newAcc, balance: Math.round((Number(newAcc.balance) || 0) - newAmount), updatedAt: new Date().toISOString() });
        }
      }
    }

    return upsertItem('expenses', { ...existing, ...patch, id, amount: newAmount });
  };

  const removeExpense = async (id) => {
    const existing = (dataRef.current.expenses || []).find((e) => e.id === id);
    if (existing && existing.accountId) {
      const acc = (dataRef.current.accounts || []).find((a) => a.id === existing.accountId);
      if (acc) {
        await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) + Math.round(Number(existing.amount) || 0)), updatedAt: new Date().toISOString() });
      }
    }
    return deleteItem('expenses', id);
  };

  // Incomes (with account balance adjustment)
  const addIncome = async (payload) => {
    const income = { ...payload, id: payload.id || uid(), createdAt: payload.createdAt || new Date().toISOString() };
    const amount = Math.round(Number(income.amount) || 0);
    if (income.accountId) {
      const acc = (dataRef.current.accounts || []).find((a) => a.id === income.accountId);
      if (acc) {
        await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) + amount), updatedAt: new Date().toISOString() });
      }
    }
    return upsertItem('incomes', { ...income, amount });
  };

  const updateIncome = async (id, patch) => {
    const existing = (dataRef.current.incomes || []).find((e) => e.id === id);
    if (!existing) return upsertItem('incomes', { ...patch, id });

    const oldAmount = Math.round(Number(existing.amount) || 0);
    const newAmount = Math.round(Number(patch.amount ?? existing.amount) || 0);
    const oldAccountId = existing.accountId || '';
    const newAccountId = (patch.accountId !== undefined ? patch.accountId : existing.accountId) || '';

    if (oldAccountId === newAccountId) {
      if (oldAccountId) {
        const acc = (dataRef.current.accounts || []).find((a) => a.id === oldAccountId);
        if (acc) {
          const net = newAmount - oldAmount; // income: more means add more
          if (net !== 0) {
            await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) + net), updatedAt: new Date().toISOString() });
          }
        }
      }
    } else {
      // reverse old, apply new
      if (oldAccountId) {
        const oldAcc = (dataRef.current.accounts || []).find((a) => a.id === oldAccountId);
        if (oldAcc) {
          await upsertItem('accounts', { ...oldAcc, balance: Math.round((Number(oldAcc.balance) || 0) - oldAmount), updatedAt: new Date().toISOString() });
        }
      }
      if (newAccountId) {
        const newAcc = (dataRef.current.accounts || []).find((a) => a.id === newAccountId);
        if (newAcc) {
          await upsertItem('accounts', { ...newAcc, balance: Math.round((Number(newAcc.balance) || 0) + newAmount), updatedAt: new Date().toISOString() });
        }
      }
    }

    return upsertItem('incomes', { ...existing, ...patch, id, amount: newAmount });
  };

  const removeIncome = async (id) => {
    const existing = (dataRef.current.incomes || []).find((e) => e.id === id);
    if (existing && existing.accountId) {
      const acc = (dataRef.current.accounts || []).find((a) => a.id === existing.accountId);
      if (acc) {
        await upsertItem('accounts', { ...acc, balance: Math.round((Number(acc.balance) || 0) - Math.round(Number(existing.amount) || 0)), updatedAt: new Date().toISOString() });
      }
    }
    return deleteItem('incomes', id);
  };

  const addAsset = (payload) => upsertItem('assets', { ...payload, id: payload.id || uid(), updatedAt: new Date().toISOString() });
  const updateAsset = (id, patch) => upsertItem('assets', { ...patch, id, updatedAt: new Date().toISOString() });
  const removeAsset = (id) => deleteItem('assets', id);

  const addGoal = (payload) => upsertItem('goals', { ...payload, id: payload.id || uid(), createdAt: payload.createdAt || new Date().toISOString() });
  const updateGoal = (id, patch) => upsertItem('goals', { ...patch, id });
  const removeGoal = (id) => deleteItem('goals', id);

  const addInvestment = (payload) => upsertItem('investments', {
    snapshots: [],
    ...payload,
    id: payload.id || uid(),
    createdAt: payload.createdAt || new Date().toISOString(),
  });
  const updateInvestment = (id, patch) => upsertItem('investments', { ...patch, id });
  const removeInvestment = (id) => deleteItem('investments', id);

  const addInvestmentSnapshot = async (investmentId, snapshot) => {
    const inv = (data.investments || []).find((i) => i.id === investmentId);
    if (!inv) return;
    const snapshots = Array.isArray(inv.snapshots) ? [...inv.snapshots] : [];
    const idx = snapshots.findIndex((s) => s.month === snapshot.month);
    if (idx >= 0) snapshots[idx] = { ...snapshots[idx], ...snapshot };
    else snapshots.push(snapshot);
    snapshots.sort((a, b) => a.month.localeCompare(b.month));
    await updateInvestment(investmentId, { snapshots, currentValue: snapshot.value });
  };

  const loginEmail = async (email, password) => {
    if (!fb.auth) throw new Error('Firebase is not configured. Add your Firebase config in src/firebase.js to enable cloud sync.');
    return signInWithEmailAndPassword(fb.auth, email, password);
  };
  const registerEmail = async (name, email, password) => {
    if (!fb.auth) throw new Error('Firebase is not configured. Add your Firebase config in src/firebase.js to enable cloud sync.');
    const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
    if (name) await updateProfile(cred.user, { displayName: name });
    return cred;
  };
  const loginGoogle = async () => {
    if (!fb.auth || !fb.googleProvider) throw new Error('Firebase is not configured. Add your Firebase config in src/firebase.js to enable cloud sync.');
    try {
      return await signInWithPopup(fb.auth, fb.googleProvider);
    } catch (err) {
      const code = err?.code || '';
      // Popup blocked or unsupported in this browser context -> fall back to redirect
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(fb.auth, fb.googleProvider);
        return;
      }
      throw err;
    }
  };
  const logout = async () => {
    if (!fb.auth) return;
    return signOut(fb.auth);
  };

  const resetDemoData = () => {
    const seeded = seedData();
    setData(seeded);
    saveLocal(seeded);
  };
  const clearAllData = () => {
    const empty = { accounts: [], transfers: [], expenses: [], incomes: [], assets: [], goals: [], investments: [], categories: DEFAULT_CATEGORIES, settings: { displayName: '', currency: 'TZS', seeded: false, theme: 'light', language: 'en', dashboardWidgets: ['stats','accounts','spending','recent','goals','investments'] } };
    setData(empty);
    saveLocal(empty);
  };

  const value = {
    data,
    user,
    authReady,
    configured,
    syncStatus,
    categories: data.categories || DEFAULT_CATEGORIES,
    settings: data.settings || { currency: 'TZS', theme: 'light', language: 'en', dashboardWidgets: ['stats','accounts','spending','recent','goals','investments'] },
    accounts: data.accounts || [],
    transfers: data.transfers || [],
    incomes: data.incomes || [],
    addAccount, updateAccount, removeAccount,
    addTransfer, updateTransfer, removeTransfer,
    addExpense, updateExpense, removeExpense,
    addIncome, updateIncome, removeIncome,
    addAsset, updateAsset, removeAsset,
    addGoal, updateGoal, removeGoal,
    addInvestment, updateInvestment, removeInvestment, addInvestmentSnapshot,
    updateSettings,
    loginEmail, registerEmail, loginGoogle, logout,
    resetDemoData, clearAllData,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}

export { DEFAULT_CATEGORIES, uid, todayISO, monthISO };
