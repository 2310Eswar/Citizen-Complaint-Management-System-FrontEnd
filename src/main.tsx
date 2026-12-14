import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import { getEnabledMockGroups } from './api/mockConfig';
import App from './App';
import './i18n';
import { ensureLocaleLoaded, readSavedLanguage } from './i18n';
import './index.css';

async function prepareApp(): Promise<void> {
  await ensureLocaleLoaded(readSavedLanguage());
  if (getEnabledMockGroups().size === 0) return;
  try {
    const { worker } = await import('./mocks/browser');
    await worker.start({
      onUnhandledRequest: 'bypass',
      quiet: true,
    });
  } catch {
    // Non-fatal if Service Worker is blocked in restricted environments
  }
}

void prepareApp().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
