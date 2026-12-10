import type { ReactNode } from 'react';
import { today } from './api.ts';
import { AppShell, type Tab } from './components/AppShell.tsx';
import { defaultMode, type PomodoroMode } from './content/focus.ts';
import { lessons } from './content/lessons.ts';
import { FeedbackProvider } from './feedback.tsx';
import { go, useRoute, type Route } from './router.ts';
import { Energy, Quiz, Techniques, Tools } from './screens/Checks.tsx';
import { Distractions } from './screens/Distractions.tsx';
import { Focus } from './screens/Focus.tsx';
import { Goals } from './screens/Goals.tsx';
import { Home } from './screens/Home.tsx';
import { Learn, LessonScreen } from './screens/Learn.tsx';
import { WeekScreen } from './screens/Week.tsx';
import { Log } from './screens/Log.tsx';
import { Login } from './screens/Login.tsx';
import { Onboarding } from './screens/Onboarding.tsx';
import { Plan, PLAN_AHEAD } from './screens/Plan.tsx';
import { Profile } from './screens/Profile.tsx';
import { Progress } from './screens/Progress.tsx';
import { Report } from './screens/Report.tsx';
import { SessionProvider, useSession } from './session.tsx';
import { TimerProvider } from './timer.tsx';
import { useApi } from './useApi.ts';

interface Screen {
  kicker: string;
  title: string;
  tab: Tab;
  back?: string;
  body: ReactNode;
}

function useScreen(route: Route): Screen {
  const { t, p, user, role } = useSession();
  const name = user?.name || '';
  const date = route.param && /^\d{4}-\d{2}-\d{2}$/.test(route.param) && route.param <= today() ? route.param : today();
  switch (route.name) {
    case 'plan': {
      const param = route.param ?? '';
      // Unlike the log, a plan can be made for the days ahead.
      const day = /^\d{4}-\d{2}-\d{2}$/.test(param) && param <= today(PLAN_AHEAD) ? param : today(1);
      return { kicker: 'Planner', title: p(['Din ka plan', 'Day plan']), tab: 'log', body: <Plan date={day} onDate={(d) => go(`plan/${d}`)} /> };
    }
    case 'log':
      return { kicker: 'Module 1 + 2', title: p(['Time Log', 'Time log']), tab: 'log', body: <Log date={date} onDate={(d) => go(`log/${d}`)} /> };
    case 'report':
      return { kicker: 'Auto report', title: p(['Aapka din', 'Your day']), tab: 'log', body: <Report date={date} onDate={(d) => go(`report/${d}`)} /> };
    case 'progress':
      return { kicker: 'Auto report', title: p(['Hafte ki progress', 'Weekly progress']), tab: 'log', body: <Progress date={date} onDate={(d) => go(`progress/${d}`)} /> };
    case 'focus':
      return { kicker: 'Module 4', title: 'Focus', tab: 'focus', body: <Focus /> };
    case 'distract':
      return { kicker: 'Module 4', title: p(['Distractions', 'Distractions']), tab: 'focus', back: 'focus', body: <Distractions /> };
    case 'learn':
      return { kicker: p(['5 modules', '5 modules']), title: p(['Seekho', 'Learn']), tab: 'learn', body: <Learn /> };
    case 'lesson': {
      const i = Math.min(Math.max(Number(route.param) || 0, 0), 4);
      return { kicker: `Module ${i + 1}`, title: p(lessons(role)[i].title), tab: 'learn', back: 'learn', body: <LessonScreen key={i} index={i} /> };
    }
    case 'tools':
      return { kicker: p(['Saari exercises', 'All exercises']), title: 'Toolbox', tab: 'tools', body: <Tools /> };
    case 'goals':
      return { kicker: 'Module 3', title: 'SMART Goals', tab: 'tools', back: 'tools', body: <Goals /> };
    case 'week':
      return { kicker: 'Planner', title: p(['Weekly Schedule', 'Weekly schedule']), tab: 'tools', back: 'tools', body: <WeekScreen /> };
    case 'quiz':
      return { kicker: 'Module 5', title: p(['Taal-matol check', 'Procrastination check']), tab: 'tools', back: 'tools', body: <Quiz /> };
    case 'energy':
      return { kicker: 'Module 2', title: p(['4 Energies', 'Four energies']), tab: 'tools', back: 'tools', body: <Energy /> };
    case 'tech':
      return { kicker: 'Module 4 + 5', title: 'Techniques', tab: 'tools', back: 'tools', body: <Techniques /> };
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

function LoggedIn() {
  const { role } = useSession();
  const settings = useApi<{ settings: { pomodoroMode: PomodoroMode | null } }>('/settings');
  return (
    <TimerProvider defaultMode={settings.data?.settings.pomodoroMode ?? defaultMode(role)}>
      <Routed />
    </TimerProvider>
  );
}

function Gate() {
  const { ready, user, offline, reconnect, t } = useSession();
  if (!ready) return <div className="center-page muted">{t('loading')}</div>;
  if (offline) {
    return (
      <div className="center-page">
        <div className="stack" style={{ maxWidth: 320 }}>
          <h1 style={{ fontSize: 32 }}>Samay</h1>
          <div role="alert">{t('errNetwork')}</div>
          <button type="button" className="btn btn-dark btn-lg" onClick={reconnect}>{t('retry')}</button>
        </div>
      </div>
    );
  }
  if (!user) return <Login />;
  if (!user.onboarded) return <Onboarding />;
  return <LoggedIn key={user.id} />;
}

export function App() {
  return (
    <SessionProvider>
      <FeedbackProvider>
        <Gate />
      </FeedbackProvider>
    </SessionProvider>
  );
}
