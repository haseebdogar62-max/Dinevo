'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
  TextArea,
  TextField,
  useToast,
} from '@cafeos/design-system';
import type { TenantCurrent } from '@cafeos/validation';
import {
  useApi,
  useDescribeError,
  useQuery,
  useSession,
  useStepUp,
  useT,
} from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';

const ZONES = ['Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Europe/London', 'America/New_York'];

export default function SettingsPage() {
  return (
    <RequirePermission code="tenant:read">
      <Settings />
    </RequirePermission>
  );
}

function Settings() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const describe = useDescribeError();
  const tenant = useQuery(() => api.tenant.get(), [api]);
  return (
    <>
      <PageHeader
        title={at('settings.title')}
        description={at('settings.description')}
        module="settings"
      />
      {tenant.error && !tenant.data ? (
        <Card>
          <EmptyState
            illustration="error"
            title={describe(tenant.error)}
            action={
              <Button intent="search" onClick={() => void tenant.reload()}>
                {t('common.retry')}
              </Button>
            }
          />
        </Card>
      ) : !tenant.data ? (
        <Card>
          <Skeleton height={360} />
        </Card>
      ) : (
        <SettingsForm tenant={tenant.data} onSaved={() => tenant.reload()} />
      )}
    </>
  );
}

function SettingsForm({
  tenant,
  onSaved,
}: {
  tenant: TenantCurrent;
  onSaved: () => void | Promise<void>;
}) {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const { can } = useSession();
  const s = tenant.settings;
  const editable = can('tenant:update');
  const [name, setName] = useState(tenant.name);
  const [zone, setZone] = useState(s?.timezone ?? 'Asia/Karachi');
  const [locale, setLocale] = useState(s?.defaultLocale ?? 'en');
  const [email, setEmail] = useState(s?.contactEmail ?? '');
  const [phone, setPhone] = useState(s?.contactPhone ?? '');
  const [address, setAddress] = useState(s?.address ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setName(tenant.name);
    setZone(s?.timezone ?? 'Asia/Karachi');
    setLocale(s?.defaultLocale ?? 'en');
    setEmail(s?.contactEmail ?? '');
    setPhone(s?.contactPhone ?? '');
    setAddress(s?.address ?? '');
  }, [tenant, s]);

  const zones = ZONES.includes(zone) ? ZONES : [zone, ...ZONES];
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await stepUp.run(() =>
        api.tenant.update({
          name: name.trim(),
          timezone: zone,
          defaultLocale: locale as 'en' | 'ur',
          ...(email.trim() ? { contactEmail: email.trim() } : {}),
          ...(phone.trim() ? { contactPhone: phone.trim() } : {}),
          ...(address.trim() ? { address: address.trim() } : {}),
        }),
      );
      toast({ tone: 'success', title: at('settings.saved') });
      await onSaved();
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding="lg" className="cos-card--form">
      <form className="grid gap-4" onSubmit={submit}>
        {!editable ? <p className="cos-field__hint">{at('settings.readOnly')}</p> : null}
        <fieldset className="grid gap-4" disabled={!editable || busy}>
          <TextField
            label={at('settings.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={at('settings.slug')} value={tenant.slug} readOnly dir="ltr" />
            <TextField
              label={at('settings.currency')}
              value={s?.currency ?? 'PKR'}
              readOnly
              dir="ltr"
            />
            <Select
              label={at('settings.timezone')}
              value={zone}
              onChange={setZone}
              options={zones.map((z) => ({ value: z, label: z }))}
            />
            <Select
              label={at('settings.language')}
              value={locale}
              onChange={setLocale}
              options={[
                { value: 'en', label: 'English' },
                { value: 'ur', label: 'اردو' },
              ]}
            />
            <TextField
              label={at('settings.contactEmail')}
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              showOptional
            />
            <TextField
              label={at('settings.contactPhone')}
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              showOptional
            />
          </div>
          <TextArea
            label={at('settings.address')}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={300}
          />
        </fieldset>
        {error ? (
          <p className="cos-field__error" role="alert">
            {error}
          </p>
        ) : null}
        {editable ? (
          <div>
            <Button intent="save" type="submit" loading={busy}>
              {t('common.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
