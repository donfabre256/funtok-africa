import { defineConfig } from '@lovable.dev/vite-tanstack-config';
import legacy from '@vitejs/plugin-legacy';
import { apkCompatibilityPlugin } from './scripts/apk-vite-plugin.mjs';

// Dedicated local SPA build: the normal website keeps its modern CSS/SSR pipeline.
export default defineConfig({
  nitro: false,
  plugins: [legacy({ targets: ['Chrome >= 51'], modernPolyfills: false,
    additionalLegacyPolyfills: ['core-js/stable', 'regenerator-runtime/runtime', 'fast-text-encoding', 'web-streams-polyfill', 'abortcontroller-polyfill/dist/polyfill-patch-fetch'],
  }), apkCompatibilityPlugin()],
  vite: { define: { 'import.meta.env.VITE_NATIVE_BUILD': JSON.stringify('true') }, build: { minify: 'terser', cssMinify: false } },
  tanstackStart: { server: { entry: 'server' }, spa: { enabled: true, prerender: { outputPath: '/_shell' } } },
});
