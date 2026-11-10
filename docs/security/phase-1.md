# Security notes - Phase 1

Phase 1 has no backend, accounts or business data. What is already in place:

- No secrets in the repository; `.env*` files are git-ignored.
- Desktop app: strict Content Security Policy, and only the `core:default` Tauri capability.
  New permissions are added one by one when a feature needs them.
- Data from `localStorage` is treated as untrusted and validated with Zod before use.
- Replies from the desktop shell are validated against a contract before being shown.
- CI uses read-only repository permissions.

Due in Phase 2 with the backend: threat model, Row Level Security policies with isolation tests,
auth and session rules, rate limiting, audit log, and the security testing checklist.
