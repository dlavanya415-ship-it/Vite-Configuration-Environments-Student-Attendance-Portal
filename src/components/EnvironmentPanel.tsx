import {appEnv} from '@config/env';

interface EnvironmentPanelProps {
  seedMs: number;
  lastQueryMs: number;
  recordCount: number;
}

const PATH_ALIASES = [
  {alias: '@/*', target: './src/*', purpose: 'Application source modules'},
  {alias: '@config/*', target: './src/config/*', purpose: 'Validated Vite env bindings'},
  {alias: '@data/*', target: './src/data/*', purpose: 'Indexed 55,000-record attendance store'},
  {alias: '@types/*', target: './src/types/*', purpose: 'Shared TypeScript domain interfaces'},
] as const;

const BUILD_SETTINGS = [
  {setting: 'Compile Target', value: appEnv.buildTarget},
  {setting: 'Minifier', value: 'esbuild'},
  {setting: 'Source Maps', value: String(appEnv.sourcemapMode)},
  {setting: 'Assets Inline Limit', value: '4,096 bytes'},
  {setting: 'Output Naming', value: 'assets/[ext]/[name]-[hash].[ext]'},
  {setting: 'Vendor Chunks', value: 'vendor-react · vendor-react-dom'},
] as const;

const SECURITY_CHECKS = [
  {
    control: 'Client Env Secret Guard',
    detail: 'Build-time validation in vite.config.ts blocks secret-named VITE_* keys.',
  },
  {
    control: 'Query Input Sanitization',
    detail: `Strips C0/C1, zero-width, and bidi control chars and enforces ${appEnv.maxQueryLength}-char cap.`,
  },
  {
    control: 'CSV Formula Neutralization',
    detail: 'Prefixes spreadsheet-active leading characters (=, +, -, @, tab, CR) on export.',
  },
  {
    control: 'Safe Error Boundary',
    detail: 'Suppresses raw error details in production builds while logging cleanly in dev.',
  },
] as const;

export function EnvironmentPanel({
  seedMs,
  lastQueryMs,
  recordCount,
}: EnvironmentPanelProps) {
  const seedPct = Math.min(100, (seedMs / appEnv.seedBudgetMs) * 100);
  const queryPct = Math.min(100, (lastQueryMs / appEnv.queryBudgetMs) * 100);
  const seedWithinBudget = seedMs <= appEnv.seedBudgetMs;
  const queryWithinBudget = lastQueryMs <= appEnv.queryBudgetMs;

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Build Configuration
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Mode-aware Vite compile settings loaded via <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">loadEnv</code> and
            bound in <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">src/config/env.ts</code>.
          </p>
        </div>
        <div className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
          Mode: <span className="font-semibold text-slate-900">{appEnv.mode}</span> · Target: {appEnv.buildTarget}
        </div>
      </div>

      <section aria-labelledby="timing-budgets-heading">
        <h2
          id="timing-budgets-heading"
          className="text-base font-semibold text-slate-900 mb-4"
        >
          Measured Timing Budgets
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-700">
                Dataset Seed &amp; Index ({recordCount.toLocaleString()} records)
              </span>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  seedWithinBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {seedWithinBudget ? 'Within budget' : 'Over budget'}
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-3xl font-semibold text-slate-900">
                {seedMs.toFixed(2)} ms
              </span>
              <span className="text-xs text-slate-500">
                / {appEnv.seedBudgetMs} ms budget
              </span>
            </div>
            <div className="mt-4 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  seedWithinBudget ? 'bg-[#1E3A5F]' : 'bg-[#DC2626]'
                }`}
                style={{width: `${Math.max(2, seedPct)}%`}}
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-700">
                Latest Filter, Sort &amp; Page Query
              </span>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  queryWithinBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {queryWithinBudget ? 'Within budget' : 'Over budget'}
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-3xl font-semibold text-slate-900">
                {lastQueryMs.toFixed(2)} ms
              </span>
              <span className="text-xs text-slate-500">
                / {appEnv.queryBudgetMs} ms budget
              </span>
            </div>
            <div className="mt-4 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  queryWithinBudget ? 'bg-[#1E3A5F]' : 'bg-[#DC2626]'
                }`}
                style={{width: `${Math.max(2, queryPct)}%`}}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section aria-labelledby="env-vars-heading">
          <h2
            id="env-vars-heading"
            className="text-base font-semibold text-slate-900 mb-3"
          >
            Resolved Client Environment
          </h2>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Binding</th>
                  <th className="py-2.5 px-4 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">mode</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900">
                    {appEnv.mode}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">apiBaseUrl</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 truncate max-w-[260px]">
                    {appEnv.apiBaseUrl}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">datasetSize</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {appEnv.datasetSize.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">pageSize</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {appEnv.pageSize}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">maxQueryLength</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {appEnv.maxQueryLength}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">seedBudgetMs</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {appEnv.seedBudgetMs} ms
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-slate-600">queryBudgetMs</td>
                  <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {appEnv.queryBudgetMs} ms
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="build-opt-heading">
          <h2
            id="build-opt-heading"
            className="text-base font-semibold text-slate-900 mb-3"
          >
            Production Bundle Settings
          </h2>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Option</th>
                  <th className="py-2.5 px-4 text-right">Configuration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {BUILD_SETTINGS.map((item) => (
                  <tr key={item.setting}>
                    <td className="py-2.5 px-4 text-slate-600">{item.setting}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-900">
                      {item.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section aria-labelledby="aliases-heading">
          <h2
            id="aliases-heading"
            className="text-base font-semibold text-slate-900 mb-3"
          >
            Path Alias Matrix
          </h2>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Alias</th>
                  <th className="py-2.5 px-4">Target</th>
                  <th className="py-2.5 px-4 hidden sm:table-cell">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PATH_ALIASES.map((item) => (
                  <tr key={item.alias}>
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-[#1E3A5F]">
                      {item.alias}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                      {item.target}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 hidden sm:table-cell">
                      {item.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="security-heading">
          <h2
            id="security-heading"
            className="text-base font-semibold text-slate-900 mb-3"
          >
            Security Controls
          </h2>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {SECURITY_CHECKS.map((item) => (
              <div key={item.control} className="p-4">
                <h3 className="text-sm font-medium text-slate-900">
                  {item.control}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
