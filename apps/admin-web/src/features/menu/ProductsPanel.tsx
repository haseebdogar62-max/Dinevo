import { useEffect, useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Soup, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  Input,
  Select,
  Skeleton,
  Switch,
  toast,
  useMessages,
  usePreferences,
} from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { formatMoney } from '../../lib/format';
import {
  PAGE_SIZE,
  useDeleteProduct,
  useProducts,
  useToggleAvailability,
  type CategoryRow,
  type ProductRow,
} from './api';
import { menuMessages } from './messages';
import { ProductDialog } from './ProductDialog';

interface Props {
  restaurantId: string;
  currency: string;
  categories: CategoryRow[];
  canManage: boolean;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
}

const ALL = '__all__';
const column = createColumnHelper<ProductRow>();

export function ProductsPanel({
  restaurantId,
  currency,
  categories,
  canManage,
  dialogOpen,
  setDialogOpen,
}: Props) {
  const t = useMessages(menuMessages);
  const locale = usePreferences((s) => s.locale);
  const errorText = useErrorText();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(0);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const products = useProducts(restaurantId, { search, categoryId, page });
  const toggle = useToggleAvailability(restaurantId);
  const remove = useDeleteProduct(restaurantId);

  // Search 300 ms after the user stops typing, and go back to page 1.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(0);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  const localName = (name: string, nameUr: string | null | undefined) =>
    locale === 'ur' && nameUr ? nameUr : name;

  const columns = useMemo(
    () => [
      column.accessor('name', {
        header: () => t.colName,
        cell: ({ row }) => (
          <div>
            <p className="font-semibold">
              {localName(row.original.name, row.original.name_ur)}
              {row.original.is_featured ? (
                <span className="ms-2">
                  <Badge tone="violet">{t.featured}</Badge>
                </span>
              ) : null}
            </p>
            <p className="text-xs text-ink-muted" dir="ltr">
              {[row.original.sku, `${row.original.preparation_minutes} ${t.minutes}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        ),
      }),
      column.display({
        id: 'category',
        header: () => t.colCategory,
        cell: ({ row }) =>
          row.original.category
            ? localName(row.original.category.name, row.original.category.name_ur)
            : '—',
      }),
      column.accessor('price', {
        header: () => t.colPrice,
        cell: ({ getValue }) => (
          <span className="font-semibold tabular-nums">
            {formatMoney(getValue(), currency, locale)}
          </span>
        ),
      }),
      column.accessor('variantCount', {
        header: () => t.colSizes,
        cell: ({ getValue }) => <span className="tabular-nums">{getValue() || '—'}</span>,
      }),
      column.accessor('is_available', {
        header: () => t.colAvailable,
        cell: ({ row }) =>
          canManage ? (
            <Switch
              hideLabel
              label={`${t.colAvailable}: ${row.original.name}`}
              checked={row.original.is_available}
              onCheckedChange={(available) => {
                toggle.mutate(
                  { id: row.original.id, available },
                  {
                    onError: (error) => {
                      toast.error(errorText(error));
                    },
                  },
                );
              }}
            />
          ) : (
            <Badge tone={row.original.is_available ? 'green' : 'red'}>
              {row.original.is_available ? t.available : t.soldOut}
            </Badge>
          ),
      }),
      ...(canManage
        ? [
            column.display({
              id: 'actions',
              header: () => <span className="block text-end">{t.colActions}</span>,
              cell: ({ row }) => (
                <div className="flex justify-end gap-2">
                  <Button
                    variant="edit"
                    size="icon"
                    aria-label={`${t.edit}: ${row.original.name}`}
                    title={t.edit}
                    onClick={() => {
                      setEditingId(row.original.id);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="delete"
                    size="icon"
                    aria-label={`${t.delete}: ${row.original.name}`}
                    title={t.delete}
                    onClick={() => {
                      setDeleting(row.original);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              ),
            }),
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt when language, currency or rights change
    [t, locale, currency, canManage],
  );

  const total = products.data?.total ?? 0;
  const table = useReactTable({
    data: products.data?.rows ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount: total,
    getRowId: (row) => row.id,
  });

  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  const filtering = search.trim() !== '' || categoryId !== '';
  const defaultCategoryId = categoryId || categories[0]?.id || '';

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={t.searchPlaceholder}
            placeholder={t.searchPlaceholder}
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
            }}
            className="ps-9"
          />
        </div>
        <Select
          aria-label={t.filterCategory}
          className="w-56"
          value={categoryId || ALL}
          onValueChange={(value) => {
            setCategoryId(value === ALL ? '' : value);
            setPage(0);
          }}
          options={[
            { value: ALL, label: t.allCategories },
            ...categories.map((c) => ({ value: c.id, label: localName(c.name, c.name_ur) })),
          ]}
        />
      </div>

      {products.isError ? (
        <GlassCard>
          <EmptyState
            icon={<Soup className="size-7" aria-hidden />}
            title={t.loadFailed}
            text={errorText(products.error)}
            action={
              <Button variant="add" onClick={() => void products.refetch()}>
                {t.retry}
              </Button>
            }
          />
        </GlassCard>
      ) : products.isPending ? (
        <GlassCard className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </GlassCard>
      ) : total === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<Soup className="size-7" aria-hidden />}
            title={filtering ? t.noResults : t.noProducts}
            text={
              filtering
                ? undefined
                : categories.length === 0
                  ? t.needCategoryFirst
                  : t.noProductsText
            }
            action={
              !filtering && canManage && categories.length > 0 ? (
                <Button
                  variant="add"
                  onClick={() => {
                    setEditingId(undefined);
                    setDialogOpen(true);
                  }}
                >
                  <Plus className="size-4" aria-hidden />
                  {t.addProduct}
                </Button>
              ) : undefined
            }
          />
        </GlassCard>
      ) : (
        <GlassCard className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm" aria-busy={products.isFetching}>
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr
                    key={group.id}
                    className="border-b border-line text-xs tracking-wide text-ink-muted uppercase"
                  >
                    {group.headers.map((header) => (
                      <th key={header.id} className="px-5 py-3 text-start font-semibold">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b border-line/60 last:border-0 hover:bg-ink/4">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-5 py-3 align-middle">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
            <span className="text-ink-muted tabular-nums">
              {t.showing
                .replace('{from}', String(from))
                .replace('{to}', String(to))
                .replace('{total}', String(total))}
            </span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={page === 0}
                onClick={() => {
                  setPage((p) => p - 1);
                }}
              >
                <ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                {t.previous}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={to >= total}
                onClick={() => {
                  setPage((p) => p + 1);
                }}
              >
                {t.next}
                <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden />
              </Button>
            </div>
          </div>
        </GlassCard>
      )}

      <ProductDialog
        restaurantId={restaurantId}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingId(undefined);
        }}
        productId={editingId}
        categories={categories}
        defaultCategoryId={defaultCategoryId}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t.deleteProductTitle.replace('{name}', deleting?.name ?? '')}
        description={t.deleteProductText}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        busy={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(t.deleted);
              setDeleting(null);
            },
            onError: (error) => {
              toast.error(errorText(error));
              setDeleting(null);
            },
          });
        }}
      />
    </>
  );
}
