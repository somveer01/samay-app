import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, type User } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { LangToggle } from '../components/LangToggle.tsx';
import { useSession } from '../session.tsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Login() {
  const { t, lang, setUser } = useSession();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const explain = (err: unknown) => {
    if (!(err instanceof ApiError)) return t('errNetwork');
    const d = err.data;
    switch (d.error) {
      case 'invalid_email': return t('errInvalidEmail');
      case 'wrong_code': return d.attemptsLeft ? t('errWrongCode', { n: Number(d.attemptsLeft) }) : t('errWrongCode', { n: '?' });
      case 'expired':
      case 'no_code': return t('errExpired');
      case 'too_many': return t('errTooMany');
      case 'too_soon': return t('errTooSoon', { s: Number(d.retryAfter) });
      case 'mail_failed': return t('errMail');
      default: return t('errNetwork');
    }
  };

  const sendCode = async () => {
    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) { setError(t('errInvalidEmail')); return; }
    setBusy(true); setError('');
    try {
      const r = await api<{ ok: true; devCode?: string }>('/auth/request-otp', 'POST', { email: clean, lang });
      setDevCode(r.devCode ?? null);
      setCode('');
      setStep('code');
      setCooldown(60);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(explain(err));
      if (err instanceof ApiError && err.data.error === 'too_soon') { setStep('code'); setCooldown(Number(err.data.retryAfter)); }
    } finally { setBusy(false); }
  };

  const verify = async (value = code) => {
    if (!/^\d{6}$/.test(value)) { setError(t('errWrongCode', { n: '?' })); return; }
    setBusy(true); setError('');
    try {
      const r = await api<{ user: User }>('/auth/verify-otp', 'POST', { email: email.trim(), code: value, lang });
      setUser(r.user);
    } catch (err) {
      setError(explain(err));
    } finally { setBusy(false); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 'email') void sendCode();
    else void verify();
  };

  return (
    <div className="phone">
      <main className="app-main" style={{ padding: '20px 24px 28px' }}>
        <form className="stack" style={{ gap: 22 }} onSubmit={submit} noValidate>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><LangToggle /></div>
          <div className="stack-sm" style={{ paddingTop: 16 }}>
            <div style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--yellow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="clock" size={34} />
            </div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 44, fontWeight: 700, lineHeight: 1 }}>Samay</div>
            <div style={{ fontSize: 16, color: 'var(--muted)' }}>{t('loginTag')}</div>
          </div>

          {step === 'email' ? (
            <div className="stack">
              <h1 style={{ fontSize: 22 }}>{t('loginTitle')}</h1>
              <label className="field">
                {t('emailLabel')}
                <input
                  className="input input-strong" type="email" inputMode="email" autoComplete="email" autoFocus
                  placeholder={t('emailPh')} value={email} aria-invalid={!!error}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                />
              </label>
              {error && <div role="alert" className="error">{error}</div>}
              <button className="btn btn-dark btn-lg" disabled={busy}>{busy ? t('sending') : t('sendCode')}</button>
            </div>
          ) : (
            <div className="stack">
              <h1 style={{ fontSize: 22 }}>{t('codeTitle')}</h1>
              <div className="muted" style={{ overflowWrap: 'anywhere' }}>{t('codeSent', { email: email.trim() })}</div>
              {devCode && (
                <div className="card" style={{ background: 'var(--yellow-soft)', borderColor: 'var(--yellow)' }}>
                  <div className="small">{t('demoCode')}</div>
                  <div className="row" style={{ marginTop: 4 }}>
                    <span className="grow" style={{ fontFamily: 'var(--display)', fontSize: 26, fontWeight: 700, letterSpacing: 4 }}>{devCode}</span>
                    <button type="button" className="btn" onClick={() => { setCode(devCode); void verify(devCode); }}>{t('useCode')}</button>
                  </div>
                </div>
              )}
              <label className="field">
                {t('codeLabel')}
                <input
                  ref={codeRef} className="input input-strong" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={code} aria-invalid={!!error} style={{ fontSize: 22, letterSpacing: 6, fontWeight: 700 }}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setCode(v); setError('');
                    if (v.length === 6) void verify(v);
                  }}
                />
              </label>
              {error && <div role="alert" className="error">{error}</div>}
              <button className="btn btn-dark btn-lg" disabled={busy || code.length !== 6}>{busy ? t('verifying') : t('verify')}</button>
              <div className="spread">
                <button type="button" className="link-btn" onClick={() => { setStep('email'); setError(''); setDevCode(null); }}>{t('changeEmail')}</button>
                {cooldown > 0
                  ? <span className="muted">{t('resendIn', { s: cooldown })}</span>
                  : <button type="button" className="link-btn" onClick={() => void sendCode()} disabled={busy}>{t('resend')}</button>}
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
