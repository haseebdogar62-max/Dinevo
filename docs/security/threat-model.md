# Threat model and security checklist (Phase 2)

## What we protect

Restaurant business data (menu, team, later orders and money), accounts, and the separation
between restaurants that share one database.

## Main threats and controls

| Threat                                          | Control                                                                                                                     | Tested                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| A user reads or edits another restaurant's data | RLS on every table, permission checks in `private.has_permission`, composite tenant foreign keys, immutable `restaurant_id` | `tenancy.test.ts`, `menu.test.ts`, browser E2E isolation test |
| A staff member gives themselves more power      | Column-level grants; role rank checks in member policies; owner role cannot be granted by non-owners                        | `tenancy.test.ts` (roles)                                     |
| Restaurant left without an owner                | `protect_last_owner` trigger                                                                                                | `tenancy.test.ts`                                             |
| Anonymous visitor abuses the API                | Anonymous role can only read the public menu of active restaurants; all functions revoked from `anon`                       | `schema.test.ts`, `menu.test.ts`                              |
| Service key leaks into an app                   | Apps refuse a `service_role` / `sb_secret_` key at start-up; only the anon key is used                                      | `backend-client.test.ts`                                      |
| Tampered local storage                          | Stored preferences and active restaurant id are validated with Zod                                                          | `validation` tests                                            |
| SQL injection                                   | No SQL is built from user text: PostgREST parameters and plpgsql variables only; LIKE wildcards escaped in search           | code review, `format.test.ts`                                 |
| XSS                                             | React escapes output; no `dangerouslySetInnerHTML`; desktop app has a strict CSP                                            | code review                                                   |
| Brute-force login / signup spam                 | Supabase Auth rate limits (configure stricter limits in the dashboard for production)                                       | Supabase                                                      |
| Silent history loss                             | Audit log on all restaurant tables; no client can write or delete audit rows                                                | `tenancy.test.ts` (audit)                                     |
| Platform staff reading restaurant data          | No platform-admin read path exists yet; the super-admin phase must add explicit, audited support access                     | planned                                                       |

## Checklist before each release

- [ ] `pnpm verify` passes (includes RLS and isolation tests)
- [ ] New tables: RLS enabled, `revoke all` from anon/authenticated, explicit grants, tests
- [ ] New functions: `set search_path = ''`, execute revoked from public, granted only where needed
- [ ] `supabase db lint` shows no errors
- [ ] No secrets in the repository; `.env` files ignored
- [ ] Email confirmation ON and site URL / redirect URLs set in the cloud Supabase dashboard
- [ ] Backups enabled (cloud) or `pg_dump` scheduled (self-hosted)
