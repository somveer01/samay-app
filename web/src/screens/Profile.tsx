import { useState } from 'react';
import { InstallButton } from '../components/InstallButton.tsx';
import { LangToggle } from '../components/LangToggle.tsx';
import { useSession } from '../session.tsx';

export function Profile() {
  const { user, t, p, updateMe, logout } = useSession();
  const [name, setName] = useState(user?.name ?? '');
  const [error, setError] = useState('');
  if (!user) return null;
  const display = user.name || user.email || 'Samay';

  const save = async (patch: Parameters<typeof updateMe>[0]) => {
    setError('');
    try { await updateMe(patch); } catch { setError(t('saveFailed')); }
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="card row" style={{ gap: 14, padding: 16, borderRadius: 18 }}>
        <div className="avatar" aria-hidden="true" style={{ width: 60, height: 60, borderRadius: 30, fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{display.charAt(0)}</div>
        <div className="grow">
          <div className="bold" style={{ fontSize: 17 }}>{display}</div>
          <div className="muted" style={{ overflowWrap: 'anywhere' }}>{user.email}</div>
          <span className="tag" style={{ background: 'var(--yellow)', marginTop: 4 }}>{user.role === 'pro' ? t('pro') : t('student')}</span>
        </div>
      </div>

      <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); void save({ name: name.trim() }); }}>
        <label className="field">
          {t('nameLabel')}
          <input className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {name.trim() !== user.name && <button className="btn">{t('saveName')}</button>}
      </form>

      <div className="stack-sm">
        <div className="bold">{t('roleLabel')}</div>
        <div className="chip-row" role="group" aria-label={t('roleLabel')}>
          {(['student', 'pro'] as const).map((r) => (
            <button key={r} type="button" className="chip" style={{ minHeight: 48 }} aria-pressed={user.role === r} onClick={() => user.role !== r && void save({ role: r })}>
              {r === 'pro' ? t('pro') : t('student')}
            </button>
          ))}
        </div>
        <div className="muted small">{t('roleChangeNote')}</div>
      </div>

      <div className="stack-sm">
        <div className="bold">{t('langLabel')}</div>
        <LangToggle block />
      </div>

      <InstallButton />
      {error && <div role="alert" className="error">{error}</div>}
      {__LOCAL__
        ? <div className="muted small">{p(['Aapka data sirf isi device ke browser mein save hota hai. Browser ka data saaf karne ya app hatane par yeh mit sakta hai.', 'Your data is saved only in this device’s browser. Clearing browser data or removing the app can erase it.'])}</div>
        : <button type="button" className="btn btn-danger" onClick={() => void logout()}>{t('logout')}</button>}
    </div>
  );
}
