import { useSession } from '../session.tsx';

/** Hinglish / English switch. Saves to the account when logged in, else to this device. */
export function LangToggle({ block = false }: { block?: boolean }) {
  const { lang, user, setGuestLang, updateMe, t } = useSession();
  const pick = (l: 'hi' | 'en') => {
    if (l === lang) return;
    if (user) void updateMe({ lang: l });
    else setGuestLang(l);
  };
  return (
    <div className="seg" role="group" aria-label={t('langLabel')} style={block ? undefined : { display: 'inline-flex' }}>
      <button type="button" aria-pressed={lang === 'hi'} onClick={() => pick('hi')}>Hinglish</button>
      <button type="button" aria-pressed={lang === 'en'} onClick={() => pick('en')}>English</button>
    </div>
  );
}
