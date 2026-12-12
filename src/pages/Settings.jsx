import { useState } from 'react';
import { User, Cloud, CloudOff, LogOut, LogIn, Mail, Lock, UserPlus, Download, Trash2, RefreshCw, Shield, Smartphone, Info, ExternalLink, Sun, Moon, Globe } from 'lucide-react';
import { useData } from '../store/DataContext';
import { useT } from '../i18n';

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
  const { settings, updateSettings, data, resetDemoData, clearAllData, configured, user, syncStatus } = useData();
  const [name, setName] = useState(settings.displayName || '');
  const [savedMsg, setSavedMsg] = useState('');
  const theme = settings?.theme === 'dark' ? 'dark' : 'light';
  const language = settings?.language === 'sw' ? 'sw' : 'en';

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await updateSettings({ displayName: name.trim() });
    setSavedMsg('Saved.');
    setTimeout(() => setSavedMsg(''), 2000);
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'PesaTrack',
      currency: 'TZS',
      data: data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pesatrack-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleClear = async () => {
    if (!confirm('This will delete all your expenses, assets, goals and investments from this device. Continue?')) return;
    clearAllData();
  };

  const handleResetDemo = async () => {
    if (!confirm('Replace current data with the demo dataset?')) return;
    resetDemoData();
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

        <Section title="Your data" description="Export a backup or manage local data on this device.">
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-secondary" onClick={handleExport}>
              <Download size={17} /> Export JSON backup
            </button>
            <button className="btn btn-secondary" onClick={handleResetDemo}>
              <RefreshCw size={17} /> Load demo data
            </button>
            <button className="btn btn-danger" onClick={handleClear}>
              <Trash2 size={17} /> Clear all data
            </button>
          </div>
          <p className="text-[12px] text-ink-muted mt-4 leading-relaxed">
            Export creates a JSON file with your expenses, assets, goals, and investments. Clearing data only affects this device (and your cloud account if signed in and synced).
          </p>
        </Section>

        <Section title="About PesaTrack" description="What this app does.">
          <div className="mb-4 p-4 rounded-[12px] bg-primary-soft border border-[#D3E8E1] flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-ink">MakasiX Solutions</p>
              <p className="text-[12px] text-ink-muted mt-0.5">PesaTrack product footer / brand note</p>
            </div>
            <span className="text-[12px] font-medium text-primary">{t('footer.by')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="p-4 rounded-[12px] bg-[#F7F8F7] border border-line-light">
              <div className="flex items-center gap-2 mb-2 text-ink">
                <Shield size={17} className="text-primary" />
                <p className="text-[14px] font-semibold">Storage & sync</p>
              </div>
              <ul className="text-[13px] text-ink-muted space-y-1.5 leading-relaxed">
                <li>• <span className="font-medium text-ink">Local mode:</span> data stays in your browser.</li>
                <li>• <span className="font-medium text-ink">Cloud mode:</span> sign in with Firebase to sync across devices.</li>
                <li>• You can export a JSON backup anytime.</li>
              </ul>
              <div className="mt-3 text-[12px] text-ink-muted">
                Status: {configured ? (user ? `Signed in (${syncStatus})` : 'Firebase configured, signed out') : 'Local demo mode'}
              </div>
            </div>
          </div>
          <div className="mt-4 p-4 rounded-[12px] bg-primary-soft border border-[#D3E8E1] flex items-start gap-3">
            <Smartphone size={18} className="text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[14px] font-semibold text-ink">Install on your phone</p>
              <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
                This web app is PWA-ready. On Android Chrome, open the menu and choose <span className="font-medium text-ink">"Add to Home screen"</span> to install it like an app.
              </p>
            </div>
          </div>
        </Section>
      </div>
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
