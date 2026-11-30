import { useEffect, useState } from 'react';

interface Health {
  mode: string;
  version: string;
}

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  useEffect(() => {
    fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);
  return (
    <main style={{ padding: 24 }}>
      <h1 style={{ fontSize: 44 }}>Samay</h1>
      <p>{health ? `Server v${health.version} · mode ${health.mode}` : 'Server se connect ho raha hai…'}</p>
    </main>
  );
}
