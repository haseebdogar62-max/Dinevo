import { useState } from 'react';
import { FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  toast,
  useMessages,
  usePreferences,
} from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { useDeleteCategory, type CategoryRow } from './api';
import { CategoryDialog } from './CategoryDialog';
import { menuMessages } from './messages';

interface Props {
  restaurantId: string;
  categories: CategoryRow[];
  canManage: boolean;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
}

export function CategoriesPanel({
  restaurantId,
  categories,
  canManage,
  dialogOpen,
  setDialogOpen,
}: Props) {
  const t = useMessages(menuMessages);
  const locale = usePreferences((s) => s.locale);
  const errorText = useErrorText();
  const remove = useDeleteCategory(restaurantId);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const nextSortOrder = categories.reduce((max, c) => Math.max(max, c.sort_order), 0) + 1;

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      {categories.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<FolderPlus className="size-7" aria-hidden />}
            title={t.noCategories}
            text={t.noCategoriesText}
            action={
              canManage ? (
                <Button variant="add" onClick={openNew}>
                  <Plus className="size-4" aria-hidden />
                  {t.addCategory}
                </Button>
              ) : undefined
            }
          />
        </GlassCard>
      ) : (
        <GlassCard className="overflow-x-auto p-0">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-line text-start text-xs tracking-wide text-ink-muted uppercase">
                <th className="px-5 py-3 text-start font-semibold">{t.colOrder}</th>
                <th className="px-5 py-3 text-start font-semibold">{t.colName}</th>
                <th className="px-5 py-3 text-start font-semibold">{t.colProducts}</th>
                <th className="px-5 py-3 text-start font-semibold">{t.colStatus}</th>
                {canManage ? (
                  <th className="px-5 py-3 text-end font-semibold">{t.colActions}</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => {
                const label =
                  locale === 'ur' && category.name_ur ? category.name_ur : category.name;
                return (
                  <tr
                    key={category.id}
                    className="border-b border-line/60 last:border-0 hover:bg-ink/4"
                  >
                    <td className="px-5 py-3 tabular-nums text-ink-muted">{category.sort_order}</td>
                    <td className="px-5 py-3">
                      <p className="font-semibold">{label}</p>
                      {category.description ? (
                        <p className="text-xs text-ink-muted">{category.description}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 tabular-nums">{category.productCount}</td>
                    <td className="px-5 py-3">
                      <Badge tone={category.is_active ? 'green' : 'grey'}>
                        {category.is_active ? t.visible : t.hidden}
                      </Badge>
                    </td>
                    {canManage ? (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="edit"
                            size="icon"
                            aria-label={`${t.edit}: ${label}`}
                            title={t.edit}
                            onClick={() => {
                              setEditing(category);
                              setDialogOpen(true);
                            }}
                          >
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                          <Button
                            variant="delete"
                            size="icon"
                            aria-label={`${t.delete}: ${label}`}
                            title={t.delete}
                            onClick={() => {
                              setDeleting(category);
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </GlassCard>
      )}

      <CategoryDialog
        restaurantId={restaurantId}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        category={editing}
        nextSortOrder={nextSortOrder}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t.deleteCategoryTitle.replace('{name}', deleting?.name ?? '')}
        description={t.deleteCategoryText}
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
