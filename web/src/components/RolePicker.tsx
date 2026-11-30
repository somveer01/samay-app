import { useSession } from '../session.tsx';
import { Icon } from './Icon.tsx';

export function RolePicker({ value, onChange }: { value: 'student' | 'pro'; onChange: (r: 'student' | 'pro') => void }) {
  const { t } = useSession();
  const cards = [
    { id: 'student' as const, title: t('student'), sub: t('studentSub') },
    { id: 'pro' as const, title: t('pro'), sub: t('proSub') }
  ];
  return (
    <div className="grid2" role="group" aria-label={t('iAm')}>
      {cards.map((c) => {
        const on = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(c.id)}
            style={{
              textAlign: 'left', minHeight: 132, borderRadius: 18, padding: 14, display: 'flex', flexDirection: 'column', gap: 8,
              border: `2px solid ${on ? 'var(--ink)' : '#ddd8cc'}`, background: on ? 'var(--yellow)' : 'var(--card)'
            }}
          >
            <Icon name={c.id} size={28} />
            <span className="bold" style={{ fontSize: 16 }}>{c.title}</span>
            <span className="small" style={{ color: '#4a463f' }}>{c.sub}</span>
          </button>
        );
      })}
    </div>
  );
}
