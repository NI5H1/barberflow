import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    target: 'esnext',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        appointments: resolve(__dirname, 'appointments.html'),
        barberos: resolve(__dirname, 'barberos.html'),
        clients: resolve(__dirname, 'clients.html'),
        services: resolve(__dirname, 'services.html'),
        calendar: resolve(__dirname, 'calendar.html'),
        reports: resolve(__dirname, 'reports.html'),
        settings: resolve(__dirname, 'settings.html'),
        login: resolve(__dirname, 'login.html'),
        'forgot-password': resolve(__dirname, 'forgot-password.html'),
        'reset-password': resolve(__dirname, 'reset-password.html'),
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
  root: '.',
  publicDir: 'assets',
});