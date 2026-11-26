import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '../../lib/backend';
import { useAuth } from '../auth/AuthProvider';

export interface Membership {
  roleKey: string;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    status: string;
    currency: string;
    city: string | null;
  };
}

export const restaurantKeys = {
  mine: (userId: string) => ['restaurants', 'mine', userId] as const,
  permissions: (restaurantId: string) => ['restaurants', restaurantId, 'permissions'] as const,
};

export function useMyRestaurants() {
  const supabase = useBackend();
  const userId = useAuth().session?.user.id ?? '';
  return useQuery({
    queryKey: restaurantKeys.mine(userId),
    enabled: userId !== '',
    queryFn: async (): Promise<Membership[]> => {
      const { data, error } = await supabase
        .from('restaurant_members')
        .select('role_key, restaurants(id, name, slug, status, currency, city)')
        .eq('user_id', userId)
        .eq('is_active', true);
      if (error) throw error;
      return data
        .flatMap((row) => {
          // Can be null at runtime (deleted, or hidden by RLS) even though the generated type says otherwise.
          const restaurant = row.restaurants as Membership['restaurant'] | null;
          return restaurant ? [{ roleKey: row.role_key, restaurant }] : [];
        })
        .sort((a, b) => a.restaurant.name.localeCompare(b.restaurant.name));
    },
  });
}

export function usePermissions(restaurantId: string | undefined) {
  const supabase = useBackend();
  return useQuery({
    queryKey: restaurantKeys.permissions(restaurantId ?? ''),
    enabled: Boolean(restaurantId),
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.rpc('my_permissions', {
        p_restaurant_id: restaurantId ?? '',
      });
      if (error) throw error;
      return data;
    },
  });
}

export interface NewRestaurant {
  name: string;
  slug: string;
  phone: string;
  city: string;
}

export function useCreateRestaurant() {
  const supabase = useBackend();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewRestaurant) => {
      const { data, error } = await supabase.rpc('create_restaurant', {
        p_name: input.name,
        p_slug: input.slug,
        p_phone: input.phone,
        p_city: input.city,
      });
      if (error) throw error;
      return data;
    },
    // Remove the cached list (it may say "no restaurants") so the app loads it fresh.
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['restaurants', 'mine'] });
    },
  });
}
