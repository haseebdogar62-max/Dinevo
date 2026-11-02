'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ChevronRight,
  Languages,
  Menu as MenuIcon,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from 'lucide-react';
import type { Intent, ModuleName } from '@cafeos/design-tokens';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { usePresence } from '../hooks/usePresence';
import { useTheme, type ThemeChoice } from '../theme/ThemeProvider';
import { IconButton } from './Button';

/* -------------------------------------------------------------- Sidebar */

export interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
  href: string;
  module: ModuleName;
  badge?: string | number;
}

export interface SidebarProps {
  brand: ReactNode;
  /** Compact brand shown when the sidebar is collapsed. */
  brandCompact?: ReactNode;
  items: readonly NavItem[];
  activeKey: string;
  collapsed: boolean;
  onToggle: () => void;
  footer?: ReactNode;
  /** Mobile drawer state (below 1024 px the sidebar is an overlay drawer). */
  open: boolean;
  onClose: () => void;
}

export function Sidebar({
  brand,
  brandCompact,
  items,
  activeKey,
  collapsed,
  onToggle,
  footer,
  open,
  onClose,
}: SidebarProps) {
  const { t, Link } = useTheme();
  return (
    <>
      <div
        className="cos-drawer-scrim"
        data-open={open || undefined}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="cos-sidebar"
        data-collapsed={collapsed || undefined}
        data-open={open || undefined}
      >
        <div className="cos-sidebar__head">
          <div className="cos-sidebar__brand">
            {collapsed && brandCompact ? brandCompact : brand}
          </div>
          <IconButton
            className="cos-sidebar__close"
            intent="cancel"
            icon={<X size={20} />}
            label={t.closeMenu}
            onClick={onClose}
          />
        </div>
        <nav className="cos-nav" aria-label={t.mainNavigation}>
          <ul>
            {items.map((item) => {
              const active = item.key === activeKey;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="cos-nav__item"
                    data-module={item.module}
                    data-active={active || undefined}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={onClose}
                  >
                    <span className="cos-chip" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="cos-nav__label">{item.label}</span>
                    {item.badge !== undefined ? (
                      <span className="cos-nav__badge">{item.badge}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="cos-sidebar__foot">
          {footer}
          <IconButton
            className="cos-sidebar__collapse"
            intent="dashboard"
            icon={
              collapsed ? (
                <PanelLeftOpen size={20} className="cos-flip" />
              ) : (
                <PanelLeftClose size={20} className="cos-flip" />
              )
            }
            label={collapsed ? t.expandSidebar : t.collapseSidebar}
            onClick={onToggle}
          />
        </div>
      </aside>
    </>
  );
}

/* -------------------------------------------------------------- AppShell */

export interface AppShellProps {
  sidebar: Omit<SidebarProps, 'collapsed' | 'onToggle' | 'open' | 'onClose'>;
  /** Right-hand (end) content of the top bar: toggles, notifications, user menu. */
  topbarEnd?: ReactNode;
  /** Start content of the top bar, after the menu button (usually the page title or tenant name). */
  topbarStart?: ReactNode;
  children: ReactNode;
}

const COLLAPSE_KEY = 'cafeos.sidebar.collapsed';

export function AppShell({ sidebar, topbarStart, topbarEnd, children }: AppShellProps) {
  const { t } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      /* storage can be blocked; the default is fine */
    }
  }, []);
  const toggle = useCallback(() => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !c;
    });
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <div className="cos-shell" data-collapsed={collapsed || undefined}>
      <a className="cos-skip" href="#main">
        {t.skipToContent}
      </a>
      <Sidebar
        {...sidebar}
        collapsed={collapsed}
        onToggle={toggle}
        open={drawer}
        onClose={() => setDrawer(false)}
      />
      <div className="cos-shell__main">
        <header className="cos-topbar">
          <IconButton
            className="cos-topbar__menu"
            intent="dashboard"
            icon={<MenuIcon size={22} />}
            label={t.openMenu}
            onClick={() => setDrawer(true)}
          />
          <div className="cos-topbar__start">{topbarStart}</div>
          <div className="cos-topbar__end">{topbarEnd}</div>
        </header>
        <main id="main" className="cos-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- PageHeader */

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumbs?: ReactNode;
  module?: ModuleName;
}

export function PageHeader({ title, description, actions, breadcrumbs, module }: PageHeaderProps) {
  return (
    <div className="cos-pagehead" data-module={module}>
      {breadcrumbs}
      <div className="cos-pagehead__row">
        <div className="cos-pagehead__text">
          <h1 className="cos-pagehead__title">{title}</h1>
          {description ? <p className="cos-pagehead__desc">{description}</p> : null}
        </div>
        {actions ? <div className="cos-pagehead__actions">{actions}</div> : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- Breadcrumbs */

export function Breadcrumbs({ items }: { items: ReadonlyArray<{ label: string; href?: string }> }) {
  const { t, Link } = useTheme();
  return (
    <nav className="cos-crumbs" aria-label={t.breadcrumb}>
      <ol>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`}>
              {item.href && !last ? (
                <Link href={item.href}>{item.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
              {!last ? (
                <ChevronRight className="cos-flip cos-crumbs__sep" size={14} aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ----------------------------------------------------------------- Tabs */

export interface TabsProps {
  tabs: ReadonlyArray<{ key: string; label: string; icon?: ReactNode; badge?: string | number }>;
  value: string;
  onChange: (key: string) => void;
  ariaLabel: string;
  idPrefix?: string;
}

export function Tabs({ tabs, value, onChange, ariaLabel, idPrefix }: TabsProps) {
  const auto = useId();
  const prefix = idPrefix ?? auto;
  const { dir } = useTheme();
  const list = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState({ x: 0, w: 0 });

  const measure = useCallback(() => {
    const el = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !list.current) return;
    const rtl = dir === 'rtl';
    const x = rtl ? el.offsetLeft - list.current.offsetWidth + el.offsetWidth : el.offsetLeft;
    setInd({ x, w: el.offsetWidth });
  }, [dir]);
  useLayoutEffect(measure, [measure, value, tabs.length]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = tabs.findIndex((t) => t.key === value);
    const rtl = dir === 'rtl';
    let next = idx;
    if (e.key === 'ArrowRight') next = rtl ? idx - 1 : idx + 1;
    else if (e.key === 'ArrowLeft') next = rtl ? idx + 1 : idx - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    if (target) {
      onChange(target.key);
      list.current
        ?.querySelector<HTMLElement>(`#${CSS.escape(`${prefix}-tab-${target.key}`)}`)
        ?.focus();
    }
  };

  return (
    // The tabs inside are the focusable elements (roving tabindex); the list itself is not.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      className="cos-tabs"
      role="tablist"
      aria-label={ariaLabel}
      ref={list}
      onKeyDown={onKey}
      dir={dir}
    >
      {tabs.map((tab) => {
        const on = tab.key === value;
        return (
          <button
            key={tab.key}
            id={`${prefix}-tab-${tab.key}`}
            role="tab"
            type="button"
            className="cos-tab"
            aria-selected={on}
            aria-controls={`${prefix}-panel-${tab.key}`}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(tab.key)}
          >
            {tab.icon ? <span aria-hidden="true">{tab.icon}</span> : null}
            {tab.label}
            {tab.badge !== undefined ? <span className="cos-tab__badge">{tab.badge}</span> : null}
          </button>
        );
      })}
      <span
        className="cos-tabs__ind"
        aria-hidden="true"
        style={{ transform: `translateX(${ind.x}px)`, inlineSize: ind.w }}
      />
    </div>
  );
}

export function TabPanel({
  idPrefix,
  tabKey,
  active,
  children,
}: {
  idPrefix: string;
  tabKey: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${tabKey}`}
      aria-labelledby={`${idPrefix}-tab-${tabKey}`}
      hidden={!active}
      tabIndex={0}
      className="cos-tabpanel"
    >
      {active ? children : null}
    </div>
  );
}

/* ----------------------------------------------------------------- Menu */

export interface MenuItemDef {
  key: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  intent?: Extract<Intent, 'delete' | 'cancel'>;
}

export interface MenuProps {
  /** Trigger content, usually an avatar and name. */
  trigger: ReactNode;
  triggerLabel: string;
  items: readonly MenuItemDef[];
  align?: 'start' | 'end';
}

export function Menu({ trigger, triggerLabel, items, align = 'end' }: MenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { mounted, state } = usePresence(open, 150);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.focus();
  }, [open, active]);

  const choose = (i: number) => {
    const it = items[i];
    setOpen(false);
    btn.current?.focus();
    it?.onSelect();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + items.length) % items.length);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      btn.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="cos-menu" ref={root}>
      <button
        ref={btn}
        type="button"
        className="cos-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        aria-label={triggerLabel}
        onClick={() => {
          setActive(0);
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setActive(0);
            setOpen(true);
          }
        }}
      >
        {trigger}
      </button>
      {mounted ? (
        // Focus lives on the menu items (roving tabindex); the container only forwards arrow keys.
        // eslint-disable-next-line jsx-a11y/interactive-supports-focus
        <div
          id={`${id}-menu`}
          role="menu"
          className="cos-menu__list"
          data-state={state}
          data-align={align}
          onKeyDown={onKey}
        >
          {items.map((it, i) => (
            <button
              key={it.key}
              type="button"
              role="menuitem"
              data-idx={i}
              data-danger={it.intent === 'delete' || undefined}
              tabIndex={i === active ? 0 : -1}
              className="cos-menu__item"
              onClick={() => choose(i)}
            >
              {it.icon ? <span aria-hidden="true">{it.icon}</span> : null}
              {it.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- Toggles */

export function ThemeToggle() {
  const { theme, setTheme, t } = useTheme();
  const compact = useMediaQuery('(max-width: 639px)');
  const opts: Array<{ key: ThemeChoice; label: string; icon: ReactNode }> = [
    { key: 'light', label: t.light, icon: <Sun size={18} /> },
    { key: 'dark', label: t.dark, icon: <Moon size={18} /> },
    { key: 'system', label: t.system, icon: <Monitor size={18} /> },
  ];
  if (compact) {
    // Phones: one button that cycles light, dark, system, so the top bar keeps room for the title.
    const i = Math.max(
      0,
      opts.findIndex((o) => o.key === theme),
    );
    const current = opts[i]!;
    const next = opts[(i + 1) % opts.length]!;
    return (
      <IconButton
        intent="dashboard"
        variant="solid"
        icon={current.icon}
        label={`${t.theme}: ${current.label}`}
        onClick={() => setTheme(next.key)}
      />
    );
  }
  return (
    <div className="cos-segment" role="radiogroup" aria-label={t.theme}>
      {opts.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={theme === o.key}
          aria-label={o.label}
          title={o.label}
          className="cos-segment__btn"
          onClick={() => setTheme(o.key)}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

export function LanguageToggle() {
  const { locale, setLocale, t } = useTheme();
  const next = locale === 'en' ? 'ur' : 'en';
  return (
    <button
      type="button"
      className="cos-langtoggle"
      onClick={() => setLocale(next)}
      aria-label={`${t.language}: ${next === 'ur' ? 'اردو' : 'English'}`}
      lang={next}
    >
      <Languages size={18} aria-hidden="true" />
      <span>{next === 'ur' ? 'اردو' : 'English'}</span>
    </button>
  );
}
