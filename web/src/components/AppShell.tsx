import type { ReactNode } from 'react';
import { go } from '../router.ts';
import { useSession } from '../session.tsx';
import { clock, useTimer } from '../timer.tsx';
import { Icon, type IconName } from './Icon.tsx';

export type Tab = 'home' | 'learn' | 'log' | 'focus' | 'tools';

interface Props {
  kicker: string;
  title: string;
  tab: Tab;
  /** Route to return to; shows a back button instead of the avatar. */
  back?: string;
  children: ReactNode;
}

export function AppShell({ kicker, title, tab, back, children }: Props) {
  const { t, user } = useSession();
  const timer = useTimer();
  const tabs: { id: Tab; label: string; icon: IconName }[] = [
    { id: 'home', label: t('navHome'), icon: 'home' },
    { id: 'learn', label: t('navLearn'), icon: 'learn' },
    { id: 'log', label: t('navLog'), icon: 'log' },
    // While a Pomodoro runs, the Focus tab shows the time left on every screen.
    { id: 'focus', label: timer.running ? clock(timer.left) : t('navFocus'), icon: 'focus' },
    { id: 'tools', label: t('navTools'), icon: 'tools' }
  ];
  const initial = (user?.name || user?.email || '?').charAt(0);

  return (
    <div className="phone">
      <header className="app-header">
        {back !== undefined && (
          <button type="button" className="icon-btn" aria-label={t('back')} onClick={() => go(back)}>
            <Icon name="back" />
          </button>
        )}
        <div className="titles">
          <div className="kicker">{kicker}</div>
          <h1>{title}</h1>
        </div>
        {back === undefined && (
          <button type="button" className="avatar" aria-label={t('openProfile')} onClick={() => go('profile')}>{initial}</button>
        )}
      </header>
      <main className="app-main">{children}</main>
      <nav className="bottom-nav" aria-label="Main">
        {tabs.map((x) => (
          <a key={x.id} href={`#/${x.id}`} aria-current={x.id === tab ? 'page' : undefined}>
            <Icon name={x.icon} />
            <span>{x.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
