import './assets/main.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import router from './router';

// Redirigir llamadas relativas /api/* hacia VITE_API_URL cuando el frontend corre separado (ej. AWS Amplify)
const apiBaseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
if (apiBaseUrl) {
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/api')) {
      return originalFetch(`${apiBaseUrl}${input}`, {
        credentials: 'include',
        ...init,
      });
    }
    return originalFetch(input, init);
  };
}

const app = createApp(App);

app.use(createPinia());
app.use(router);

app.mount('#app');
