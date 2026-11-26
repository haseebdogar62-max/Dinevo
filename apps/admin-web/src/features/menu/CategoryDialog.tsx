import { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useHotkeys } from 'react-hotkeys-hook';
import {
  Button,
  Dialog,
  Field,
  Input,
  Spinner,
  Switch,
  Textarea,
  toast,
  useMessages,
} from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { useValidationText } from '../../lib/validation';
import { FormAlert } from '../auth/AuthLayout';
import { useSaveCategory, type CategoryRow } from './api';
import { menuMessages } from './messages';
import { categorySchema, type CategoryValues } from './schemas';

interface Props {
  restaurantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: CategoryRow | null;
  nextSortOrder: number;
}

export function CategoryDialog({
  restaurantId,
  open,
  onOpenChange,
  category,
  nextSortOrder,
}: Props) {
  const t = useMessages(menuMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const save = useSaveCategory(restaurantId);
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm<CategoryValues>({ resolver: zodResolver(categorySchema) });
  const { errors } = form.formState;

  useEffect(() => {
    if (!open) return;
    save.reset();
    form.reset({
      name: category?.name ?? '',
      name_ur: category?.name_ur ?? '',
      description: category?.description ?? '',
      sort_order: String(category?.sort_order ?? nextSortOrder),
      is_active: category?.is_active ?? true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  }, [open, category]);

  useHotkeys('mod+s', () => formRef.current?.requestSubmit(), {
    enabled: open,
    enableOnFormTags: true,
    preventDefault: true,
  });

  const onSubmit = async (values: CategoryValues) => {
    await save.mutateAsync({ id: category?.id, values });
    toast.success(t.saved);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={category ? t.editCategory : t.addCategory}
      closeLabel={t.close}
      footer={
        <>
          <span className="me-auto self-center text-xs text-ink-muted">{t.shortcutHint}</span>
          <Button
            variant="cancel"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {t.cancel}
          </Button>
          <Button
            variant="save"
            disabled={save.isPending}
            onClick={() => formRef.current?.requestSubmit()}
          >
            {save.isPending ? <Spinner /> : null}
            {t.save}
          </Button>
        </>
      }
    >
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) =>
          void form.handleSubmit((values) => onSubmit(values).catch(() => undefined))(e)
        }
      >
        {save.error ? <FormAlert>{errorText(save.error)}</FormAlert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.name} error={v(errors.name?.message)}>
            {(p) => <Input {...p} {...form.register('name')} />}
          </Field>
          <Field label={`${t.nameUr} ${t.optional}`} error={v(errors.name_ur?.message)}>
            {(p) => <Input {...p} dir="rtl" lang="ur" {...form.register('name_ur')} />}
          </Field>
        </div>
        <Field label={`${t.description} ${t.optional}`} error={v(errors.description?.message)}>
          {(p) => <Textarea {...p} rows={2} {...form.register('description')} />}
        </Field>
        <Field label={t.sortOrder} error={v(errors.sort_order?.message)} hint={t.sortOrderHint}>
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              dir="ltr"
              className="max-w-32"
              {...form.register('sort_order')}
            />
          )}
        </Field>
        <div>
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                label={t.activeLabel}
              />
            )}
          />
          <p className="mt-1 text-xs text-ink-muted">{t.activeHint}</p>
        </div>
      </form>
    </Dialog>
  );
}
