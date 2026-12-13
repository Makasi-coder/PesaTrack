import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  Target,
  TrendingUp,
  BarChart3,
  Settings,
  Menu,
  X,
  Landmark,
  ArrowLeftRight,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useData } from '../store/DataContext';
import { useT } from '../i18n';

function useNavItems() {
  const t = useT();
  return [
    { to: '/', label: t('nav.home'), icon: LayoutDashboard },
    { to: '/accounts', label: t('dash.accounts'), icon: Landmark },
    { to: '/records', label: t('nav.records'), icon: ArrowLeftRight },
    { to: '/expenses', label: t('nav.expenses'), icon: Receipt },
    { to: '/assets', label: t('nav.assets'), icon: Wallet },
    { to: '/goals', label: t('nav.goals'), icon: Target },
    { to: '/investments', label: t('nav.investments'), icon: TrendingUp },
    { to: '/market', label: t('nav.market'), icon: BarChart3 },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];
}

function BrandMark({ size = 36 }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-[11px] bg-primary flex items-center justify-center flex-shrink-0"
      aria-hidden="true"
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path d="M4 16.5L9 10.5L13 14L20 5.5" stroke="#F4E7C3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="20" cy="5.5" r="1.8" fill="#F2C94C"/>
        <path d="M5 19.5h14" stroke="rgba(255,255,255,0.4)" strokeWidth="1.8" strokeLinecap="round"/>
      </svg>
    </div>
  );
}

function SyncBadge() {
  const { configured, user, syncStatus } = useData();
  if (!configured) {
    return (
      <span className="pill bg-[#F3F1EA] text-[#7A6A3A] border border-[#EAE4D2]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D4A24A]"></span>
        Local demo
      </span>
    );
  }
  if (!user) {
    return (
      <span className="pill bg-[#F3F4F2] text-ink-muted border border-line">
        <span className="w-1.5 h-1.5 rounded-full bg-[#A8B5AF]"></span>
        Signed out
      </span>
    );
  }
  if (syncStatus === 'syncing') {
    return (
      <span className="pill bg-blue-soft text-[#3568B8] border border-[#D9E7F8]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#4A8BE8] animate-pulse"></span>
        Syncing
      </span>
    );
  }
  if (syncStatus === 'error') {
    return (
      <span className="pill bg-danger-soft text-[#C04444] border border-[#F2DADA]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#DC4A4A]"></span>
        Sync error
      </span>
    );
  }
  return (
    <span className="pill bg-primary-soft text-primary border border-[#D3E8E1]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#2E9B6A]"></span>
      Synced
    </span>
  );
}

function Sidebar({ mobileOpen, setMobileOpen }) {
  const location = useLocation();
  const t = useT();
  const navItems = useNavItems();
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#18221E]/30 backdrop-blur-[2px] z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`
          fixed md:sticky top-0 left-0 z-50 md:z-auto
          h-screen md:h-[100dvh] w-[280px] md:w-[260px] flex-shrink-0
          bg-surface border-r border-line
          flex flex-col
          transition-transform duration-200 ease-out
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        <div className="px-5 pt-6 pb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <div className="text-[18px] font-bold text-ink tracking-[-0.01em] leading-tight">PesaTrack</div>
              <div className="text-[11px] text-ink-muted font-medium tracking-[0.02em] mt-0.5">PERSONAL FINANCE · TZ</div>
            </div>
          </div>
          <button
            className="md:hidden btn-icon btn-ghost rounded-lg"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="px-3 flex-1 overflow-y-auto" aria-label="Main navigation">
          <p className="px-3 pt-2 pb-2 text-[11px] font-semibold tracking-[0.08em] text-ink-faint uppercase">{t('nav.menu')}</p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `
                      flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[14px] font-medium transition-colors
                      ${(item.to === '/' ? location.pathname === '/' : isActive)
                        ? 'bg-primary-soft text-primary'
                        : 'text-ink-muted hover:bg-[#F2F4F2] hover:text-ink'}
                    `}
                    end={item.to === '/'}
                  >
                    <Icon size={19} strokeWidth={active ? 2.1 : 1.8} />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="p-4 mt-auto">
          <div className="rounded-[14px] bg-[#F3F6F4] border border-[#E7EBE8] p-4">
            <p className="text-[12px] font-semibold text-ink mb-1">TZS-first tracking</p>
            <p className="text-[12px] text-ink-muted leading-relaxed">
              Track accounts, expenses, goals, investments &amp; DSE prices — in one place.
            </p>
          </div>
          <p className="text-[11px] text-ink-faint mt-4 px-1">{t('footer.by')}</p>
        </div>
      </aside>
    </>
  );
}

function MobileTopBar({ onMenu }) {
  const location = useLocation();
  const navItems = useNavItems();
  const current = navItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)));
  const title = current?.label || 'PesaTrack';
  return (
    <header className="md:hidden sticky top-0 z-30 bg-paper/90 backdrop-blur-md border-b border-line/80">
      <div className="h-[60px] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMenu}
            className="btn-icon -ml-2 text-ink-muted hover:text-ink rounded-lg"
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark size={30} />
            <span className="font-bold text-[16px] text-ink truncate tracking-[-0.01em]">
              {location.pathname === '/' ? 'PesaTrack' : title}
            </span>
          </div>
        </div>
        <SyncBadge />
      </div>
    </header>
  );
}

function DesktopTopBar() {
  const location = useLocation();
  const navItems = useNavItems();
  const current = navItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)));
  const title = current?.label || 'PesaTrack';
  const { user } = useData();
  return (
    <header className="hidden md:block sticky top-0 z-20 bg-paper/85 backdrop-blur-md border-b border-line/70">
      <div className="h-[68px] px-7 flex items-center justify-between gap-4 max-w-[1400px]">
        <div>
          <h1 className="text-[22px] font-bold text-ink tracking-[-0.01em] leading-tight">{title}</h1>
          <p className="text-[12px] text-ink-muted mt-0.5">
            {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SyncBadge />
          {user && (
            <div className="flex items-center gap-2 pl-2">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center text-[12px] font-bold border border-[#D3E8E1]">
                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
              <span className="text-[13px] text-ink-muted max-w-[160px] truncate">{user.displayName || user.email}</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MobileBottomNav() {
  const location = useLocation();
  const t = useT();
  const items = [
    { to: '/', label: t('nav.home'), icon: LayoutDashboard },
    { to: '/accounts', label: t('dash.accounts'), icon: Landmark },
    { to: '/records', label: t('nav.records'), icon: ArrowLeftRight },
    { to: '/market', label: t('nav.market'), icon: BarChart3 },
    { to: '/settings', label: t('nav.more'), icon: Settings },
  ];
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/96 backdrop-blur-md border-t border-line safe-bottom" aria-label="Mobile navigation">
      <div className="grid grid-cols-5 h-[68px] px-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
                active ? 'text-primary' : 'text-[#7A8A84]'
              }`}
            >
              <Icon size={21} strokeWidth={active ? 2.1 : 1.7} />
              <span className={`text-[10px] font-semibold ${active ? 'text-primary' : 'text-[#6F7F79]'}`}>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

function Footer() {
  const t = useT();
  return (
    <footer className="px-5 md:px-7 py-4 pb-[calc(var(--nav-height)+10px)] md:pb-5 text-center md:text-left">
      <p className="text-[12px] text-ink-muted">{t('footer.by')}</p>
    </footer>
  );
}

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { settings } = useData();

  useEffect(() => {
    const theme = settings?.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
  }, [settings?.theme]);

  return (
    <div className="min-h-screen bg-paper flex">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 min-w-0 flex flex-col">
        <MobileTopBar onMenu={() => setMobileOpen(true)} />
        <DesktopTopBar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
        <MobileBottomNav />
      </div>
    </div>
  );
}

export { BrandMark };
