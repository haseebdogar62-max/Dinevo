import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PostgrestError } from '@supabase/supabase-js';
import type { Tables } from '@dinevo/backend-client';
import { useBackend } from '../../lib/backend';
import { escapeLike } from '../../lib/format';
import type { CategoryValues, ProductValues } from './schemas';
import { toSavePayload } from './schemas';

export const PAGE_SIZE = 20;

export const menuKeys = {
  all: (restaurantId: string) => ['menu', restaurantId] as const,
  categories: (restaurantId: string) => ['menu', restaurantId, 'categories'] as const,
  products: (restaurantId: string, filter: ProductFilter) =>
    ['menu', restaurantId, 'products', filter] as const,
  product: (restaurantId: string, id: string) => ['menu', restaurantId, 'product', id] as const,
  stats: (restaurantId: string) => ['menu', restaurantId, 'stats'] as const,
};

export interface CategoryRow {
  id: string;
  name: string;
  name_ur: string | null;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  productCount: number;
}

export function useCategories(restaurantId: string) {
  const supabase = useBackend();
  return useQuery({
    queryKey: menuKeys.categories(restaurantId),
    queryFn: async (): Promise<CategoryRow[]> => {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, name_ur, description, sort_order, is_active, products(count)')
        .eq('restaurant_id', restaurantId)
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data.map(({ products, ...row }) => ({
        ...row,
        productCount: products[0]?.count ?? 0,
      }));
    },
  });
}

export function useSaveCategory(restaurantId: string) {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id: string | undefined; values: CategoryValues }) => {
      const row = {
        name: values.name.trim(),
        name_ur: values.name_ur.trim() || null,
        description: values.description.trim() || null,
        sort_order: Number(values.sort_order),
        is_active: values.is_active,
      };
      const { error } = id
        ? await supabase.from('categories').update(row).eq('id', id)
        : await supabase.from('categories').insert({ ...row, restaurant_id: restaurantId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.all(restaurantId) }),
  });
}

export function useDeleteCategory(restaurantId: string) {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_category', { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.all(restaurantId) }),
  });
}

export interface ProductFilter {
  search: string;
  categoryId: string;
  page: number;
}

export interface ProductRow {
  id: string;
  name: string;
  name_ur: string | null;
  sku: string | null;
  price: number;
  is_available: boolean;
  is_featured: boolean;
  preparation_minutes: number;
  category: { name: string; name_ur: string | null } | null;
  variantCount: number;
}

export function useProducts(restaurantId: string, filter: ProductFilter) {
  const supabase = useBackend();
  return useQuery({
    queryKey: menuKeys.products(restaurantId, filter),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<{ rows: ProductRow[]; total: number }> => {
      const from = filter.page * PAGE_SIZE;
      let query = supabase
        .from('products')
        .select(
          'id, name, name_ur, sku, price, is_available, is_featured, preparation_minutes, categories(name, name_ur), product_variants(count)',
          { count: 'exact' },
        )
        .eq('restaurant_id', restaurantId);
      const search = filter.search.trim();
      if (search) query = query.ilike('name', `%${escapeLike(search)}%`);
      if (filter.categoryId) query = query.eq('category_id', filter.categoryId);
      const { data, error, count } = await query
        .order('sort_order')
        .order('name')
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return {
        total: count ?? 0,
        rows: data.map(({ categories, product_variants, ...row }) => ({
          ...row,
          category: categories,
          variantCount: product_variants[0]?.count ?? 0,
        })),
      };
    },
  });
}

export type ProductDetail = Tables<'products'> & {
  product_variants: Tables<'product_variants'>[];
  product_addons: Tables<'product_addons'>[];
};

export function useProduct(restaurantId: string, id: string | undefined) {
  const supabase = useBackend();
  return useQuery({
    queryKey: menuKeys.product(restaurantId, id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<ProductDetail> => {
      const { data, error } = await supabase
        .from('products')
        .select('*, product_variants(*), product_addons(*)')
        .eq('id', id ?? '')
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useSaveProduct(restaurantId: string) {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id: string | undefined; values: ProductValues }) => {
      const { data, error } = await supabase.rpc(
        'save_product',
        toSavePayload(values, restaurantId, id),
      );
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.all(restaurantId) }),
  });
}

export function useDeleteProduct(restaurantId: string) {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_product', { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.all(restaurantId) }),
  });
}

/** Availability switch: updates the list immediately and rolls back if the server refuses. */
export function useToggleAvailability(restaurantId: string) {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  const listKey = ['menu', restaurantId, 'products'];
  return useMutation({
    mutationFn: async ({ id, available }: { id: string; available: boolean }) => {
      const { error } = await supabase
        .from('products')
        .update({ is_available: available })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, available }) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const snapshot = queryClient.getQueriesData<{ rows: ProductRow[]; total: number }>({
        queryKey: listKey,
      });
      queryClient.setQueriesData<{ rows: ProductRow[]; total: number }>(
        { queryKey: listKey },
        (old) =>
          old
            ? {
                ...old,
                rows: old.rows.map((r) => (r.id === id ? { ...r, is_available: available } : r)),
              }
            : old,
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      for (const [key, data] of context?.snapshot ?? []) queryClient.setQueryData(key, data);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: menuKeys.all(restaurantId) }),
  });
}

export interface MenuStats {
  categories: number;
  products: number;
  available: number;
  featured: number;
}

export function useMenuStats(restaurantId: string) {
  const supabase = useBackend();
  return useQuery({
    queryKey: menuKeys.stats(restaurantId),
    queryFn: async (): Promise<MenuStats> => {
      const count = async (
        build: () => PromiseLike<{ count: number | null; error: PostgrestError | null }>,
      ) => {
        const { count: n, error } = await build();
        if (error) throw error;
        return n ?? 0;
      };
      const products = () =>
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId);
      const [categories, all, available, featured] = await Promise.all([
        count(() =>
          supabase
            .from('categories')
            .select('id', { count: 'exact', head: true })
            .eq('restaurant_id', restaurantId),
        ),
        count(() => products()),
        count(() => products().eq('is_available', true)),
        count(() => products().eq('is_featured', true)),
      ]);
      return { categories, products: all, available, featured };
    },
  });
}
