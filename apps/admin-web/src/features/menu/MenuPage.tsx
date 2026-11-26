import { useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { Lock, Plus, Soup } from 'lucide-react';
import { Button, EmptyState, GlassCard, Skeleton, TabPanel, Tabs, useMessages } from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { useRestaurant } from '../restaurants/RestaurantContext';
import { useCategories } from './api';
import { CategoriesPanel } from './CategoriesPanel';
import { menuMessages } from './messages';
import { ProductsPanel } from './ProductsPanel';

type Tab = 'products' | 'categories';

export function MenuPage() {
  const t = useMessages(menuMessages);
  const errorText = useErrorText();
  const { membership, can } = useRestaurant();
  const restaurantId = membership.restaurant.id;
  const canManage = can('menu.manage');
  const categories = useCategories(restaurantId);
  const [tab, setTab] = useState<Tab>('products');
  const [productDialog, setProductDialog] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);
  const categoryList = categories.data ?? [];

  const addNew = () => {
    if (!canManage) return;
    if (tab === 'categories' || categoryList.length === 0) {
      setTab('categories');
      setCategoryDialog(true);
    } else {
      setProductDialog(true);
    }
  };
  // Ctrl+N works in the desktop app; browsers keep Ctrl+N for "new window", so Alt+N is offered too.
  useHotkeys('mod+n, alt+n', addNew, {
    preventDefault: true,
    enabled: canManage && !productDialog && !categoryDialog,
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
            <span className="dv-brand-text">{t.title}</span>
          </h1>
          <p className="mt-2 max-w-2xl text-ink-muted">{t.subtitle}</p>
        </div>
        {canManage ? (
          <Button variant="add" onClick={addNew} title="Ctrl+N / Alt+N">
            <Plus className="size-4" aria-hidden />
            {tab === 'categories' || categoryList.length === 0 ? t.addCategory : t.addProduct}
          </Button>
        ) : null}
      </div>

      {!canManage ? (
        <p
          className="mt-4 inline-flex items-center gap-2 rounded-md bg-accent-orange/10 px-3 py-2 text-sm font-medium text-accent-orange"
          role="status"
        >
          <Lock className="size-4" aria-hidden />
          {t.readOnly}
        </p>
      ) : null}

      <div className="mt-6">
        {categories.isError ? (
          <GlassCard>
            <EmptyState
              icon={<Soup className="size-7" aria-hidden />}
              title={t.loadFailed}
              text={errorText(categories.error)}
              action={
                <Button variant="add" onClick={() => void categories.refetch()}>
                  {t.retry}
                </Button>
              }
            />
          </GlassCard>
        ) : categories.isPending ? (
          <GlassCard className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </GlassCard>
        ) : (
          <Tabs
            label={t.tabs}
            value={tab}
            onValueChange={setTab}
            tabs={[
              { value: 'products', label: t.products },
              { value: 'categories', label: t.categories, count: categoryList.length },
            ]}
          >
            <TabPanel value="products" className="mt-5 outline-none">
              <ProductsPanel
                restaurantId={restaurantId}
                currency={membership.restaurant.currency}
                categories={categoryList}
                canManage={canManage}
                dialogOpen={productDialog}
                setDialogOpen={setProductDialog}
              />
            </TabPanel>
            <TabPanel value="categories" className="mt-5 outline-none">
              <CategoriesPanel
                restaurantId={restaurantId}
                categories={categoryList}
                canManage={canManage}
                dialogOpen={categoryDialog}
                setDialogOpen={setCategoryDialog}
              />
            </TabPanel>
          </Tabs>
        )}
      </div>
    </div>
  );
}
