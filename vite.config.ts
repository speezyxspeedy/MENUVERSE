import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const VIRTUAL_FIREBASE_CONFIG_ID = 'virtual:firebase-config';
const RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID = '\0' + VIRTUAL_FIREBASE_CONFIG_ID;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Loads local firebase-applet-config.json when present (kept out of git),
      // and falls back to VITE_FIREBASE_* env vars for clean GitHub clones/CI.
      {
        name: 'virtual-firebase-config',
        resolveId(id: string) {
          if (id === VIRTUAL_FIREBASE_CONFIG_ID) {
            return RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID;
          }
          return null;
        },
        load(id: string) {
          if (id !== RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID) {
            return null;
          }
          const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
          if (fs.existsSync(configPath)) {
            const raw = fs.readFileSync(configPath, 'utf-8');
            return `export default ${raw.trim()};`;
          }
          const fallback = {
            projectId: process.env.VITE_FIREBASE_PROJECT_ID || '',
            appId: process.env.VITE_FIREBASE_APP_ID || '',
            apiKey: process.env.VITE_FIREBASE_API_KEY || '',
            authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
            firestoreDatabaseId: process.env.VITE_FIREBASE_DATABASE_ID || '',
            storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
            messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
            measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID || '',
            oAuthClientId: process.env.VITE_FIREBASE_OAUTH_CLIENT_ID || '',
            recaptchaSiteKey: process.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY || '',
          };
          return `export default ${JSON.stringify(fallback)};`;
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
