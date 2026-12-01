import { useState, type FormEvent } from 'react';
import { RestoreButton } from '../components/DataSafety.tsx';
import { LangToggle } from '../components/LangToggle.tsx';
import { RolePicker } from '../components/RolePicker.tsx';
import { useSession } from '../session.tsx';

export function nameFromEmail(email: string): string {
  const raw = email.split('@')[0].split(/[._\-+0-9]/)[0] ?? '';
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '';
}

export function Onboarding() {
  const { user, t, updateMe } = useSession();
  const [name, setName] = useState(() => user?.name || nameFromEmail(user?.email ?? ''));
  const [role, setRole] = useState<'student' | 'pro'>(user?.role ?? 'student');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await updateMe({ name: name.trim(), role, onboarded: true });
      window.location.hash = '/home';
    } catch {
      setError(t('saveFailed'));
    } finally { setBusy(false); }
  };

  return (
    <div className="phone">
      <main className="app-main" style={{ padding: '28px 24px' }}>
        <form className="stack" style={{ gap: 20 }} onSubmit={submit}>
          <div className="stack-sm">
            <h1 style={{ fontSize: 30 }}>{t('welcome')}</h1>
            <div className="muted" style={{ fontSize: 15 }}>{t('onboardSub')}</div>
          </div>
          <label className="field">
            {t('nameLabel')}
            <input className="input input-strong" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="stack-sm">
            <div className="bold">{t('iAm')}</div>
            <RolePicker value={role} onChange={setRole} />
          </div>
          <div className="stack-sm">
            <div className="bold">{t('langLabel')}</div>
            <LangToggle block />
          </div>
          <div className="muted">{t('roleNote')}</div>
          {error && <div role="alert" className="error">{error}</div>}
          <button className="btn btn-dark btn-lg" disabled={busy}>{t('continue')}</button>
          {/* New phone or reinstalled app: bring the old data back instead of starting over. */}
          {__LOCAL__ && <RestoreButton confirmFirst={false} />}
        </form>
      </main>
    </div>
  );
}
