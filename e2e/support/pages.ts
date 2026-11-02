import type { AppName } from './ui';

export interface PageDef {
  app: AppName;
  name: string;
  path: string;
  auth: boolean;
  /** Something that exists only once real content has rendered. */
  ready: string;
}

/** Every screen of the three apps, used by the visual matrix, accessibility scan and button audit. */
export const PAGES: PageDef[] = [
  { app: 'admin', name: 'login', path: '/login', auth: false, ready: 'form' },
  { app: 'admin', name: 'forgot-password', path: '/forgot-password', auth: false, ready: 'form' },
  { app: 'admin', name: 'accept-invite', path: '/accept-invite', auth: false, ready: 'form' },
  {
    app: 'admin',
    name: 'dashboard',
    path: '/',
    auth: true,
    ready: '.cos-stat__value:not(.cos-stat__value--empty)',
  },
  { app: 'admin', name: 'branches', path: '/branches', auth: true, ready: 'table' },
  {
    app: 'admin',
    name: 'branches-add-dialog',
    path: '/branches?new=1',
    auth: true,
    ready: '[role=dialog]',
  },
  { app: 'admin', name: 'staff', path: '/staff', auth: true, ready: 'table' },
  {
    app: 'admin',
    name: 'staff-invite-dialog',
    path: '/staff?new=1',
    auth: true,
    ready: '[role=dialog]',
  },
  { app: 'admin', name: 'roles', path: '/roles', auth: true, ready: 'fieldset' },
  { app: 'admin', name: 'audit', path: '/audit', auth: true, ready: 'table' },
  { app: 'admin', name: 'settings', path: '/settings', auth: true, ready: 'form input' },
  { app: 'admin', name: 'account', path: '/account', auth: true, ready: '[role=tablist]' },
  { app: 'super', name: 'login', path: '/login', auth: false, ready: 'form' },
  {
    app: 'super',
    name: 'overview',
    path: '/',
    auth: true,
    ready: '.cos-stat__value:not(.cos-stat__value--empty)',
  },
  { app: 'super', name: 'tenants', path: '/tenants', auth: true, ready: 'table' },
  {
    app: 'super',
    name: 'tenants-add-dialog',
    path: '/tenants?new=1',
    auth: true,
    ready: '[role=dialog]',
  },
  { app: 'super', name: 'audit', path: '/audit', auth: true, ready: 'table' },
  { app: 'super', name: 'account', path: '/account', auth: true, ready: '[role=tablist]' },
  { app: 'customer', name: 'home', path: '/', auth: false, ready: '.cos-hero' },
  { app: 'customer', name: 'login', path: '/login', auth: false, ready: 'form' },
  { app: 'customer', name: 'register', path: '/register', auth: false, ready: 'form' },
  {
    app: 'customer',
    name: 'forgot-password',
    path: '/forgot-password',
    auth: false,
    ready: 'form',
  },
  { app: 'customer', name: 'account', path: '/account', auth: true, ready: '[role=tablist]' },
];

export const VIEWPORTS = {
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
  tablet: { width: 820, height: 1180, isMobile: false, hasTouch: true },
  desktop: { width: 1366, height: 900, isMobile: false, hasTouch: false },
} as const;
export type ViewportName = keyof typeof VIEWPORTS;
