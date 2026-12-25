# Student Attendance Portal

A production-ready React, TypeScript, and Vite application demonstrating mode-aware compile environments, shared path aliases, optimized vendor chunking, and a deterministic indexed store managing **55,000** student attendance records with strict input sanitization and timing budgets.

## Quickstart

Run typechecking, Vitest edge-case and timing-budget tests, a mode-specific Vite build, and the local preview server in one command:

```bash
chmod +x run.sh
./run.sh production    # or: staging | development
```

Individual npm scripts:

```bash
npm run dev            # Dev server on port 3000
npm run lint           # TypeScript strict check (tsc --noEmit)
npm test               # Vitest unit, edge-case & timing-budget suite
npm run build:dev      # Development bundle (sourcemaps: true)
npm run build:staging  # Staging bundle (sourcemaps: hidden)
npm run build:prod     # Production bundle (sourcemaps: false)
npm run preview        # Serve built dist/ bundle locally
```

---

## 1. Mode-Aware Compile Environments

`vite.config.ts` loads only `VITE_`-prefixed public variables via `loadEnv(mode, process.cwd(), 'VITE_')`, rejects secret-like keys at build time, and injects compile-time metadata (`__APP_BUILD_MODE__`, `__APP_BUILD_TARGET__`, `__APP_SOURCEMAP_MODE__`). `src/config/env.ts` parses, validates, clamps, and freezes every runtime binding.

| Variable | `.env.development` | `.env.staging` | `.env.production` |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | `https://staging-api.attendance.edu/v1` | `https://api.attendance.edu/v1` |
| `VITE_DATASET_SIZE` | `55000` | `55000` | `55000` |
| `VITE_PAGE_SIZE` | `25` | `25` | `25` |
| `VITE_MAX_QUERY_LENGTH` | `64` | `64` | `64` |
| `VITE_SEED_BUDGET_MS` | `1500` | `1200` | `1000` |
| `VITE_QUERY_BUDGET_MS` | `80` | `60` | `50` |
| `VITE_ENABLE_SOURCEMAPS` | `true` | `hidden` | `false` |

---

## 2. Path Aliases

Configured identically in `vite.config.ts`, `tsconfig.json`, and `vitest.config.ts`:

| Alias | Target | Purpose |
| --- | --- | --- |
| `@/*` | `./src/*` | Application source modules |
| `@config/*` | `./src/config/*` | Validated mode-aware environment bindings |
| `@data/*` | `./src/data/*` | Deterministic 55,000-record attendance store |
| `@types/*` | `./src/types/*` | Shared TypeScript domain interfaces |

> **TypeScript note (`TS6137`)**: TypeScript treats the `@types/*` prefix as reserved for DefinitelyTyped declaration packages (`node_modules/@types/*`), emitting `TS6137` on direct `import type ... from '@types/attendance'` statements. The alias remains mapped identically in all three config files while application modules import type files via `@/types/attendance` so `tsc --noEmit` exits cleanly with zero errors.

---

## 3. Production Build Optimization

Configured in `vite.config.ts`:

- **Target & Minifier**: `target: 'es2022'`, `minify: 'esbuild'`
- **Mode-Gated Sourcemaps**: `true` (development), `'hidden'` (staging), `false` (production)
- **Inline Asset Limit**: `assetsInlineLimit: 4096`
- **Hashed Output Filenames**: `assets/js/[name]-[hash].js`, `assets/[ext]/[name]-[hash].[ext]`
- **Manual Vendor Chunk Splitting**: separates `vendor-react` and `vendor-react-dom` from the application bundle

Measured `dist/` output (Vite 8, `mode=production` vs `mode=staging`):

| Chunk / Asset | Production Size (gzip) | Staging Source Map |
| --- | --- | --- |
| `dist/index.html` | 1.59 kB (0.62 kB) | — |
| `dist/assets/css/index-*.css` | 21.00 kB (5.08 kB) | — |
| `dist/assets/js/rolldown-runtime-*.js` | 0.59 kB (0.35 kB) | — |
| `dist/assets/js/vendor-react-*.js` | 26.36 kB (8.76 kB) | 94.72 kB (`.map`) |
| `dist/assets/js/index-*.js` | 68.42 kB (15.34 kB) | 158.66 kB (`.map`) |
| `dist/assets/js/vendor-react-dom-*.js` | 401.31 kB (122.14 kB) | 1,798.30 kB (`.map`) |

---

## 4. Measured Timings (55,000 Records)

Measured in Node 22 (`npx tsx`) using `performance.now()` with deterministic seed `20261225`. After initial benchmarking flagged unfiltered full-dataset sorting (`94.34 ms`), a pre-sorted `sortedByDateDesc` index was added at seed time.

| Operation | Matched Rows | Before Optimization | After Optimization | Prod Budget |
| --- | ---: | ---: | ---: | ---: |
| Seed & index 55,000 records (`seedMs`) | 55,000 | 188.76 ms | **133.77 ms** | 1,000 ms |
| Unfiltered page 1 (`date desc`) | 55,000 | 94.34 ms | **0.19 ms** | 50 ms |
| Unfiltered deep page 2,200 (`date desc`) | 55,000 | 64.60 ms | **0.06 ms** | 50 ms |
| Status bucket (`Late`, page 1) | 4,890 | — | **3.07 ms** | 50 ms |
| Date range (`2026-09-10`–`2026-09-25`) | 8,253 | 8.71 ms | **8.97 ms** | 50 ms |
| Dept + Status + Sort (`CS` + `Absent`) | 455 | 15.58 ms | **13.88 ms** | 50 ms |
| Sanitized text search (`"  CS-101\x00\t "`) | 1,362 | 24.85 ms | **18.20 ms** | 50 ms |

Vitest suite (`src/__tests__/attendanceStore.test.ts`): **13 passed in 226 ms** against the production budgets (`1,000 ms` seed / `50 ms` query).

---

## 5. Design Notes

- **Deterministic Seeding**: A Mulberry32 PRNG seeds 55,000 attendance records across a 2,200-student roster, 8 academic departments, 40 courses, and 80 weekday sessions (Sep–Dec 2026). Identical seeds yield identical datasets across dev, staging, prod, and CI.
- **Layered Indexing**:
  - `searchIndex: string[]` stores pre-lowercased concatenation of ID, name, email, department, and course code to eliminate per-query string allocation.
  - `dateKeys: Int32Array` packs `YYYYMMDD` integers for cache-friendly range checks and numeric comparisons.
  - `statusBuckets` and `deptBuckets` narrow candidate scans to the smallest matching index array before evaluating remaining predicates.
  - `sortedByDateDesc` provides O(pageSize) slicing for default unfiltered pagination.
- **O(1) Live Updates**: Updating a student's status via the detail drawer updates overall counts, department aggregates, and status buckets in place without re-scanning 55,000 records.
- **Defensive Clamping**: Non-finite/negative page numbers, out-of-range page sizes, and inverted date ranges are normalized safely rather than throwing or returning corrupted slices.
- **CI Pipeline**: `.github/workflows/ci.yml` runs on every `push` with npm caching enabled, verifying `npm run lint`, `npm test`, `npm run build:staging`, and `npm run build:prod`.

---

## 6. Security Check

| Control | Implementation | Verification |
| --- | --- | --- |
| No secrets in `VITE_*` client env | Build-time `assertNoSecretsInClientEnv()` in `vite.config.ts` throws on `SECRET`, `PRIVATE_KEY`, `PASSWORD`, `ACCESS_TOKEN`, `API_KEY`, `DATABASE_URL`, or `DB_PASS` keys. Runtime helper `findForbiddenClientEnvKeys()` exported for tests. | Unit-tested in `attendanceStore.test.ts`; verified clean `.env.*` files. |
| URL protocol allowlist | `resolveAppEnv()` rejects non-`http:`/`https:` `VITE_API_BASE_URL` values (e.g., `javascript:` URIs) and falls back safely. | Unit-tested in `attendanceStore.test.ts`. |
| Query & note sanitization | `sanitizeQuery()` and `sanitizeNotes()` strip C0/C1 control chars (`\u0000-\u001F`, `\u007F-\u009F`), zero-width spaces, BOM, and Unicode bidi overrides, collapse whitespace, coerce non-string inputs safely, and enforce `maxQueryLength`. | Unit-tested and surfaced transparently in the Records UI. |
| CSV formula neutralization | `escapeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, and `\r` with `'` and RFC-4180 escapes double quotes before download. | Unit-tested with `=CMD`, `+SUM`, `-2+3`, and `@IMPORTXML` payloads. |
| Mode-gated sourcemaps | `.js.map` files are disabled in `production` (`false`), emitted as `'hidden'` in `staging` (uploadable to error trackers without linking in bundles), and enabled in `development`. | Verified via `ls dist/assets/js` after staging & prod builds. |
| Safe error handling | `ErrorBoundary` suppresses raw error messages in production mode while preserving debug logs in development/staging. No `dangerouslySetInnerHTML`, `eval`, or `window.alert` usage. | Code review and clean TypeScript strict build. |

---

## 7. Trade-offs Report

| Decision | Benefit | Trade-off / Mitigation |
| --- | --- | --- |
| In-memory deterministic PRNG store vs. backend SQL API | Zero network latency, instant local reproduction, deterministic CI timing assertions. | Initial client memory footprint (~15–20 MB for 55k records) and ~134 ms startup seed. Mitigated by lazy singleton initialization and compact `Int32Array` date keys; real deployments should paginate server-side behind `appEnv.apiBaseUrl`. |
| Pre-sorted `sortedByDateDesc` index | Reduces unfiltered pagination from `94.34 ms` to `0.19 ms` (page 1) and `0.06 ms` (deep page). | Adds ~440 kB integer index array in memory and slight seed cost; non-default sorts on large filtered sets still run `Array.prototype.sort` on the matched subset (`< 20 ms` typical). |
| Bucketed linear scan vs. inverted trigram/prefix index | Simple, predictable memory footprint and fast seeding (`134 ms`). | Full-text substring queries scan candidate strings linearly (`~18 ms`). Acceptable under the `50 ms` budget for 55k rows; larger datasets (500k+) warrant a Web Worker or server search engine. |
| `esbuild` minifier vs. `terser` | Sub-second builds (`~0.8 s` prod) with strong dead-code elimination. | Slightly less aggressive micro-mangling than Terser (~1–3% larger gzip), a worthwhile trade for fast CI feedback. |
| Manual `vendor-react` / `vendor-react-dom` chunks | Framework updates are cached independently from the `15.1 kB` gzip application chunk across releases. | Slightly more initial HTTP requests (mitigated by HTTP/2 multiplexing). |
| Hidden sourcemaps in staging, disabled in prod | Enables symbolicated staging stack traces without exposing source files publicly in production. | Requires CI artifact upload of `.map` files if production symbolication is later desired. |
