import type { ReactNode } from 'react';
import { AppShell, type Tab } from './components/AppShell.tsx';
import { today } from './api.ts';
import { go, useRoute, type Route } from './router.ts';
import { Home } from './screens/Home.tsx';
import { Log } from './screens/Log.tsx';
import { Login } from './screens/Login.tsx';
import { Report } from './screens/Report.tsx';
import { Onboarding } from './screens/Onboarding.tsx';
import { Profile } from './screens/Profile.tsx';
import { SessionProvider, useSession } from './session.tsx';

interface Screen {
  kicker: string;
  title: string;
  tab: Tab;
  back?: string;
  body: ReactNode;
}

function useScreen(route: Route): Screen {
  const { t, p, user } = useSession();
  const name = user?.name || '';
  const date = route.param && /^\d{4}-\d{2}-\d{2}$/.test(route.param) && route.param <= today() ? route.param : today();
  switch (route.name) {
    case 'log':
      return { kicker: 'Module 1 + 2', title: p(['Time Log', 'Time log']), tab: 'log', body: <Log date={date} onDate={(d) => go(`log/${d}`)} /> };
    case 'report':
      return { kicker: 'Auto report', title: p(['Aapka din', 'Your day']), tab: 'log', body: <Report date={date} onDate={(d) => go(`report/${d}`)} /> };
    case 'profile':
      return { kicker: t('account'), title: t('profile'), tab: 'home', back: 'home', body: <Profile /> };
    default:
      return {
        kicker: name ? p(['Namaste, ', 'Hello, ']) + name : 'Samay',
        title: p(['Aaj ka plan', 'Today’s plan']),
        tab: 'home',
        body: <Home />
      };
  }
}

function Routed() {
  const route = useRoute();
  const screen = useScreen(route);
  return (
    <AppShell kicker={screen.kicker} title={screen.title} tab={screen.tab} back={screen.back}>
      {screen.body}
    </AppShell>
  );
}

function Gate() {
  const { ready, user, t } = useSession();
  if (!ready) return <div className="center-page muted">{t('loading')}</div>;
  if (!user) return <Login />;
  if (!user.onboarded) return <Onboarding />;
  return <Routed />;
}

export function App() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  );
}
