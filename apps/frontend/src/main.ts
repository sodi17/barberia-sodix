import './assets/main.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import router from './router';

// Redirigir llamadas relativas /api/* hacia VITE_API_URL y adjuntar tenant (x-barberia-slug)
const apiBaseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const originalFetch = window.fetch.bind(window);
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  if (typeof input === 'string' && input.startsWith('/api')) {
    const pathMatch = window.location.pathname.match(/^\/b\/([a-z0-9-]+)/i);
    const redirectParam = new URLSearchParams(window.location.search).get('redirect') || '';
    const redirectMatch = redirectParam.match(/^\/b\/([a-z0-9-]+)/i);
    const slug = (pathMatch?.[1] || redirectMatch?.[1] || 'sodix').toLowerCase();
    const headers = new Headers(init?.headers || {});
    if (!headers.has('x-barberia-slug')) {
      headers.set('x-barberia-slug', slug);
    }
    const targetUrl = apiBaseUrl ? `${apiBaseUrl}${input}` : input;
    return originalFetch(targetUrl, {
      ...(apiBaseUrl ? { credentials: 'include' as RequestCredentials } : {}),
      ...init,
      headers,
    });
  }
  return originalFetch(input, init);
};

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount('#app');
