import { useEffect, useState, type ChangeEvent } from 'react';
import { backupDue, canShareBackup, downloadBackup, keepStorage, lastBackup, readBackup, restoreBackup, shareBackup } from '../backup.ts';
import { toastAfterReload, useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';

/** Pick a backup file and replace this device's data with it. */
export function RestoreButton({ confirmFirst }: { confirmFirst: boolean }) {
  const { p } = useSession();
  const { confirm } = useFeedback();
  const [error, setError] = useState('');

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const data = readBackup(await file.text());
      if (!data) { setError(p(['Yeh Samay ki backup file nahi hai.', 'This isn’t a Samay backup file.'])); return; }
      if (confirmFirst && !(await confirm({
        title: p(['Backup se data wapas laayein?', 'Restore from this backup?']),
        body: p(['Is phone ka abhi ka data backup wale data se badal jayega.', 'The data on this device will be replaced by the backup.']),
        confirmLabel: p(['Haan, restore', 'Restore'])
      }))) return;
      restoreBackup(data);
      toastAfterReload(p(['Data wapas aa gaya', 'Your data is restored']));
      window.location.hash = '/home';
      window.location.reload();
    } catch {
      setError(p(['Restore nahi hua. Dobara try karo.', 'Couldn’t restore. Please try again.']));
    }
  };

  return (
    <div className="stack-sm">
      <label className="btn">
        {p(['Backup file se data wapas lao', 'Restore from a backup file'])}
        <input type="file" className="sr-only" accept=".json,.txt,application/json,text/plain" onChange={(e) => void pick(e)} />
      </label>
      {error && <div role="alert" className="error">{error}</div>}
    </div>
  );
}

/** Profile section: storage protection status, backup and restore. */
export function DataCard() {
  const { p, lang } = useSession();
  const { toast } = useFeedback();
  const [protectedData, setProtected] = useState<boolean | null>(null);
  const [last, setLast] = useState(lastBackup);
  const [error, setError] = useState('');

  useEffect(() => { void keepStorage().then(setProtected); }, []);

  const run = async (action: () => void | Promise<void>) => {
    setError('');
    try { await action(); setLast(lastBackup()); toast(p(['Backup file ban gayi', 'Backup file created'])); }
    catch (err) {
      if ((err as Error).name !== 'AbortError') setError(p(['Backup nahi bana. Dobara try karo.', 'Couldn’t make the backup. Please try again.']));
    }
  };

  return (
    <section className="card stack-sm" aria-labelledby="mydata">
      <h2 id="mydata" className="h2">{p(['Aapka data', 'Your data'])}</h2>
      <div className="muted">{p(['Data isi phone mein save hota hai aur bina internet ke chalta hai.', 'Your data is saved on this phone and works without internet.'])}</div>
      {protectedData !== null && (
        <div className="small bold" style={{ color: protectedData ? 'var(--green)' : 'var(--orange-ink)' }}>
          {protectedData
            ? p(['✓ Surakshit: phone jagah khaali karne ke liye ise apne aap nahi mitayega.', '✓ Protected: the phone won’t clear it on its own to free space.'])
            : p(['Poori suraksha ke liye app ko home screen par install karo aur dobara kholo.', 'For full protection, install the app to your home screen and open it again.'])}
        </div>
      )}
      <div className="small">
        <b>{p(['Zaroori:', 'Important:'])}</b> {p(['App hatane, browser ka data saaf karne ya phone badalne par data sirf backup file se wapas aayega. File ko Drive ya kahin aur sambhal kar rakho.', 'If you remove the app, clear browser data or change phones, only a backup file can bring your data back. Keep it in Drive or somewhere safe.'])}
      </div>
      <button type="button" className="btn btn-dark" onClick={() => void run(downloadBackup)}>{p(['Backup file save karo', 'Save a backup file'])}</button>
      {canShareBackup() && (
        <button type="button" className="btn" onClick={() => void run(shareBackup)}>{p(['Drive / WhatsApp par bhejo', 'Send to Drive / WhatsApp'])}</button>
      )}
      <RestoreButton confirmFirst />
      <div className="muted small">
        {p(['Aakhri backup:', 'Last backup:'])} {last ? new Date(last).toLocaleString(lang === 'en' ? 'en-IN' : 'hi-Latn-IN', { dateStyle: 'medium', timeStyle: 'short' }) : p(['abhi tak nahi', 'never'])}
      </div>
      {error && <div role="alert" className="error">{error}</div>}
    </section>
  );
}

/** Home reminder when there is data and no backup for a week. */
export function BackupReminder() {
  const { p } = useSession();
  if (!backupDue()) return null;
  return (
    <a href="#/profile" className="card" style={{ background: 'var(--yellow-soft)', borderColor: 'var(--yellow)', color: 'var(--ink)', textDecoration: 'none' }}>
      <span className="bold" style={{ display: 'block' }}>{p(['Data ka backup le lo', 'Back up your data'])}</span>
      <span className="small">{p(['Ek hafte se backup nahi hua. Yahan tap karo.', 'No backup in over a week. Tap here.'])}</span>
    </a>
  );
}
