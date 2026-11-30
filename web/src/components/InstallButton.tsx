import { useEffect, useState } from 'react';
import { useSession } from '../session.tsx';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPrompt | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPrompt;
});

/** "Install app" on browsers that support it; a how-to hint elsewhere (iPhone Safari). */
export function InstallButton() {
  const { p } = useSession();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(deferred);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); deferred = e as InstallPrompt; setPrompt(deferred); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);

  if (standalone) return null;
  if (!prompt) {
    return (
      <div className="muted small">
        {p(['Phone par app ki tarah: browser menu mein "Add to Home screen" / "Install app" dabao.', 'Use it like an app: choose “Add to Home Screen” / “Install app” in your browser menu.'])}
      </div>
    );
  }
  return (
    <button type="button" className="btn btn-yellow" onClick={async () => {
      await prompt.prompt();
      await prompt.userChoice;
      deferred = null;
      setPrompt(null);
    }}>
      {p(['Phone par app install karo', 'Install the app on this device'])}
    </button>
  );
}
