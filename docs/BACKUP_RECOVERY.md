# CafeOS Backup and Recovery

Status: **plan (Phase 0). No backup has been configured or tested yet.** Targets below are proposals for owner confirmation. Last updated: 2026-10-31.

## 1. Targets (proposed)

| Metric | Target |
|---|---|
| RPO (data loss window) | 15 minutes with WAL archiving. 24 hours worst case with logical dumps only |
| RTO (time to restore service) | 4 hours |

## 2. What is backed up

| Data | Method | Frequency | Where |
|---|---|---|---|
| PostgreSQL | pgBackRest: full weekly, differential daily, continuous WAL archive (point-in-time recovery), repository encryption | Continuous / daily | Offsite S3-compatible bucket in another provider/account |
| PostgreSQL logical safety copy | `pg_dump -Fc` encrypted with `age` | Daily | Offsite |
| Uploaded files (private + public buckets) | Bucket versioning plus replication or `rclone sync` to a second provider | Daily | Offsite |
| Configuration | Compose files, Caddyfile, `.env` templates in git. Real `.env` files in an encrypted store | On change | Git (no secrets) + encrypted vault |
| Keys | JWT keys, `MFA_ENCRYPTION_KEY_B64`, backup encryption keys | On creation/rotation | Offline escrow (two separate secure locations). Never only on the server |

## 3. Retention (proposed)

7 daily, 4 weekly, 6 monthly. WAL kept to cover the oldest retained differential. Deleted tenants: data kept 30 days after offboarding, then purged, with a documented legal-hold exception.

## 4. Security of backups

- Encrypted before leaving the server; encryption key is not stored with the backup.
- Backup credentials are write-only where the provider supports it (cannot delete old backups).
- Access to the backup bucket is limited to the backup job and named operators. Restores are logged.
- Backups contain all tenants. Treat them as the most sensitive asset.

## 5. Restore tests

Monthly automated job:
1. Create a scratch PostgreSQL instance.
2. Restore the latest backup (and a point-in-time target once per quarter).
3. Run integrity checks: row counts per key table, checksum samples, migration version, RLS policies present, role flags.
4. Start the API against the scratch DB and run smoke tests.
5. Record result and duration in `docs/test-reports/restore-YYYY-MM.md`. Failure raises an alert.

A backup that has not been restored is not counted as a backup.

## 6. Runbooks

### Full database loss
1. Provision a new server per DEPLOYMENT_GUIDE.
2. Retrieve keys from escrow. Restore with pgBackRest to the latest consistent point (or chosen PITR time).
3. Verify with the restore-test checks. Point the API to the new database. Run `/health/ready`.
4. Re-issue sessions if compromise is suspected (rotate JWT keys).

### Accidental data change inside one tenant
1. Restore a backup to a scratch instance at a time before the change.
2. Extract that tenant's rows by `tenant_id`.
3. Review a diff with the restaurant owner, then re-apply only the affected rows. Never overwrite other tenants.
4. Audit the action as a Super Admin operation.

### Lost object storage
Restore from the replica provider, then re-verify signed URL generation and file counts per tenant.

## 7. Tenant export and offboarding

A tenant export job (Phase 7) produces CSV/JSON of that tenant's data and files. Used for owner requests and offboarding. Every export is permission-checked, rate-limited and audited.
