import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import {
  BarChart3,
  Boxes,
  CookingPot,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingBag,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {
  AppShell,
  Breadcrumbs,
  useTheme,
  CafeOSLogo,
  CafeOSMark,
  EmptyState,
  LanguageToggle,
  Menu,
  PageHeader,
  TabPanel,
  Tabs,
  ThemeToggle,
  Button,
  type NavItem,
} from '../index';
import { Section } from './helpers';

const meta: Meta = { title: 'Components/Navigation', parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

const TEXT = {
  en: {
    dash: 'Dashboard',
    orders: 'Orders',
    menu: 'Menu',
    inventory: 'Inventory',
    staff: 'Staff',
    kitchen: 'Kitchen',
    reports: 'Reports',
    expenses: 'Expenses',
    settings: 'Settings',
    branch: 'Gulberg Branch',
    desc: 'Everything customers have ordered from this branch.',
    newOrder: 'New order',
    home: 'Home',
    overview: 'Overview',
    open: 'Open',
    closed: 'Closed',
    emptyTitle: 'No orders yet',
    emptyDesc: 'Orders show up here the moment a customer places one.',
    signOut: 'Sign out',
    account: 'Account menu',
    user: 'Ayesha',
    views: 'Order views',
  },
  ur: {
    dash: 'ڈیش بورڈ',
    orders: 'آرڈرز',
    menu: 'مینو',
    inventory: 'ذخیرہ',
    staff: 'عملہ',
    kitchen: 'باورچی خانہ',
    reports: 'رپورٹس',
    expenses: 'اخراجات',
    settings: 'ترتیبات',
    branch: 'گلبرگ برانچ',
    desc: 'اس برانچ سے گاہکوں کے تمام آرڈر یہاں دیکھیں۔',
    newOrder: 'نیا آرڈر',
    home: 'ہوم',
    overview: 'خلاصہ',
    open: 'کھلے',
    closed: 'بند',
    emptyTitle: 'ابھی کوئی آرڈر نہیں',
    emptyDesc: 'جیسے ہی کوئی گاہک آرڈر دے گا، وہ یہاں نظر آئے گا۔',
    signOut: 'سائن آؤٹ',
    account: 'اکاؤنٹ مینو',
    user: 'عائشہ',
    views: 'آرڈر کے منظر',
  },
} as const;

function useItems(): NavItem[] {
  const { locale } = useTheme();
  const t = TEXT[locale];
  return [
    {
      key: 'dashboard',
      label: t.dash,
      icon: <LayoutDashboard size={20} />,
      href: '#dashboard',
      module: 'dashboard',
    },
    {
      key: 'orders',
      label: t.orders,
      icon: <ShoppingBag size={20} />,
      href: '#orders',
      module: 'orders',
      badge: 4,
    },
    {
      key: 'menu',
      label: t.menu,
      icon: <UtensilsCrossed size={20} />,
      href: '#menu',
      module: 'menu',
    },
    {
      key: 'inventory',
      label: t.inventory,
      icon: <Boxes size={20} />,
      href: '#inventory',
      module: 'inventory',
    },
    { key: 'staff', label: t.staff, icon: <Users size={20} />, href: '#staff', module: 'staff' },
    {
      key: 'kitchen',
      label: t.kitchen,
      icon: <CookingPot size={20} />,
      href: '#kitchen',
      module: 'kitchen',
    },
    {
      key: 'reports',
      label: t.reports,
      icon: <BarChart3 size={20} />,
      href: '#reports',
      module: 'reports',
    },
    {
      key: 'expenses',
      label: t.expenses,
      icon: <Wallet size={20} />,
      href: '#expenses',
      module: 'expenses',
    },
    {
      key: 'settings',
      label: t.settings,
      icon: <Settings size={20} />,
      href: '#settings',
      module: 'settings',
    },
  ];
}

function Shell() {
  const [tab, setTab] = useState('overview');
  const { locale } = useTheme();
  const t = TEXT[locale];
  const items = useItems();
  return (
    <AppShell
      sidebar={{
        brand: <CafeOSLogo suffix={locale === 'ur' ? 'ایڈمن' : 'Admin'} />,
        brandCompact: <CafeOSMark size={40} />,
        items,
        activeKey: 'orders',
      }}
      topbarStart={t.branch}
      topbarEnd={
        <>
          <LanguageToggle />
          <ThemeToggle />
          <Menu
            triggerLabel={t.account}
            trigger={<strong>{t.user}</strong>}
            items={[{ key: 'out', label: t.signOut, icon: <LogOut size={18} />, onSelect: fn() }]}
          />
        </>
      }
    >
      <PageHeader
        title={t.orders}
        description={t.desc}
        module="orders"
        breadcrumbs={<Breadcrumbs items={[{ label: t.home, href: '#' }, { label: t.orders }]} />}
        actions={
          <Button intent="add" onClick={fn()}>
            {t.newOrder}
          </Button>
        }
      />
      <Tabs
        ariaLabel={t.views}
        idPrefix="o"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: t.overview },
          { key: 'open', label: t.open, badge: 4 },
          { key: 'closed', label: t.closed },
        ]}
      />
      <TabPanel idPrefix="o" tabKey={tab} active>
        <EmptyState illustration="orders" title={t.emptyTitle} description={t.emptyDesc} />
      </TabPanel>
    </AppShell>
  );
}

export const AdminShell: Story = { render: () => <Shell /> };

export const Pieces: Story = {
  render: () => (
    <Section title="Logo, toggles and menu">
      <div className="story-row">
        <CafeOSLogo suffix="Admin" />
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </Section>
  ),
};
