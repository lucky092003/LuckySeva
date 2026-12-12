import { useRef, useState, type FormEvent } from 'react';
import { Lock, User, Eye, EyeOff, ShieldCheck, LogOut, CheckCircle2 } from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { Button } from '@/components/ui';
import { useApp } from '@/context/app-context';
import { adminLoginErrorMessage, api, setApiToken } from '@/services/api';

export const AdminLoginScreen = () => {
  const { adminAuthed, setAdminAuthed, navigate } = useApp();

  if (adminAuthed) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4" style={{ backgroundColor: 'var(--admin-bg)' }}>
        <div className="w-full max-w-sm rounded-3xl p-8 text-center shadow-xl" style={{ backgroundColor: 'var(--admin-surface)', borderColor: 'var(--admin-border)', borderWidth: 1 }}>
          <div className="mb-4 flex justify-center">
            <Logo size={64} />
          </div>
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--admin-text)' }}>Admin signed in</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--admin-text-muted)' }}>You have full access to the LuckySeva platform.</p>
          <Button
            onClick={() => {
              setApiToken(null);
              setAdminAuthed(false);
              navigate({ name: 'admin-auth' });
            }}
            className="mt-6 w-full"
          >
            <LogOut size={18} /> Log out
          </Button>
          <button
            onClick={() => navigate({ name: 'admin-dashboard' })}
            className="mt-3 w-full text-center text-sm font-semibold text-emerald-600"
          >
            Continue to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <AdminLoginForm />;
};

const AdminLoginForm = () => {
  const { setAdminAuthed, navigate } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const loginInProgress = useRef(false);

  const canSubmit = username.trim() && password;

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || loginInProgress.current) return;
    loginInProgress.current = true;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.auth.verifyOtp({
        phone: username.trim(),
        code: password,
        role: 'admin',
      });
      setApiToken(res.access_token);
      setAdminAuthed(true);
      navigate({ name: 'admin-dashboard' });
    } catch (error) {
      setError(adminLoginErrorMessage(error));
    } finally {
      loginInProgress.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10" style={{ backgroundColor: 'var(--admin-bg)' }}>
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl shadow-2xl lg:grid-cols-2" style={{ backgroundColor: 'var(--admin-surface)' }}>
        {/* Brand panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-500 via-teal-600 to-teal-700 p-10 text-white lg:flex">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
          <div className="absolute -bottom-20 -left-10 h-72 w-72 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3">
            <Logo size={44} />
            <Wordmark className="text-white" />
          </div>
          <div className="relative space-y-3">
            <h1 className="text-3xl font-extrabold leading-tight">
              Run the entire platform from one console.
            </h1>
            <p className="text-sm text-white/80">
              Manage customers, providers, services and bookings with real-time insights.
            </p>
            <ul className="space-y-2 pt-2 text-sm text-white/90">
              {['Live revenue & booking analytics', 'Provider & customer management', 'End-to-end booking oversight'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-200" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-white/50">LuckySeva Admin Console v1.0.0</p>
        </div>

        {/* Form panel */}
        <div className="p-8 sm:p-10">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2">
              <Logo size={40} />
              <Wordmark />
            </div>
          </div>
          <h2 className="text-2xl font-extrabold" style={{ color: 'var(--admin-text)' }}>Admin Login</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--admin-text-muted)' }}>Restricted access · LuckySeva platform</p>

          <form className="mt-8 space-y-4" onSubmit={handleLogin}>
            <Field
              icon={<User size={18} />}
              id="admin-username"
              label="Username"
              autoComplete="username"
              value={username}
              onChange={(v) => setUsername(v)}
            />
            <Field
              icon={<Lock size={18} />}
              id="admin-password"
              label="Password"
              autoComplete="current-password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(v) => setPassword(v)}
              right={
                <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(!showPw)} className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200">
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              }
            />

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </p>
            )}

            <Button type="submit" disabled={!canSubmit || submitting} className="min-h-11 w-full">
              <ShieldCheck size={18} /> {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

const Field = ({
  id,
  icon,
  label,
  autoComplete,
  value,
  onChange,
  type = 'text',
  right,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  autoComplete: 'username' | 'current-password';
  value: string;
  onChange: (v: string) => void;
  type?: string;
  right?: React.ReactNode;
}) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--admin-text)' }}>
      {label}
    </label>
    <div className="flex items-center gap-3 rounded-xl border px-3 py-1 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100" style={{ borderColor: 'var(--admin-border)', backgroundColor: 'var(--admin-surface)' }}>
      <span aria-hidden="true" className="shrink-0" style={{ color: 'var(--admin-text-muted)' }}>{icon}</span>
      <input
        id={id}
        name={autoComplete === 'username' ? 'username' : 'password'}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-2.5 text-sm focus:outline-none"
        style={{ color: 'var(--admin-text)' }}
      />
      {right}
    </div>
  </div>
);
