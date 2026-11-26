import { describe, expect, it } from 'vitest';
import { productSchema, toSavePayload, type ProductValues } from './schemas';

const base: ProductValues = {
  name: 'Zinger',
  name_ur: '',
  category_id: 'c1',
  description: '',
  price: '650',
  preparation_minutes: '15',
  sku: '',
  barcode: '',
  is_available: true,
  is_featured: false,
  variants: [],
  addons: [],
};

describe('product form rules', () => {
  it('accepts a simple product', () => {
    expect(productSchema.safeParse(base).success).toBe(true);
  });

  it.each([['-5'], ['12.345'], ['abc'], ['']])('rejects price %s', (price) => {
    const result = productSchema.safeParse({ ...base, price });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('invalidPrice');
  });

  it('rejects two sizes with the same name', () => {
    const result = productSchema.safeParse({
      ...base,
      variants: [
        { id: '', name: 'Large', price: '1', is_default: false },
        { id: '', name: ' large ', price: '2', is_default: false },
      ],
    });
    expect(result.error?.issues.map((i) => i.message)).toContain('duplicateVariant');
  });

  it('uses the default size price as the base price and picks the first size when none is ticked', () => {
    const payload = toSavePayload(
      {
        ...base,
        variants: [
          { id: '', name: 'Regular', price: '650', is_default: false },
          { id: 'v2', name: 'Large', price: '820.50', is_default: false },
        ],
      },
      'r1',
      undefined,
    );
    expect(payload.p_product.price).toBe(650);
    expect(payload.p_variants.map((v) => v.is_default)).toEqual([true, false]);
    expect(payload.p_variants[1]?.id).toBe('v2');
  });
});
