import { z } from 'zod';

const money = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'invalidPrice');
const optionalUrdu = (max: number) => z.string().trim().max(max, 'tooLong');

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  name_ur: optionalUrdu(80),
  description: z.string().trim().max(500, 'tooLong'),
  sort_order: z
    .string()
    .trim()
    .regex(/^-?\d{1,6}$/, 'invalidMinutes'),
  is_active: z.boolean(),
});
export type CategoryValues = z.infer<typeof categorySchema>;

const variantSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'required').max(60, 'tooLong'),
  price: money,
  is_default: z.boolean(),
});

const addonSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'required').max(60, 'tooLong'),
  price: money,
  max_quantity: z
    .string()
    .trim()
    .regex(/^([1-9]|1\d|20)$/, 'invalidQuantity'),
});

const uniqueNames = (items: { name: string }[]) =>
  new Set(items.map((i) => i.name.trim().toLowerCase())).size === items.length;

export const productSchema = z
  .object({
    name: z.string().trim().min(1, 'required').max(120, 'tooLong'),
    name_ur: optionalUrdu(120),
    category_id: z.string().min(1, 'invalidCategory'),
    description: z.string().trim().max(1000, 'tooLong'),
    price: money,
    preparation_minutes: z
      .string()
      .trim()
      .regex(/^(\d{1,3})$/, 'invalidMinutes')
      .refine((v) => Number(v) <= 600, 'invalidMinutes'),
    sku: z
      .string()
      .trim()
      .regex(/^([A-Za-z0-9._-]{1,40})?$/, 'invalidSku'),
    barcode: z
      .string()
      .trim()
      .regex(/^([0-9A-Za-z-]{4,48})?$/, 'invalidBarcode'),
    is_available: z.boolean(),
    is_featured: z.boolean(),
    variants: z.array(variantSchema).max(20),
    addons: z.array(addonSchema).max(30),
  })
  .refine((v) => uniqueNames(v.variants), { path: ['variants'], message: 'duplicateVariant' })
  .refine((v) => uniqueNames(v.addons), { path: ['addons'], message: 'duplicateAddon' });
export type ProductValues = z.infer<typeof productSchema>;

/** Shape sent to the save_product database function. */
export function toSavePayload(
  values: ProductValues,
  restaurantId: string,
  productId: string | undefined,
) {
  const variants = values.variants.map((variant, index) => ({
    id: variant.id || undefined,
    name: variant.name.trim(),
    price: Number(variant.price),
    // Exactly one default: the ticked one, otherwise the first.
    is_default: values.variants.some((x) => x.is_default) ? variant.is_default : index === 0,
  }));
  const defaultVariant = variants.find((x) => x.is_default);
  return {
    p_product: {
      id: productId,
      restaurant_id: restaurantId,
      category_id: values.category_id,
      name: values.name.trim(),
      name_ur: values.name_ur.trim(),
      description: values.description.trim(),
      // With sizes, the shown base price is the default size's price.
      price: defaultVariant ? defaultVariant.price : Number(values.price),
      preparation_minutes: Number(values.preparation_minutes),
      sku: values.sku.trim(),
      barcode: values.barcode.trim(),
      is_available: values.is_available,
      is_featured: values.is_featured,
    },
    p_variants: variants,
    p_addons: values.addons.map((addon) => ({
      id: addon.id || undefined,
      name: addon.name.trim(),
      price: Number(addon.price),
      max_quantity: Number(addon.max_quantity),
    })),
  };
}
