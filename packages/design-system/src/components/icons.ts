import {
  BadgeCheck,
  Bike,
  ChefHat,
  CircleCheck,
  CircleX,
  Hourglass,
  PackageCheck,
  Receipt,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

/** Status icon names come from design-tokens (shared with Flutter); this maps them to Lucide components. */
export const STATUS_ICONS: Record<string, LucideIcon> = {
  receipt: Receipt,
  'circle-check': CircleCheck,
  'chef-hat': ChefHat,
  'package-check': PackageCheck,
  bike: Bike,
  'badge-check': BadgeCheck,
  'circle-x': CircleX,
  hourglass: Hourglass,
  'shield-check': ShieldCheck,
};
