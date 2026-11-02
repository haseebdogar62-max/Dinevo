/** Module boundary rules for the CafeOS API (modular monolith). */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies make modules impossible to reason about.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'module-only-via-index',
      severity: 'error',
      comment:
        'A module may only import another module through its public index.ts (facade), never its internals.',
      from: { path: '^services/api/src/modules/([^/]+)/' },
      to: {
        path: '^services/api/src/modules/[^/]+/.+',
        pathNot: ['^services/api/src/modules/$1/', '^services/api/src/modules/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'packages-do-not-import-apps-or-services',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^(apps|services)/' },
    },
    {
      name: 'database-package-is-standalone',
      severity: 'error',
      from: { path: '^database/' },
      to: { path: '^(apps|services|packages)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    exclude: { path: '(dist|generated|\\.next|coverage|storybook-static)/' },
  },
};
