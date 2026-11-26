import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import { Button, EmptyState, useMessages } from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { FullScreenSpinner } from '../auth/RequireAuth';
import { useActiveRestaurant } from './activeRestaurant';
import { useMyRestaurants, usePermissions, type Membership } from './api';
import { restaurantMessages } from './messages';

interface RestaurantContextValue {
  membership: Membership;
  memberships: Membership[];
  permissions: string[];
  can: (permission: string) => boolean;
}

const RestaurantContext = createContext<RestaurantContextValue | null>(null);

/** Loads the user's restaurants, picks the active one, and sends new users to onboarding. */
export function RestaurantGate({ children }: { children: ReactNode }) {
  const t = useMessages(restaurantMessages);
  const errorText = useErrorText();
  const memberships = useMyRestaurants();
  const { restaurantId, setRestaurantId } = useActiveRestaurant();
  const list = memberships.data ?? [];
  const membership = list.find((m) => m.restaurant.id === restaurantId) ?? list[0];
  const permissions = usePermissions(membership?.restaurant.id);

  useEffect(() => {
    if (membership && membership.restaurant.id !== restaurantId)
      setRestaurantId(membership.restaurant.id);
  }, [membership, restaurantId, setRestaurantId]);

  if (memberships.isPending) return <FullScreenSpinner />;
  if (memberships.isError) {
    return (
      <EmptyState
        icon={<AlertTriangle className="size-7" aria-hidden />}
        title={t.loadFailed}
        text={errorText(memberships.error)}
        action={
          <Button variant="add" onClick={() => void memberships.refetch()}>
            {t.retry}
          </Button>
        }
      />
    );
  }
  if (!membership)
    return memberships.isFetching ? <FullScreenSpinner /> : <Navigate to="/onboarding" replace />;
  if (permissions.isPending) return <FullScreenSpinner />;

  const granted = permissions.data ?? [];
  return (
    <RestaurantContext.Provider
      value={{
        membership,
        memberships: list,
        permissions: granted,
        can: (p) => granted.includes(p),
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurant(): RestaurantContextValue {
  const value = useContext(RestaurantContext);
  if (!value) throw new Error('useRestaurant must be used inside <RestaurantGate>');
  return value;
}
