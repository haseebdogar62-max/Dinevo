## What changed

## Checklist

- [ ] Tests added or updated and actually run (paste the command and result)
- [ ] No payment gateway, payment API or webhook (policy check passes)
- [ ] Tenant isolation considered: new tenant table has `tenant_id`, forced RLS and a cross-tenant test
- [ ] Permissions declared for every new route
- [ ] Audit event added for sensitive actions
- [ ] No secrets committed (`.env.example` placeholders only)
- [ ] Design quality gate items checked for UI changes (docs/DESIGN_SYSTEM.md section 11)
- [ ] Documentation updated
