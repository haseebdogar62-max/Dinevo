/**
 * Turns Supabase Auth / PostgREST / network errors into a small set of keys that the
 * apps translate. Raw database messages are never shown to users.
 */
export const errorKeys = [
  'network',
  'invalidCredentials',
  'emailTaken',
  'weakPassword',
  'emailNotConfirmed',
  'rateLimited',
  'sessionExpired',
  'slugTaken',
  'duplicateName',
  'duplicateSku',
  'duplicateBarcode',
  'categoryHasProducts',
  'oneDefaultVariant',
  'restaurantLimit',
  'permissionDenied',
  'notFound',
  'invalidInput',
  'unknown',
] as const;
export type ErrorKey = (typeof errorKeys)[number];

interface ErrorLike {
  code?: unknown;
  message?: unknown;
  status?: unknown;
  name?: unknown;
}

const constraintKeys: [string, ErrorKey][] = [
  ['restaurants_slug_key', 'slugTaken'],
  ['products_sku_key', 'duplicateSku'],
  ['products_barcode_key', 'duplicateBarcode'],
  ['_name_key', 'duplicateName'],
];

const raisedKeys: [string, ErrorKey][] = [
  ['category_has_products', 'categoryHasProducts'],
  ['one_default_variant', 'oneDefaultVariant'],
  ['restaurant_limit_reached', 'restaurantLimit'],
  ['product_not_found', 'notFound'],
  ['not_found_or_denied', 'notFound'],
  ['permission_denied', 'permissionDenied'],
];

const authCodes: Record<string, ErrorKey> = {
  invalid_credentials: 'invalidCredentials',
  user_already_exists: 'emailTaken',
  email_exists: 'emailTaken',
  weak_password: 'weakPassword',
  email_not_confirmed: 'emailNotConfirmed',
  over_request_rate_limit: 'rateLimited',
  over_email_send_rate_limit: 'rateLimited',
  session_not_found: 'sessionExpired',
  refresh_token_not_found: 'sessionExpired',
  same_password: 'weakPassword',
};

export function toErrorKey(error: unknown): ErrorKey {
  if (!error || typeof error !== 'object') return 'unknown';
  const e = error as ErrorLike;
  const code = typeof e.code === 'string' ? e.code : '';
  const message = typeof e.message === 'string' ? e.message : '';

  if (e.name === 'TypeError' && /fetch|network/i.test(message)) return 'network';
  if (e.name === 'AuthRetryableFetchError') return 'network';
  if (code in authCodes) return authCodes[code] ?? 'unknown';
  if (e.status === 429) return 'rateLimited';

  for (const [needle, key] of raisedKeys) if (message.includes(needle)) return key;
  if (code === '23505') {
    for (const [needle, key] of constraintKeys) if (message.includes(needle)) return key;
    return 'duplicateName';
  }
  if (code === '42501') return 'permissionDenied';
  if (code === 'PGRST116' || code === 'P0002') return 'notFound';
  if (['23502', '23503', '23514', '22P02', '22003', '22023'].includes(code)) return 'invalidInput';
  if (code === 'PGRST301' || code === 'PGRST303') return 'sessionExpired';
  return 'unknown';
}
