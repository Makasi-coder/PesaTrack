import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { LogIn, UserPlus, Mail, Lock, User, Cloud, Eye, EyeOff } from 'lucide-react';
import { useData } from '../store/DataContext';
import { BrandMark } from '../components/Layout';

export default function AuthPage() {
  const { configured, user, authReady, loginEmail, registerEmail, loginGoogle } = useData();
  const [mode, setMode] = useState('login'); // login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Sign in — PesaTrack';
  }, []);

  // If Firebase isn't configured, don't block the app.
  if (!configured) return <Navigate to="/" replace />;
  // Wait for auth to resolve to avoid flashing the form.
  if (!authReady) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <BrandMark size={52} />
          <p className="text-[14px] text-ink-muted">Loading...</p>
        </div>
      </div>
    );
  }
  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await registerEmail(name.trim(), email.trim(), password);
      } else {
        await loginEmail(email.trim(), password);
      }
      // onAuthStateChanged will update user -> redirect happens via <Navigate />
    } catch (e) {
      setErr(e?.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErr('');
    setBusy(true);
    try {
      await loginGoogle();
      // On redirect flow the page will navigate away; on popup flow auth state will update.
    } catch (e) {
      setErr(e?.message || 'Google sign-in failed.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex">
      {/* Left / brand panel (desktop) */}
      <div className="hidden lg:flex lg:w-[46%] bg-primary relative overflow-hidden flex-col justify-between p-10 xl:p-14">
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '28px 28px' }} />
        <div className="absolute -bottom-24 -right-24 w-[420px] h-[420px] rounded-full bg-white/5" />
        <div className="absolute top-20 -left-16 w-[260px] h-[260px] rounded-full bg-white/5" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-white/15 flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 16.5L9 10.5L13 14L20 5.5" stroke="#F4E7C3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="20" cy="5.5" r="1.8" fill="#F2C94C"/>
              <path d="M5 19.5h14" stroke="rgba(255,255,255,0.5)" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <div className="text-white text-[20px] font-bold tracking-[-0.01em]">PesaTrack</div>
            <div className="text-white/60 text-[11px] font-semibold tracking-[0.08em] uppercase mt-0.5">Personal Finance · TZ</div>
          </div>
        </div>

        <div className="relative max-w-[440px]">
          <p className="text-[#F4E7C3] text-[13px] font-semibold tracking-[0.08em] uppercase mb-4">Your money, clear and in control</p>
          <h1 className="text-white text-[40px] xl:text-[46px] font-bold leading-[1.1] tracking-[-0.02em]">
            Track every shilling.
            <span className="block text-[#A9D9C9]">Build your future.</span>
          </h1>
          <p className="text-white/70 text-[16px] leading-relaxed mt-5 max-w-[400px]">
            Manage accounts, expenses, goals, investments, and live Dar es Salaam Stock Exchange prices — all in one place, in TZS.
          </p>

          <div className="mt-10 space-y-4">
            {[
              { title: 'Accounts & expenses', desc: 'See where your money goes across all your accounts.' },
              { title: 'Goals & investments', desc: 'Track progress toward short and long-term goals.' },
              { title: 'Live DSE market', desc: 'Follow Dar es Salaam Stock Exchange prices in real time.' },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#F2C94C]/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <div className="w-2 h-2 rounded-full bg-[#F2C94C]" />
                </div>
                <div>
                  <p className="text-white text-[14px] font-semibold">{f.title}</p>
                  <p className="text-white/60 text-[13px] mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-white/40 text-[12px]">Built by MakasiX Solutions</p>
      </div>

      {/* Right / form panel */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-10">
          <div className="w-full max-w-[440px]">
            {/* Mobile brand */}
            <div className="lg:hidden flex items-center gap-3 mb-8">
              <BrandMark size={44} />
              <div>
                <div className="text-[20px] font-bold text-ink tracking-[-0.01em]">PesaTrack</div>
                <div className="text-[11px] text-ink-muted font-semibold tracking-[0.06em] uppercase mt-0.5">Personal Finance · TZ</div>
              </div>
            </div>

            <div className="mb-8">
              <p className="text-[13px] font-semibold text-primary tracking-[0.04em] uppercase mb-2">
                {mode === 'login' ? 'Welcome back' : 'Get started'}
              </p>
              <h2 className="text-[30px] sm:text-[34px] font-bold text-ink tracking-[-0.02em] leading-tight">
                {mode === 'login' ? 'Sign in to PesaTrack' : 'Create your account'}
              </h2>
              <p className="text-[15px] text-ink-muted mt-2 leading-relaxed">
                {mode === 'login'
                  ? 'Access your accounts, expenses, goals, and investments.'
                  : 'Start tracking your money in TZS across all your devices.'}
              </p>
            </div>

            <div className="flex gap-2 mb-6">
              <button
                type="button"
                onClick={() => { setMode('login'); setErr(''); }}
                className={`px-4 py-2.5 rounded-[10px] text-[13px] font-semibold border transition-colors ${mode === 'login' ? 'bg-primary text-white border-primary' : 'bg-white text-ink-muted border-line hover:border-line-strong'}`}
              >
                <span className="inline-flex items-center gap-2"><LogIn size={15} /> Sign in</span>
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setErr(''); }}
                className={`px-4 py-2.5 rounded-[10px] text-[13px] font-semibold border transition-colors ${mode === 'register' ? 'bg-primary text-white border-primary' : 'bg-white text-ink-muted border-line hover:border-line-strong'}`}
              >
                <span className="inline-flex items-center gap-2"><UserPlus size={15} /> Create account</span>
              </button>
            </div>

            {err && (
              <div className="mb-5 px-4 py-3 rounded-[12px] bg-danger-soft text-[#C04343] text-[13px] leading-relaxed border border-[#F2DADA]">
                {err}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label" htmlFor="auth-name">Full name</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"><User size={17} /></span>
                    <input
                      id="auth-name"
                      className="input"
                      style={{ paddingLeft: 38 }}
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="label" htmlFor="auth-email">Email</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"><Mail size={17} /></span>
                  <input
                    id="auth-email"
                    className="input"
                    style={{ paddingLeft: 38 }}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label" htmlFor="auth-password">Password</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"><Lock size={17} /></span>
                  <input
                    id="auth-password"
                    className="input"
                    style={{ paddingLeft: 38, paddingRight: 42 }}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary w-full mt-2" disabled={busy}>
                {mode === 'register' ? <UserPlus size={17} /> : <LogIn size={17} />}
                {busy ? 'Please wait...' : (mode === 'register' ? 'Create account' : 'Sign in')}
              </button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <div className="h-px bg-line flex-1" />
              <span className="text-[12px] text-ink-faint font-medium">or</span>
              <div className="h-px bg-line flex-1" />
            </div>

            <button type="button" onClick={handleGoogle} className="btn btn-secondary w-full" disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC5E" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </button>

            <p className="text-[12px] text-ink-faint mt-6 leading-relaxed text-center">
              By continuing, you agree to use PesaTrack for personal finance tracking. Your data syncs securely to your Firebase account.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 text-center lg:text-left">
          <p className="text-[12px] text-ink-faint">Built by MakasiX Solutions</p>
        </div>
      </div>
    </div>
  );
}
