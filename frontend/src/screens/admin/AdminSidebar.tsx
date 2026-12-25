import { useRef } from 'react';
import * as Icons from 'lucide-react';
import { useApp, Screen } from '@/context/app-context';
import { Logo } from '@/components/Logo';
import { useAdminTheme } from '@/context/AdminThemeContext';

type NavItem = { label: string; icon: typeof Icons.Home; screen: Screen };

const MAIN: NavItem[] = [
  { label: 'Dashboard', icon: Icons.LayoutDashboard, screen: { name: 'admin-dashboard' } },
  { label: 'Ask AI', icon: Icons.Sparkles, screen: { name: 'assistant' } },
  { label: 'Bookings', icon: Icons.CalendarCheck, screen: { name: 'admin-bookings' } },
  { label: 'Customers', icon: Icons.Users, screen: { name: 'admin-customers' } },
  { label: 'Providers', icon: Icons.Wrench, screen: { name: 'admin-providers' } },
  { label: 'Services', icon: Icons.Tags, screen: { name: 'admin-services' } },
  { label: 'Coupons', icon: Icons.Ticket, screen: { name: 'admin-coupons' } as Screen },
  { label: 'Payouts', icon: Icons.Wallet, screen: { name: 'admin-payouts' } as Screen },
  { label: 'Refunds', icon: Icons.Undo, screen: { name: 'admin-refunds' } as Screen },
  { label: 'Disputes', icon: Icons.AlertTriangle, screen: { name: 'admin-disputes' } as Screen },
  { label: 'Notifications', icon: Icons.Bell, screen: { name: 'admin-notifications' } as Screen },
];

const ACCOUNT: NavItem[] = [
  { label: 'Profile', icon: Icons.UserCircle, screen: { name: 'admin-profile' } },
];

const AdminNavItem = ({ item, active }: { item: NavItem; active: boolean }) => {
  const { navigate } = useApp();
  const Icon = item.icon;
  return (
    <button
      onClick={() => navigate(item.screen)}
      aria-current={active ? 'page' : undefined}
      title={item.label}
      className="relative flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-300 md:w-full md:justify-center xl:justify-start xl:gap-3"
      style={{
        backgroundColor: active ? 'var(--admin-nav-active-bg)' : 'transparent',
        color: active ? 'white' : 'var(--admin-nav-text)',
      }}
    >
      <Icon size={18} strokeWidth={active ? 2.4 : 2} />
      <span className="flex-1 text-left md:sr-only xl:not-sr-only">{item.label}</span>
      {active && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-white xl:static" />}
    </button>
  );
};

export const AdminSidebar = () => {
  const { screen, logout } = useApp();
  const drawer = useRef<HTMLDialogElement>(null);
  const { theme, toggleTheme } = useAdminTheme();

  const isActive = (s: Screen) => screen.name === s.name;

  return (
    <div style={{ backgroundColor: 'var(--admin-nav-bg)', color: 'var(--admin-nav-text)' }} className="flex w-full shrink-0 flex-col border-b border-white/10 md:w-16 md:border-b-0 md:border-r xl:w-64">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2 md:flex-col xl:flex-row xl:px-5 xl:py-5">
        <button type="button" aria-label="Open navigation" aria-haspopup="dialog"
          className="grid size-11 place-items-center rounded-lg text-white md:hidden"
          onClick={() => drawer.current?.showModal()}>
          <Icons.Menu size={21} />
        </button>
        <dialog ref={drawer} aria-label="Admin menu" className="m-0 h-dvh max-h-dvh w-72 max-w-[90vw] overflow-y-auto p-3 backdrop:bg-slate-950/55"
          style={{ backgroundColor: 'var(--admin-nav-bg)' }}>
          <div className="mb-3 flex items-center justify-between pl-3 font-bold text-white">
            LuckySeva Admin
            <button type="button" aria-label="Close navigation" className="grid size-11 place-items-center" onClick={() => drawer.current?.close()}>
              <Icons.X size={19} />
            </button>
          </div>
          <nav aria-label="Admin navigation" className="grid gap-1" onClick={() => drawer.current?.close()}>
            {[...MAIN, ...ACCOUNT].map(item => <AdminNavItem key={item.label} item={item} active={isActive(item.screen)} />)}
          </nav>
        </dialog>
        <div className="mr-auto flex items-center gap-2 md:mr-0">
          <Logo size={38} />
          <div className="md:sr-only xl:not-sr-only">
            <p className="text-base font-bold text-white">LuckySeva</p>
            <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-emerald-400">
              Admin Console
            </p>
          </div>
        </div>
        <button
          onClick={toggleTheme}
          style={{ color: 'var(--admin-nav-text)' }}
          className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-300"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />}
        </button>
        <button type="button" aria-label="Logout" onClick={logout} className="grid size-11 place-items-center rounded-lg md:hidden">
          <Icons.LogOut size={18} />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="hidden gap-2 overflow-x-auto px-2 py-2 md:flex md:flex-1 md:flex-col md:overflow-x-hidden md:overflow-y-auto xl:gap-6 xl:px-3 xl:py-5">
        <div className="flex gap-1 md:block">
          <p className="hidden xl:block mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--admin-nav-text)', opacity: 0.6 }}>
            Main
          </p>
          {MAIN.map((item) => (
            <AdminNavItem key={item.label} item={item} active={isActive(item.screen)} />
          ))}
        </div>
        <div className="flex gap-1 md:block">
          <p className="hidden xl:block mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--admin-nav-text)', opacity: 0.6 }}>
            Account
          </p>
          {ACCOUNT.map((item) => (
            <AdminNavItem key={item.label} item={item} active={isActive(item.screen)} />
          ))}
        </div>
      </nav>

      <div className="hidden border-t border-white/10 p-2 md:block xl:p-4">
        <div className="mb-3 hidden items-center gap-3 rounded-xl p-3 xl:flex" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-xs font-bold text-white">
            @
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">@{'admin'}</p>
            <p className="truncate text-[10px]" style={{ color: 'var(--admin-nav-text)' }}>Administrator</p>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-400" title="Online" />
        </div>
        <button
          onClick={logout}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-emerald-300"
          style={{ color: 'var(--admin-nav-text)', borderColor: 'rgba(255,255,255,0.1)' }}
        >
          <Icons.LogOut size={16} aria-hidden="true" /> <span className="md:sr-only xl:not-sr-only">Logout</span>
        </button>
      </div>
    </div>
  );
};
