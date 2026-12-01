import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './theme.css';
import './components.css';
import { App } from './App.tsx';
import { keepStorage, noteFirstUse } from './backup.ts';

if (__LOCAL__) {
  noteFirstUse();
  void keepStorage();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
