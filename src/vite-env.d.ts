/// <reference types="vite/client" />

declare const __APP_BUILD_MODE__: string;
declare const __APP_BUILD_TARGET__: string;
declare const __APP_SOURCEMAP_MODE__: string;

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DATASET_SIZE?: string;
  readonly VITE_PAGE_SIZE?: string;
  readonly VITE_MAX_QUERY_LENGTH?: string;
  readonly VITE_SEED_BUDGET_MS?: string;
  readonly VITE_QUERY_BUDGET_MS?: string;
  readonly VITE_ENABLE_SOURCEMAPS?: string;
  readonly MODE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
