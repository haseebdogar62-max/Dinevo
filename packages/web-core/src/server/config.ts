export type AppKind = 'admin' | 'super' | 'customer';

export interface BffConfig {
  app: AppKind;
  /** Base URL of the CafeOS API including the version prefix, e.g. http://127.0.0.1:4000/api/v1 */
  apiBaseUrl: string;
  /** Production uses Secure cookies and the __Host- prefix. */
  secure: boolean;
  /** First path segments the browser may reach through /api/cafeos. Everything else is a 404. */
  proxyAllow: readonly string[];
  /** Who may keep a session in this app. */
  access: 'platform-staff' | 'restaurant-member' | 'anyone';
  /** Where to send people after sign-in when no `next` was given. */
  home: string;
}

const API_DEFAULT = 'http://127.0.0.1:4000/api/v1';

export function bffConfig(app: AppKind, env: NodeJS.ProcessEnv = process.env): BffConfig {
  const apiBaseUrl = (env.CAFEOS_API_URL ?? API_DEFAULT).replace(/\/+$/, '');
  const secure = env.NODE_ENV === 'production';
  if (
    secure &&
    !/^https:\/\//.test(apiBaseUrl) &&
    !/^http:\/\/(127\.0\.0\.1|localhost|[a-z0-9-]+)(:\d+)?\//.test(`${apiBaseUrl}/`)
  ) {
    throw new Error('CAFEOS_API_URL must be a valid URL');
  }
  const common = ['me', 'auth'] as const;
  switch (app) {
    case 'super':
      return {
        app,
        apiBaseUrl,
        secure,
        proxyAllow: [...common, 'platform', 'audit-logs'],
        access: 'platform-staff',
        home: '/',
      };
    case 'admin':
      return {
        app,
        apiBaseUrl,
        secure,
        proxyAllow: [
          ...common,
          'tenant',
          'branches',
          'staff',
          'roles',
          'permissions',
          'audit-logs',
        ],
        access: 'restaurant-member',
        home: '/',
      };
    case 'customer':
      return { app, apiBaseUrl, secure, proxyAllow: [...common], access: 'anyone', home: '/' };
  }
}
