'use client';

import { useState, type FormEvent } from 'react';
import {
  KeyRound,
  LogOut,
  Monitor,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  UserRound,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  OtpInput,
  PageHeader,
  PasswordField,
  Select,
  Skeleton,
  StatusBadge,
  TabPanel,
  Tabs,
  TextField,
  useTheme,
  useToast,
  Modal,
} from '@cafeos/design-system';
import { bff } from './bff';
import { useApi, useDescribeError, useQuery } from './data';
import { describeDevice, relativeTime } from './format';
import { PasswordRules, passwordIsAcceptable } from './PasswordRules';
import { usePlatformRoleLabel, useRoleLabel } from './roles';
import { useSession } from './session';
import { useStepUp } from './StepUp';
import { useT } from '../i18n';

type Tab = 'profile' | 'security' | 'devices';

export function AccountScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <>
      <PageHeader title={t('account.title')} description={t('account.description')} />
      <Tabs
        ariaLabel={t('account.tabs.label')}
        idPrefix="acct"
        value={tab}
        onChange={(k) => setTab(k as Tab)}
        tabs={[
          { key: 'profile', label: t('account.tabs.profile'), icon: <UserRound size={18} /> },
          { key: 'security', label: t('account.tabs.security'), icon: <KeyRound size={18} /> },
          { key: 'devices', label: t('account.tabs.devices'), icon: <Monitor size={18} /> },
        ]}
      />
      <TabPanel idPrefix="acct" tabKey="profile" active={tab === 'profile'}>
        <ProfileCard />
      </TabPanel>
      <TabPanel idPrefix="acct" tabKey="security" active={tab === 'security'}>
        <div className="cos-stack cos-stack--lg">
          <PasswordCard />
          <MfaCard />
        </div>
      </TabPanel>
      <TabPanel idPrefix="acct" tabKey="devices" active={tab === 'devices'}>
        <DevicesCard />
      </TabPanel>
    </>
  );
}

/* ------------------------------------------------------------------ profile */

function ProfileCard() {
  const t = useT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const { setLocale } = useTheme();
  const { me, membership, reload } = useSession();
  const roleLabel = useRoleLabel();
  const platformLabel = usePlatformRoleLabel();
  const [name, setName] = useState<string | null>(null);
  const [locale, setLoc] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!me)
    return (
      <Card>
        <Skeleton height={160} />
      </Card>
    );
  const shownName = name ?? me.user.displayName;
  const shownLocale = locale ?? (me.user.locale === 'ur' ? 'ur' : 'en');
  const dirty = shownName.trim() !== me.user.displayName || shownLocale !== me.user.locale;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.me.update({ displayName: shownName.trim(), locale: shownLocale as 'en' | 'ur' });
      setLocale(shownLocale as 'en' | 'ur');
      await reload();
      setName(null);
      setLoc(null);
      toast({ tone: 'success', title: t('account.profile.saved') });
    } catch (err) {
      toast({ tone: 'error', title: describe(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding="lg" className="cos-card--form">
      <form className="cos-stack" onSubmit={save}>
        <TextField
          label={t('account.profile.name')}
          value={shownName}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required
        />
        <TextField
          label={t('account.profile.email')}
          value={me.user.email}
          readOnly
          disabled
          hint={t('account.profile.emailHint')}
        />
        <Select
          label={t('account.profile.language')}
          value={shownLocale}
          onChange={setLoc}
          options={[
            { value: 'en', label: t('account.profile.english') },
            { value: 'ur', label: t('account.profile.urdu') },
          ]}
        />
        {membership ? (
          <div className="cos-chiprow">
            <span className="cos-field__label">{t('account.profile.roles')}</span>
            {membership.roleCodes.map((r) => (
              <span key={r} className="cos-pill">
                {roleLabel(r)}
              </span>
            ))}
          </div>
        ) : null}
        {me.platformRole ? (
          <div className="cos-chiprow">
            <span className="cos-field__label">{t('account.profile.platformRole')}</span>
            <span className="cos-pill">{platformLabel(me.platformRole)}</span>
          </div>
        ) : null}
        <div>
          <Button
            intent="save"
            type="submit"
            loading={busy}
            disabled={!dirty || shownName.trim().length === 0}
          >
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ----------------------------------------------------------------- security */

function PasswordCard() {
  const t = useT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const { me } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok =
    current.length > 0 &&
    passwordIsAcceptable(next, { email: me?.user.email, name: me?.user.displayName });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.auth.changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      toast({ tone: 'success', title: t('account.security.changed') });
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding="lg" className="cos-card--form">
      <form className="cos-stack" onSubmit={submit}>
        <header>
          <h2 className="cos-card__title">{t('account.security.passwordTitle')}</h2>
          <p className="cos-card__sub">{t('account.security.passwordBody')}</p>
        </header>
        <PasswordField
          label={t('account.security.current')}
          name="current-password"
          autoComplete="current-password"
          showLabel={t('common.showPassword')}
          hideLabel={t('common.hidePassword')}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
        />
        <PasswordField
          label={t('account.security.new')}
          name="new-password"
          autoComplete="new-password"
          showLabel={t('common.showPassword')}
          hideLabel={t('common.hidePassword')}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
        />
        <PasswordRules password={next} email={me?.user.email} name={me?.user.displayName} />
        {error ? (
          <p className="cos-field__error" role="alert">
            {error}
          </p>
        ) : null}
        <div>
          <Button intent="save" type="submit" loading={busy} disabled={!ok}>
            {t('account.security.update')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function MfaCard() {
  const t = useT();
  const api = useApi();
  const describe = useDescribeError();
  const toast = useToast();
  const stepUp = useStepUp();
  const { me, reload } = useSession();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [enroll, setEnroll] = useState(false);
  const on = me?.user.mfaEnabled ?? false;

  const regenerate = async () => {
    setBusy(true);
    try {
      const out = await stepUp.run(() => api.auth.regenerateBackupCodes());
      setCodes(out.backupCodes);
    } catch (err) {
      toast({ tone: 'error', title: describe(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding="lg" className="cos-card--form">
      <div className="cos-stack">
        <header className="cos-card__row">
          <div>
            <h2 className="cos-card__title">{t('account.security.mfaTitle')}</h2>
            <p className="cos-card__sub">
              {on ? t('account.security.mfaOn') : t('account.security.mfaOff')}
            </p>
          </div>
          <span className="cos-card__icon" data-on={on || undefined} aria-hidden="true">
            {on ? <ShieldCheck size={28} /> : <ShieldOff size={28} />}
          </span>
        </header>
        {on ? (
          <>
            <div className="cos-card__row">
              <div>
                <h3 className="cos-card__subtitle">{t('account.security.backupTitle')}</h3>
                <p className="cos-card__sub">{t('account.security.backupBody')}</p>
              </div>
              <Button intent="edit" onClick={regenerate} loading={busy}>
                {t('account.security.regenerate')}
              </Button>
            </div>
            {codes ? (
              <div>
                <p className="cos-field__label">{t('account.security.newCodes')}</p>
                <ul className="cos-codes">
                  {codes.map((c) => (
                    <li key={c}>
                      <code>{c}</code>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : (
          <div>
            <Button intent="save" onClick={() => setEnroll(true)}>
              {t('account.security.mfaEnable')}
            </Button>
          </div>
        )}
      </div>
      <EnrollDialog
        open={enroll}
        onClose={() => setEnroll(false)}
        onDone={async (c) => {
          setEnroll(false);
          setCodes(c);
          await reload();
        }}
      />
    </Card>
  );
}

function EnrollDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (codes: string[]) => void | Promise<void>;
}) {
  const t = useT();
  const describe = useDescribeError();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const s = await bff.enroll();
      setSetup(s);
      const { default: QRCode } = await import('qrcode');
      const { palette, WHITE } = await import('@cafeos/design-tokens');
      setQr(
        await QRCode.toDataURL(s.otpauthUrl, {
          margin: 1,
          width: 216,
          color: { dark: palette.dark, light: WHITE },
        }),
      );
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  const activate = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await bff.activate(code);
      await onDone(r.backupCodes ?? []);
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('login.enrollTitle')}
      description={t('login.enrollBody')}
      footer={
        setup ? (
          <>
            <Button intent="cancel" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button intent="save" onClick={activate} loading={busy} disabled={code.length !== 6}>
              {t('login.activate')}
            </Button>
          </>
        ) : (
          <>
            <Button intent="cancel" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button intent="add" onClick={start} loading={busy}>
              {t('common.continue')}
            </Button>
          </>
        )
      }
    >
      {setup ? (
        <div className="cos-stack">
          <ol className="cos-steps">
            <li>{t('login.enrollStep2')}</li>
            <li>{t('login.enrollStep3')}</li>
          </ol>
          <div className="cos-qr">
            {qr ? <img src={qr} width={216} height={216} alt={t('login.scanAlt')} /> : null}
          </div>
          <p className="cos-qr__key">
            <span>{t('login.manualKey')}</span>
            <code dir="ltr">{setup.secret}</code>
          </p>
          <OtpInput label={t('login.codeLabel')} value={code} onChange={setCode} />
        </div>
      ) : (
        <ol className="cos-steps">
          <li>{t('login.enrollStep1')}</li>
        </ol>
      )}
      {error ? (
        <p className="cos-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

/* ------------------------------------------------------------------ devices */

function DevicesCard() {
  const t = useT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const { locale } = useTheme();
  const list = useQuery(() => api.auth.sessions(), [api]);
  const [target, setTarget] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const revoke = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await api.auth.revokeSession(target);
      toast({ tone: 'success', title: t('account.devices.revoked') });
      setTarget(null);
      await list.reload();
    } catch (err) {
      toast({ tone: 'error', title: describe(err) });
    } finally {
      setBusy(false);
    }
  };
  const revokeAll = async () => {
    setBusy(true);
    try {
      await api.auth.logoutAll();
      window.location.assign('/login');
    } catch (err) {
      toast({ tone: 'error', title: describe(err) });
      setBusy(false);
    }
  };

  return (
    <Card padding="lg">
      <header className="cos-card__row">
        <div>
          <h2 className="cos-card__title">{t('account.devices.title')}</h2>
          <p className="cos-card__sub">{t('account.devices.body')}</p>
        </div>
        <Button intent="delete" icon={<LogOut size={18} />} onClick={() => setAll(true)}>
          {t('account.devices.signOutAll')}
        </Button>
      </header>
      {list.loading && !list.data ? (
        <div className="cos-stack">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      ) : list.error ? (
        <EmptyState
          illustration="error"
          title={describe(list.error)}
          action={
            <Button intent="search" onClick={() => void list.reload()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : list.data && list.data.length > 0 ? (
        <ul className="cos-devices">
          {list.data.map((s) => {
            const label = describeDevice(s.userAgent) ?? t('account.devices.unknownDevice');
            const mobile = /Android|iOS/.test(label);
            return (
              <li key={s.id} className="cos-device">
                <span className="cos-device__icon" aria-hidden="true">
                  {mobile ? <Smartphone size={22} /> : <Monitor size={22} />}
                </span>
                <div className="cos-device__text">
                  <strong>
                    {label}{' '}
                    {s.current ? (
                      <StatusBadge
                        status="verified"
                        size="sm"
                        label={t('account.devices.thisDevice')}
                      />
                    ) : null}
                  </strong>
                  <span>{s.ipAddress ?? ''}</span>
                  <span>
                    {t('account.devices.lastSeen', { when: relativeTime(s.lastSeenAt, t, locale) })}{' '}
                    ·{' '}
                    {t('account.devices.signedInAt', {
                      when: relativeTime(s.createdAt, t, locale),
                    })}
                  </span>
                </div>
                {!s.current ? (
                  <Button intent="delete" size="sm" onClick={() => setTarget(s.id)}>
                    {t('account.devices.signOut')}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState illustration="security" title={t('account.devices.empty')} />
      )}
      <ConfirmDialog
        open={target !== null}
        intent="delete"
        title={t('account.devices.confirmTitle')}
        message={t('account.devices.confirmBody')}
        confirmLabel={t('account.devices.signOut')}
        cancelLabel={t('common.cancel')}
        onConfirm={revoke}
        onCancel={() => setTarget(null)}
        loading={busy}
      />
      <ConfirmDialog
        open={all}
        intent="delete"
        title={t('account.devices.confirmAllTitle')}
        message={t('account.devices.confirmAllBody')}
        confirmLabel={t('account.devices.signOutAll')}
        cancelLabel={t('common.cancel')}
        onConfirm={revokeAll}
        onCancel={() => setAll(false)}
        loading={busy}
      />
    </Card>
  );
}
