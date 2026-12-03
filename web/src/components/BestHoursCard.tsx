import { today } from '../api.ts';
import { rangeName } from '../../../server/src/slots.ts';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

/** Home hero: the user's peak hours from the last 7 days of logs (Eat the Frog). */
export function BestHoursCard() {
  const { p, role } = useSession();
  const { data } = useApi<{ best: [number, number] | null }>(`/report/best?date=${today()}&days=7`);
  if (!data) return <div className="card-yellow" style={{ minHeight: 132 }} aria-hidden="true" />;

  if (!data.best) {
    return (
      <div className="card-yellow stack-sm">
        <div className="small bold">{p(['APNA PRODUCTIVE TIME JAANO', 'FIND YOUR PRODUCTIVE HOURS'])}</div>
        <div>{p(['Aaj ke ghante log karo, Energy aur Productivity ke saath. App batayega aap kab sabse achha kaam karte ho.', 'Log today’s hours with energy and productivity. The app will show when you work best.'])}</div>
        <a className="btn btn-dark" href="#/log" style={{ alignSelf: 'flex-start' }}>{p(['Log shuru karo', 'Start logging'])}</a>
      </div>
    );
  }
  return (
    <div className="card-yellow">
      <div className="small bold">{role === 'pro' ? p(['DEEP WORK KA SABSE ACHHA TIME', 'YOUR BEST DEEP-WORK HOURS']) : p(['PADHAI KA SABSE ACHHA TIME', 'YOUR BEST STUDY HOURS'])}</div>
      <div style={{ fontFamily: 'var(--display)', fontSize: 24, fontWeight: 700 }}>{rangeName(...data.best)}</div>
      <div style={{ fontSize: 13 }}>{p(['Eat the Frog: sabse mushkil task isi time karo. (Pichhle 7 din ke log se)', 'Eat the Frog: do your hardest task in this window. (From your last 7 days)'])}</div>
      <a className="btn btn-dark" href="#/focus" style={{ marginTop: 10 }}>{p(['Focus shuru karo', 'Start focus'])}</a>
    </div>
  );
}
