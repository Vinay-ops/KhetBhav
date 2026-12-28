import { useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { TextField, SelectField } from '../components/common/FormFields';
import { LoadingState, ErrorState } from '../components/common/StateViews';
import { useSettings, useTranslation } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import {
  CURRENCIES,
  LANGUAGES,
  THEMES,
  UNITS,
} from '../constants/app';
import { validateProfile } from '../utils/validation';
import { useDisclosure } from '../hooks/useDisclosure';
import { AUTH_CONFIGURED, signOutUser } from '../services/auth/authService';

function toFormState(profile = {}) {
  return {
    name: profile.name || '',
    mobile: profile.mobile || '',
    email: profile.email || '',
    state: profile.state || '',
    district: profile.district || '',
    village: profile.village || '',
    totalLandAcres:
      profile.totalLandAcres !== undefined && profile.totalLandAcres !== null
        ? String(profile.totalLandAcres)
        : '',
    farmName: profile.farmName || profile.primaryFarm || '',
  };
}

export default function SettingsPage() {
  const {
    profile,
    status,
    error,
    language,
    loadProfile,
    updateProfile,
    setLanguage,
    setPreference,
    setNotificationPreference,
    resetDemoData,
  } = useSettings();
  const { t } = useTranslation();
  const toast = useToast();

  const [form, setForm] = useState(() => toFormState(profile));
  const [syncedProfile, setSyncedProfile] = useState(profile);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const resetModal = useDisclosure(false);

  // Re-seed the form when the profile finishes loading or is replaced
  // (e.g. after saving), without reaching for an effect.
  if (profile !== syncedProfile) {
    setSyncedProfile(profile);
    setForm(toFormState(profile));
  }

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const notifications = profile?.notifications || {};

  const handleSave = async (event) => {
    event.preventDefault();
    const result = validateProfile(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: form.name.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        state: form.state.trim(),
        district: form.district.trim(),
        village: form.village.trim(),
        totalLandAcres: Number(form.totalLandAcres) || 0,
        farmName: form.farmName.trim(),
      });
      toast.success('toast.settingsSaved');
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      resetModal.close();
      toast.success('settings.resetSuccess');
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setResetting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutUser();
      toast.success('toast.signedOut');
    } catch {
      toast.error('toast.error');
    } finally {
      setSigningOut(false);
    }
  };

  if (status === 'loading') {
    return <LoadingState message={t('common.loading')} />;
  }

  if (status === 'error' || error) {
    return (
      <ErrorState
        title={t('common.errorTitle')}
        message={t('common.errorMessage')}
        onRetry={loadProfile}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg max-w-4xl">
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <form onSubmit={handleSave} className="flex flex-col gap-gutter-lg">
        {/* Personal Profile */}
        <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('settings.personalProfile')}
          </h3>

          <div className="flex items-center gap-gutter-md">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={form.name}
                className="w-14 h-14 rounded-full object-cover border border-light-outline-variant"
              />
            ) : (
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-primary-container text-light-on-primary-container">
                <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">
                  person
                </span>
              </span>
            )}
            <div>
              <p className="font-title text-title-md text-light-on-surface">{form.name}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {form.village}, {form.district}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <TextField
              id="settings-name"
              label={t('settings.fullName')}
              required
              error={errors.name ? t(errors.name) : ''}
              value={form.name}
              onChange={(event) => setField('name', event.target.value)}
            />
            <TextField
              id="settings-mobile"
              label={t('settings.mobile')}
              error={errors.mobile ? t(errors.mobile) : ''}
              value={form.mobile}
              onChange={(event) => setField('mobile', event.target.value)}
            />
            <TextField
              id="settings-email"
              label={t('settings.email')}
              type="email"
              error={errors.email ? t(errors.email) : ''}
              value={form.email}
              onChange={(event) => setField('email', event.target.value)}
            />
          </div>
        </article>

        {/* Farm Information */}
        <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('settings.farmInformation')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            <TextField
              id="settings-farm-name"
              label={t('settings.farmName')}
              value={form.farmName}
              onChange={(event) => setField('farmName', event.target.value)}
            />
            <TextField
              id="settings-state"
              label={t('settings.stateLabel')}
              value={form.state}
              onChange={(event) => setField('state', event.target.value)}
            />
            <TextField
              id="settings-district"
              label={t('settings.districtLabel')}
              value={form.district}
              onChange={(event) => setField('district', event.target.value)}
            />
            <TextField
              id="settings-village"
              label={t('settings.villageLabel')}
              value={form.village}
              onChange={(event) => setField('village', event.target.value)}
            />
            <TextField
              id="settings-land"
              label={t('settings.totalLand')}
              type="number"
              min="0"
              step="0.5"
              error={errors.totalLandAcres ? t(errors.totalLandAcres) : ''}
              value={form.totalLandAcres}
              onChange={(event) => setField('totalLandAcres', event.target.value)}
            />
          </div>
        </article>

        {/* Language & Application Preferences */}
        <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('settings.preferences')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <SelectField
              id="settings-language"
              label={t('settings.language')}
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              options={LANGUAGES.map((item) => ({
                value: item.id,
                label: `${item.nativeLabel} (${item.label})`,
              }))}
            />
            <SelectField
              id="settings-theme"
              label={t('settings.theme')}
              value={profile?.theme || 'light'}
              onChange={(event) => setPreference('theme', event.target.value)}
              options={THEMES.map((item) => ({ value: item.id, label: t(item.labelKey) }))}
            />
            <SelectField
              id="settings-currency"
              label={t('settings.currency')}
              value={profile?.currency || CURRENCIES[0].id}
              onChange={(event) => setPreference('currency', event.target.value)}
              options={CURRENCIES.map((item) => ({ value: item.id, label: item.label }))}
            />
            <SelectField
              id="settings-unit"
              label={t('settings.measurementUnit')}
              value={profile?.unit || UNITS[0].id}
              onChange={(event) => setPreference('unit', event.target.value)}
              options={UNITS.map((item) => ({ value: item.id, label: t(item.labelKey) }))}
            />
          </div>
        </article>

        {/* Notification Preferences */}
        <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('settings.notifications')}
          </h3>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface">{t('alerts.notifInApp')}</span>
            <input
              type="checkbox"
              checked={Boolean(notifications.inApp)}
              onChange={(event) => setNotificationPreference('inApp', event.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface">{t('alerts.notifPush')}</span>
            <input
              type="checkbox"
              checked={Boolean(notifications.push)}
              onChange={(event) => setNotificationPreference('push', event.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface">
              {t('alerts.notifPriceAlerts')}
            </span>
            <input
              type="checkbox"
              checked={Boolean(notifications.priceAlerts)}
              onChange={(event) => setNotificationPreference('priceAlerts', event.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-body text-body-md text-light-on-surface">
              {t('alerts.notifWeeklySummary')}
            </span>
            <input
              type="checkbox"
              checked={Boolean(notifications.weeklySummary)}
              onChange={(event) => setNotificationPreference('weeklySummary', event.target.checked)}
              className="rounded text-light-primary focus:ring-light-primary"
            />
          </label>
        </article>

        <div className="flex items-center justify-end">
          <Button type="submit" disabled={saving} icon="save">
            {saving ? t('common.saving') : t('settings.saveChanges')}
          </Button>
        </div>
      </form>

      {/* Account Management */}
      <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
        <h3 className="font-headline text-headline-sm text-light-on-surface">
          {t('settings.accountManagement')}
        </h3>
        {AUTH_CONFIGURED ? (
          <>
            <div className="flex flex-wrap gap-gutter-sm">
              <Button variant="ghost" icon="logout" disabled={signingOut} onClick={handleSignOut}>
                {t('settings.signOut')}
              </Button>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {t('settings.signOutConnectedHint')}
            </span>
          </>
        ) : (
          <>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t('settings.accountHint')}
            </p>
            <div className="flex flex-wrap gap-gutter-sm">
              <Button variant="secondary" disabled>
                {t('settings.connectedLater')}
              </Button>
              <Button variant="ghost" disabled>
                {t('settings.signOut')}
              </Button>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {t('settings.signOutHint')}
            </span>
          </>
        )}
      </article>

      {/* Demonstration data */}
      <article className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
        <h3 className="font-headline text-headline-sm text-light-on-surface">
          {t('settings.resetDemoData')}
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {t('settings.resetDemoDataHint')}
        </p>
        <div>
          <Button variant="danger" icon="restart_alt" onClick={resetModal.open}>
            {t('settings.resetDemoData')}
          </Button>
        </div>
      </article>

      <ConfirmDialog
        isOpen={resetModal.isOpen}
        title={t('settings.resetConfirmTitle')}
        message={t('settings.resetConfirmMessage')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
        busy={resetting}
        onConfirm={handleReset}
        onCancel={resetModal.close}
      />
    </div>
  );
}
