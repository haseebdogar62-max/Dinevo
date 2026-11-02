import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { sql } from './helpers';

/**
 * Database-level tests: they connect as the real runtime roles (cafeos_app, cafeos_auth, cafeos_platform,
 * cafeos_owner) with NO application code in between, to prove the database itself enforces isolation.
 */
const url = (name: string): string => process.env[name] as string;

async function connect(envName: string): Promise<Client> {
  const c = new Client({ connectionString: url(envName) });
  await c.connect();
  return c;
}

/** Run `fn` as cafeos_app inside a transaction with an optional tenant context, then roll back. */
async function asApp<T>(tenantId: string | null, fn: (c: Client) => Promise<T>): Promise<T> {
  const c = await connect('TEST_DB_APP_URL');
  try {
    await c.query('begin');
    if (tenantId) await c.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
    const out = await fn(c);
    await c.query('rollback');
    return out;
  } catch (err) {
    await c.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    await c.end();
  }
}

interface Fx {
  tenant: string;
  branch: string;
  role: string;
  user: string;
  membership: string;
}

async function fixture(label: string): Promise<Fx> {
  const f: Fx = {
    tenant: randomUUID(),
    branch: randomUUID(),
    role: randomUUID(),
    user: randomUUID(),
    membership: randomUUID(),
  };
  const slug = `${label}-${f.tenant.slice(0, 8)}`;
  await sql('insert into tenants (id, name, slug) values ($1, $2, $3)', [
    f.tenant,
    `Tenant ${label}`,
    slug,
  ]);
  await sql('insert into tenant_settings (tenant_id) values ($1)', [f.tenant]);
  await sql(
    "insert into branches (id, tenant_id, name, code, is_default) values ($1, $2, 'Main', 'MAIN', true)",
    [f.branch, f.tenant],
  );
  await sql("insert into roles (id, tenant_id, code, name) values ($1, $2, 'STAFF', 'Staff')", [
    f.role,
    f.tenant,
  ]);
  await sql("insert into users (id, email, display_name) values ($1, $2, 'Member')", [
    f.user,
    `${label}-${f.user.slice(0, 8)}@test.cafeos.dev`,
  ]);
  await sql('insert into memberships (id, tenant_id, user_id) values ($1, $2, $3)', [
    f.membership,
    f.tenant,
    f.user,
  ]);
  await sql(
    "insert into audit_logs (tenant_id, actor_type, category, action) values ($1, 'SYSTEM', 'TENANT', 'FIXTURE')",
    [f.tenant],
  );
  return f;
}

const TENANT_TABLES = [
  'tenant_settings',
  'branches',
  'branch_settings',
  'customer_profiles',
  'roles',
  'role_permissions',
  'memberships',
  'membership_roles',
  'membership_branches',
  'audit_logs',
];

describe('database: roles and row level security', () => {
  let A: Fx;
  let B: Fx;
  beforeAll(async () => {
    A = await fixture('a');
    B = await fixture('b');
  });

  it('no runtime role is a superuser, can bypass RLS, create roles or databases', async () => {
    const rows = await sql<{
      rolname: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
      rolcreaterole: boolean;
      rolcreatedb: boolean;
    }>(
      "select rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb from pg_roles where rolname like 'cafeos\\_%' order by rolname",
    );
    expect(rows.map((r) => r.rolname)).toEqual([
      'cafeos_app',
      'cafeos_auth',
      'cafeos_owner',
      'cafeos_platform',
    ]);
    for (const r of rows) {
      expect([r.rolname, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb]).toEqual([
        r.rolname,
        false,
        false,
        false,
        false,
      ]);
    }
  });

  it('every table that has a tenant_id column has row level security ENABLED and FORCED', async () => {
    const tables = await sql<{ table_name: string }>(
      "select distinct table_name from information_schema.columns where table_schema = 'public' and column_name = 'tenant_id'",
    );
    expect(tables.length).toBeGreaterThanOrEqual(TENANT_TABLES.length);
    for (const { table_name } of tables) {
      const [flags] = await sql<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
        'select relrowsecurity, relforcerowsecurity from pg_class where oid = $1::regclass',
        [`public."${table_name}"`],
      );
      expect([table_name, flags?.relrowsecurity, flags?.relforcerowsecurity]).toEqual([
        table_name,
        true,
        true,
      ]);
    }
  });

  it('RLS without tenant context returns no rows (fails closed)', async () => {
    for (const table of ['branches', 'memberships', 'roles', 'audit_logs', 'tenant_settings']) {
      const r = await asApp(null, (c) => c.query(`select count(*)::int as n from ${table}`));
      expect([table, r.rows[0].n]).toEqual([table, 0]);
    }
  });

  it('with tenant A context only tenant A rows are visible, never tenant B rows', async () => {
    await asApp(A.tenant, async (c) => {
      const branches = await c.query('select id, tenant_id from branches');
      expect(branches.rows.map((r) => r.id)).toContain(A.branch);
      expect(branches.rows.map((r) => r.id)).not.toContain(B.branch);
      expect(branches.rows.every((r) => r.tenant_id === A.tenant)).toBe(true);
      const t = await c.query('select id from tenants');
      expect(t.rows.map((r) => r.id)).toEqual([A.tenant]);
      const audit = await c.query('select distinct tenant_id from audit_logs');
      expect(audit.rows.map((r) => r.tenant_id)).toEqual([A.tenant]);
    });
  });

  it('cross-tenant WRITE is rejected: inserting a row labelled as another tenant fails', async () => {
    await expect(
      asApp(A.tenant, (c) =>
        c.query("insert into branches (tenant_id, name, code) values ($1, 'Evil', 'EVIL')", [
          B.tenant,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('cross-tenant UPDATE affects no rows and leaves the other tenant untouched', async () => {
    const r = await asApp(A.tenant, (c) =>
      c.query("update branches set name = 'hacked' where tenant_id = $1", [B.tenant]),
    );
    expect(r.rowCount).toBe(0);
    const [b] = await sql<{ name: string }>('select name from branches where id = $1', [B.branch]);
    expect(b?.name).toBe('Main');
  });

  it('a tenant can rename only its own tenant row (column grant) and cannot change its status', async () => {
    const own = await asApp(A.tenant, (c) =>
      c.query("update tenants set name = 'Renamed' where id = $1", [A.tenant]),
    );
    expect(own.rowCount).toBe(1);
    const other = await asApp(A.tenant, (c) =>
      c.query("update tenants set name = 'x' where id = $1", [B.tenant]),
    );
    expect(other.rowCount).toBe(0);
    await expect(
      asApp(A.tenant, (c) =>
        c.query("update tenants set status = 'SUSPENDED' where id = $1", [A.tenant]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("composite tenant-aware foreign keys: a child row cannot point at another tenant's parent", async () => {
    // Even the superuser (who bypasses RLS) cannot create the cross-tenant link: the FK itself forbids it.
    await expect(
      sql('insert into membership_roles (tenant_id, membership_id, role_id) values ($1, $2, $3)', [
        A.tenant,
        A.membership,
        B.role,
      ]),
    ).rejects.toThrow(/foreign key/);
    await expect(
      sql(
        'insert into membership_branches (tenant_id, membership_id, branch_id) values ($1, $2, $3)',
        [A.tenant, A.membership, B.branch],
      ),
    ).rejects.toThrow(/foreign key/);
    // The same-tenant link is fine.
    await sql(
      'insert into membership_roles (tenant_id, membership_id, role_id) values ($1, $2, $3)',
      [A.tenant, A.membership, A.role],
    );
  });

  it('the tenant context disappears when the transaction ends (it cannot leak to the next request)', async () => {
    const c = await connect('TEST_DB_APP_URL');
    try {
      await c.query('begin');
      await c.query("select set_config('app.tenant_id', $1, true)", [A.tenant]);
      const inside = await c.query("select current_setting('app.tenant_id', true) as v");
      expect(inside.rows[0].v).toBe(A.tenant);
      await c.query('commit');
      const after = await c.query("select current_setting('app.tenant_id', true) as v");
      expect(after.rows[0].v === null || after.rows[0].v === '').toBe(true);
      const rows = await c.query('select count(*)::int as n from branches');
      expect(rows.rows[0].n).toBe(0);
    } finally {
      await c.end();
    }
  });

  it('a malformed tenant context fails closed with an error instead of returning rows', async () => {
    await expect(
      asApp(null, async (c) => {
        await c.query("select set_config('app.tenant_id', 'not-a-uuid', true)");
        return c.query('select * from branches');
      }),
    ).rejects.toThrow(/invalid input syntax for type uuid/);
  });

  it('the tenant plane cannot read secrets: password hashes, sessions, refresh tokens, MFA, reset tokens', async () => {
    await expect(
      asApp(A.tenant, (c) => c.query('select password_hash from users')),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asApp(A.tenant, (c) => c.query('select failed_login_count, locked_until from users')),
    ).rejects.toThrow(/permission denied/);
    for (const table of [
      'sessions',
      'refresh_tokens',
      'mfa_factors',
      'backup_codes',
      'password_resets',
      'platform_staff',
    ]) {
      await expect(asApp(A.tenant, (c) => c.query(`select 1 from ${table}`))).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  it('the tenant plane sees user directory rows only for members of its own tenant', async () => {
    await asApp(A.tenant, async (c) => {
      const r = await c.query('select id from users');
      expect(r.rows.map((x) => x.id)).toEqual([A.user]);
    });
  });

  it('the identity plane (cafeos_auth) cannot read restaurant business data', async () => {
    const auth = await connect('TEST_DB_AUTH_URL');
    try {
      for (const table of ['branches', 'customer_profiles', 'tenant_settings', 'branch_settings']) {
        await expect(auth.query(`select 1 from ${table}`)).rejects.toThrow(/permission denied/);
      }
      const memberships = await auth.query('select count(*)::int as n from memberships');
      expect(memberships.rows[0].n).toBeGreaterThanOrEqual(2); // it may read memberships to build a session
    } finally {
      await auth.end();
    }
  });

  it('the platform plane can see every tenant, but only through its own role', async () => {
    const platform = await connect('TEST_DB_PLATFORM_URL');
    try {
      const r = await platform.query('select id from tenants where id = any($1::uuid[])', [
        [A.tenant, B.tenant],
      ]);
      expect(r.rows.length).toBe(2);
      await expect(platform.query('select password_hash from users')).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await platform.end();
    }
  });
});

describe('database: audit log is append-only', () => {
  let A: Fx;
  beforeAll(async () => {
    A = await fixture('audit');
  });

  it('the application role can insert and read but not update, delete or truncate', async () => {
    await asApp(A.tenant, async (c) => {
      await c.query(
        "insert into audit_logs (tenant_id, actor_type, category, action) values ($1, 'USER', 'TENANT', 'TEST')",
        [A.tenant],
      );
      const r = await c.query("select count(*)::int as n from audit_logs where action = 'TEST'");
      expect(r.rows[0].n).toBe(1);
    });
    await expect(
      asApp(A.tenant, (c) => c.query("update audit_logs set action = 'X'")),
    ).rejects.toThrow(/permission denied/);
    await expect(asApp(A.tenant, (c) => c.query('delete from audit_logs'))).rejects.toThrow(
      /permission denied/,
    );
    await expect(asApp(A.tenant, (c) => c.query('truncate audit_logs'))).rejects.toThrow(
      /permission denied/,
    );
  });

  it('the identity and platform planes cannot modify audit rows either', async () => {
    for (const env of ['TEST_DB_AUTH_URL', 'TEST_DB_PLATFORM_URL']) {
      const c = await connect(env);
      try {
        await expect(c.query("update audit_logs set action = 'X'")).rejects.toThrow(
          /permission denied/,
        );
        await expect(c.query('delete from audit_logs')).rejects.toThrow(/permission denied/);
      } finally {
        await c.end();
      }
    }
  });

  it('even the table owner and a superuser are blocked by the append-only trigger', async () => {
    const [{ n: before }] = await sql<{ n: number }>('select count(*)::int as n from audit_logs');
    const owner = await connect('TEST_DB_OWNER_URL');
    try {
      // FORCE ROW LEVEL SECURITY applies to the owner too and the owner has no audit policy:
      // it sees no rows, so UPDATE and DELETE touch nothing. TRUNCATE ignores RLS and is stopped by the trigger.
      expect((await owner.query("update audit_logs set action = 'X'")).rowCount).toBe(0);
      expect((await owner.query('delete from audit_logs')).rowCount).toBe(0);
      await expect(owner.query('truncate audit_logs')).rejects.toThrow(
        /append-only|permission denied/,
      );
    } finally {
      await owner.end();
    }
    const [{ n: after }] = await sql<{ n: number }>('select count(*)::int as n from audit_logs');
    expect(after).toBe(before);
    // A superuser bypasses RLS, so the trigger is the last line of defence:
    await expect(
      sql("update audit_logs set action = 'X' where action = 'FIXTURE'"),
    ).rejects.toThrow(/append-only/);
    await expect(sql("delete from audit_logs where action = 'FIXTURE'")).rejects.toThrow(
      /append-only/,
    );
    await expect(sql('truncate audit_logs')).rejects.toThrow(/append-only/);
  });
});
