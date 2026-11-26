import { useEffect, useRef } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useHotkeys } from 'react-hotkeys-hook';
import { Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Skeleton,
  Spinner,
  Switch,
  Textarea,
  toast,
  useMessages,
} from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { useValidationText } from '../../lib/validation';
import { FormAlert } from '../auth/AuthLayout';
import { useProduct, useSaveProduct, type CategoryRow, type ProductDetail } from './api';
import { menuMessages } from './messages';
import { productSchema, type ProductValues } from './schemas';

interface Props {
  restaurantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string | undefined;
  categories: CategoryRow[];
  defaultCategoryId: string;
}

const money = (n: number) => String(Number(n.toFixed(2)));

function toFormValues(
  product: ProductDetail | undefined,
  defaultCategoryId: string,
): ProductValues {
  return {
    name: product?.name ?? '',
    name_ur: product?.name_ur ?? '',
    category_id: product?.category_id ?? defaultCategoryId,
    description: product?.description ?? '',
    price: product ? money(product.price) : '',
    preparation_minutes: String(product?.preparation_minutes ?? 15),
    sku: product?.sku ?? '',
    barcode: product?.barcode ?? '',
    is_available: product?.is_available ?? true,
    is_featured: product?.is_featured ?? false,
    variants: [...(product?.product_variants ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((x) => ({ id: x.id, name: x.name, price: money(x.price), is_default: x.is_default })),
    addons: [...(product?.product_addons ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((x) => ({
        id: x.id,
        name: x.name,
        price: money(x.price),
        max_quantity: String(x.max_quantity),
      })),
  };
}

export function ProductDialog({
  restaurantId,
  open,
  onOpenChange,
  productId,
  categories,
  defaultCategoryId,
}: Props) {
  const t = useMessages(menuMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const existing = useProduct(restaurantId, open ? productId : undefined);
  const save = useSaveProduct(restaurantId);
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(undefined, defaultCategoryId),
  });
  const { errors } = form.formState;
  const variants = useFieldArray({ control: form.control, name: 'variants' });
  const addons = useFieldArray({ control: form.control, name: 'addons' });
  const hasVariants = useWatch({ control: form.control, name: 'variants' }).length > 0;
  const loading = Boolean(productId) && existing.isPending;

  useEffect(() => {
    if (!open) return;
    save.reset();
    if (!productId) form.reset(toFormValues(undefined, defaultCategoryId));
    else if (existing.data) form.reset(toFormValues(existing.data, defaultCategoryId));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the dialog opens or data arrives
  }, [open, productId, existing.data]);

  useHotkeys('mod+s', () => formRef.current?.requestSubmit(), {
    enabled: open,
    enableOnFormTags: true,
    preventDefault: true,
  });

  const onSubmit = async (values: ProductValues) => {
    await save.mutateAsync({ id: productId, values });
    toast.success(t.saved);
    onOpenChange(false);
  };

  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={productId ? t.editProduct : t.addProduct}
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
            disabled={save.isPending || loading}
            onClick={() => formRef.current?.requestSubmit()}
          >
            {save.isPending ? <Spinner /> : null}
            {t.save}
          </Button>
        </>
      }
    >
      {existing.isError ? (
        <FormAlert>{errorText(existing.error)}</FormAlert>
      ) : loading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <form
          ref={formRef}
          noValidate
          className="flex flex-col gap-5"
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
            <Field label={t.category} error={v(errors.category_id?.message)}>
              {(p) => (
                <Controller
                  control={form.control}
                  name="category_id"
                  render={({ field }) => (
                    <Select
                      {...p}
                      value={field.value}
                      onValueChange={field.onChange}
                      options={categoryOptions}
                      placeholder={t.chooseCategory}
                    />
                  )}
                />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field
                label={t.price}
                error={v(errors.price?.message)}
                hint={hasVariants ? t.priceFromSize : undefined}
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    dir="ltr"
                    disabled={hasVariants}
                    {...form.register('price')}
                  />
                )}
              </Field>
              <Field label={t.prepMinutes} error={v(errors.preparation_minutes?.message)}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    dir="ltr"
                    {...form.register('preparation_minutes')}
                  />
                )}
              </Field>
            </div>
          </div>

          <Field label={`${t.description} ${t.optional}`} error={v(errors.description?.message)}>
            {(p) => <Textarea {...p} rows={2} {...form.register('description')} />}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`${t.sku} ${t.optional}`} error={v(errors.sku?.message)}>
              {(p) => <Input {...p} dir="ltr" {...form.register('sku')} />}
            </Field>
            <Field label={`${t.barcode} ${t.optional}`} error={v(errors.barcode?.message)}>
              {(p) => <Input {...p} dir="ltr" inputMode="numeric" {...form.register('barcode')} />}
            </Field>
          </div>

          <div className="flex flex-wrap gap-6">
            <Controller
              control={form.control}
              name="is_available"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label={t.availableLabel}
                />
              )}
            />
            <Controller
              control={form.control}
              name="is_featured"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label={t.featuredLabel}
                />
              )}
            />
          </div>

          <section className="rounded-lg border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">{t.sizes}</h3>
                <p className="text-xs text-ink-muted">{t.sizesHint}</p>
              </div>
              <Button
                variant="add"
                size="sm"
                onClick={() => {
                  variants.append({
                    id: '',
                    name: '',
                    price: form.getValues('price'),
                    is_default: variants.fields.length === 0,
                  });
                }}
              >
                <Plus className="size-4" aria-hidden />
                {t.addSize}
              </Button>
            </div>
            {(errors.variants?.root?.message ?? errors.variants?.message) ? (
              <p className="mt-2 text-xs font-medium text-action-delete" role="alert">
                {v(errors.variants.root?.message ?? errors.variants.message)}
              </p>
            ) : null}
            <ul className="mt-3 flex flex-col gap-3">
              {variants.fields.map((item, index) => (
                <li key={item.id} className="grid grid-cols-[1fr_7rem_auto_auto] items-end gap-2">
                  <Field label={t.sizeName} error={v(errors.variants?.[index]?.name?.message)}>
                    {(p) => <Input {...p} {...form.register(`variants.${index}.name`)} />}
                  </Field>
                  <Field label={t.price} error={v(errors.variants?.[index]?.price?.message)}>
                    {(p) => (
                      <Input
                        {...p}
                        inputMode="decimal"
                        dir="ltr"
                        {...form.register(`variants.${index}.price`)}
                      />
                    )}
                  </Field>
                  <Controller
                    control={form.control}
                    name={`variants.${index}.is_default`}
                    render={({ field }) => (
                      <label className="mb-2.5 inline-flex items-center gap-1.5 text-sm">
                        <input
                          type="radio"
                          name="default-variant"
                          className="size-4 accent-brand-violet"
                          checked={field.value}
                          onChange={() => {
                            form.getValues('variants').forEach((_, i) => {
                              form.setValue(`variants.${i}.is_default`, i === index);
                            });
                          }}
                        />
                        {t.defaultSize}
                      </label>
                    )}
                  />
                  <Button
                    variant="delete"
                    size="icon"
                    className="mb-0.5"
                    aria-label={t.removeSize}
                    title={t.removeSize}
                    onClick={() => {
                      variants.remove(index);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-lg border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">{t.addons}</h3>
                <p className="text-xs text-ink-muted">{t.addonsHint}</p>
              </div>
              <Button
                variant="add"
                size="sm"
                onClick={() => {
                  addons.append({ id: '', name: '', price: '0', max_quantity: '1' });
                }}
              >
                <Plus className="size-4" aria-hidden />
                {t.addAddon}
              </Button>
            </div>
            {(errors.addons?.root?.message ?? errors.addons?.message) ? (
              <p className="mt-2 text-xs font-medium text-action-delete" role="alert">
                {v(errors.addons.root?.message ?? errors.addons.message)}
              </p>
            ) : null}
            <ul className="mt-3 flex flex-col gap-3">
              {addons.fields.map((item, index) => (
                <li key={item.id} className="grid grid-cols-[1fr_7rem_5rem_auto] items-end gap-2">
                  <Field label={t.addonName} error={v(errors.addons?.[index]?.name?.message)}>
                    {(p) => <Input {...p} {...form.register(`addons.${index}.name`)} />}
                  </Field>
                  <Field label={t.price} error={v(errors.addons?.[index]?.price?.message)}>
                    {(p) => (
                      <Input
                        {...p}
                        inputMode="decimal"
                        dir="ltr"
                        {...form.register(`addons.${index}.price`)}
                      />
                    )}
                  </Field>
                  <Field label={t.maxQty} error={v(errors.addons?.[index]?.max_quantity?.message)}>
                    {(p) => (
                      <Input
                        {...p}
                        inputMode="numeric"
                        dir="ltr"
                        {...form.register(`addons.${index}.max_quantity`)}
                      />
                    )}
                  </Field>
                  <Button
                    variant="delete"
                    size="icon"
                    className="mb-0.5"
                    aria-label={t.removeAddon}
                    title={t.removeAddon}
                    onClick={() => {
                      addons.remove(index);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </form>
      )}
    </Dialog>
  );
}
