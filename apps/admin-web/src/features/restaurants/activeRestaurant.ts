import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { z } from 'zod';

interface ActiveRestaurantState {
  restaurantId: string | null;
  setRestaurantId: (id: string) => void;
}

/** Which restaurant this device is working on. Validated because localStorage is untrusted. */
export const useActiveRestaurant = create<ActiveRestaurantState>()(
  persist(
    (set) => ({
      restaurantId: null,
      setRestaurantId: (restaurantId) => {
        set({ restaurantId });
      },
    }),
    {
      name: 'dinevo.active-restaurant',
      version: 1,
      partialize: ({ restaurantId }) => ({ restaurantId }),
      merge: (persisted, current) => {
        const parsed = z.object({ restaurantId: z.uuid() }).safeParse(persisted);
        return { ...current, restaurantId: parsed.success ? parsed.data.restaurantId : null };
      },
    },
  ),
);
