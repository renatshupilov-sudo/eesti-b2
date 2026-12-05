/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages serves the site from https://<user>.github.io/eesti-b2/,
// so every asset URL must start with /eesti-b2/. BASE_PATH lets a future
// host (custom domain, Netlify, own server) override it without code changes.
const base = process.env.BASE_PATH ?? '/eesti-b2/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  preview: { port: 4173 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    css: false,
  },
});
