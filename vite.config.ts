import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

const FORBIDDEN_CLIENT_ENV_PATTERNS = [
  /SECRET/i,
  /PRIVATE_KEY/i,
  /PASSWORD/i,
  /ACCESS_TOKEN/i,
  /API_KEY/i,
  /DATABASE_URL/i,
  /DB_PASS/i,
];

function assertNoSecretsInClientEnv(env: Record<string, string>): void {
  const flagged = Object.keys(env).filter((key) =>
    FORBIDDEN_CLIENT_ENV_PATTERNS.some((pattern) => pattern.test(key)),
  );
  if (flagged.length > 0) {
    throw new Error(
      `Security check failed: forbidden secret-like VITE_* variable(s) detected: ${flagged.join(', ')}`,
    );
  }
}

function resolveSourcemapMode(
  mode: string,
  rawSetting?: string,
): boolean | 'hidden' | 'inline' {
  const normalized = rawSetting?.trim().toLowerCase();
  if (normalized === 'hidden') return 'hidden';
  if (normalized === 'inline') return 'inline';
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;

  if (mode === 'production') return false;
  if (mode === 'staging') return 'hidden';
  return true;
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  assertNoSecretsInClientEnv(env);

  const sourcemap = resolveSourcemapMode(mode, env.VITE_ENABLE_SOURCEMAPS);

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    define: {
      __APP_BUILD_MODE__: JSON.stringify(mode),
      __APP_BUILD_TARGET__: JSON.stringify('es2022'),
      __APP_SOURCEMAP_MODE__: JSON.stringify(String(sourcemap)),
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
        '@config': path.resolve(import.meta.dirname, 'src/config'),
        '@data': path.resolve(import.meta.dirname, 'src/data'),
        '@types': path.resolve(import.meta.dirname, 'src/types'),
      },
    },
    build: {
      target: 'es2022',
      minify: 'esbuild',
      sourcemap,
      assetsInlineLimit: 4096,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/js/[name]-[hash].js',
          chunkFileNames: 'assets/js/[name]-[hash].js',
          assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
          manualChunks(id: string): string | undefined {
            if (!id.includes('node_modules')) {
              return undefined;
            }
            if (id.includes('/react-dom/') || id.includes('\\react-dom\\')) {
              return 'vendor-react-dom';
            }
            if (id.includes('/react/') || id.includes('\\react\\')) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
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
