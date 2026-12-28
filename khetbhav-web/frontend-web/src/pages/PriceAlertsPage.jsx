import { useMemo, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import StatCard from '../components/StatCard';
import ConfirmDialog from '../components/common/ConfirmDialog';
import AlertFormModal from '../components/alerts/AlertFormModal';
import { LoadingState, ErrorState, EmptyState } from '../components/common/StateViews';
import { useAlerts } from '../context/AlertsContext';
import { useSettings, useTranslation } from '../context/SettingsContext';
import { formatCurrency, formatDate } from '../utils/format';
import { useDisclosure } from '../hooks/useDisclosure';

/** Resolve the display status of an alert from its enabled flag and prices. */
function resolveStatus(alert) {
  if (!alert?.enabled) return 'paused';
  const current = Number(alert.currentPrice) || 0;
  const target = Number(alert.targetPrice) || 0;
  if (current > 0 && target > 0) {
    if (alert.condition === 'below' ? current <= target : current >= target) return 'triggered';
  }
  return 'watching';
}

const STATUS_BADGE = { triggered: 'success', watching: 'warning', paused: 'neutral' };

export default function PriceAlertsPage() {
  const { alerts, history, status, error, loadAlerts, updateAlert, deleteAlert } = useAlerts();
  const { profile, setNotificationPreference } = useSettings();
  const { t } = useTranslation();

  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const confirmModal = useDisclosure(false);

  const notifications = profile?.notifications || {};

  const counts = useMemo(() => {
    const result = { triggered: 0, watching: 0, paused: 0 };
    alerts.forEach((alert) => {
      result[resolveStatus(alert)] += 1;
    });
    return result;
  }, [alerts]);

  const openCreate = () => {
    setFormState({ mode: 'create', alert: null });
  };

  const openEdit = (alert) => {
    setFormState({ mode: 'edit', alert });
  };

  const requestDelete = (alert) => {
    setDeleteTarget(alert);
    confirmModal.open();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAlert(deleteTarget.id);
      confirmModal.close();
      setDeleteTarget(null);
    } catch {
      // Errors are surfaced through the toast provider.
    } finally {
      setDeleting(false);
    }
  };

  const toggleAlert = (alert) => {
    updateAlert(alert.id, { enabled: !alert.enabled });
  };

  if (status === 'loading') {
    return <LoadingState message={t('common.loading')} />;
  }

  if (status === 'error' || error) {
    return (
      <ErrorState
        title={t('common.errorTitle')}
        message={t('common.errorMessage')}
        onRetry={loadAlerts}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <>
      <PageHeader title={t('alerts.title')} subtitle={t('alerts.subtitle')}>
        <Button icon="add_alert" onClick={openCreate}>
          {t('alerts.createAlert')}
        </Button>
      </PageHeader>

      <div
        role="note"
        className="flex items-start gap-gutter-sm rounded-md border border-light-warning-container bg-light-warning-container/60 px-gutter-base py-gutter-md"
      >
        <span
          className="material-symbols-outlined text-light-on-warning-container shrink-0"
          style={{ fontSize: '20px' }}
          aria-hidden="true"
        >
          info
        </span>
        <p className="font-body text-body-sm text-light-on-warning-container">{t('alerts.notifNotice')}</p>
      </div>

      <section
        aria-label="Alert overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg"
      >
        <StatCard
          label={t('alerts.activeAlerts')}
          value={String(alerts.length)}
          icon="notifications_active"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('alerts.watching')}
        />
        <StatCard
          label={t('alerts.triggered')}
          value={String(counts.triggered)}
          valueClass={counts.triggered ? 'text-light-primary' : 'text-light-on-surface'}
          icon="check_circle"
          iconBgClass="bg-light-primary-container text-light-on-primary-container"
          subtext={t('alerts.conditionAbove')}
        />
        <StatCard
          label={t('alerts.watching')}
          value={String(counts.watching)}
          icon="visibility"
          iconBgClass="bg-light-warning-container text-light-on-warning-container"
          subtext={t('alerts.targetPrice')}
        />
        <StatCard
          label={t('alerts.paused')}
          value={String(counts.paused)}
          icon="pause_circle"
          iconBgClass="bg-light-surface-container-high text-light-on-primary-container"
          subtext={t('alerts.disable')}
        />
      </section>

      {alerts.length ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-base lg:gap-gutter-lg items-stretch">
          {alerts.map((alert) => {
            const statusKey = resolveStatus(alert);
            return (
              <article
                key={alert.id}
                className="bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div>
                      <h3 className="font-headline text-headline-sm text-light-on-surface">
                        {alert.cropName}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {alert.mandi}
                      </p>
                    </div>
                    <Badge variant={STATUS_BADGE[statusKey]}>{t(`alerts.${statusKey}`)}</Badge>
                  </header>

                  <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                    <div className="flex justify-between text-body-sm">
                      <span className="text-light-on-surface-variant">
                        {alert.condition === 'below' ? t('alerts.conditionBelow') : t('alerts.conditionAbove')}
                      </span>
                      <span className="font-label text-label-lg text-light-primary tabular-nums">
                        {formatCurrency(alert.targetPrice)}
                        {t('common.perQtl')}
                      </span>
                    </div>
                    <div className="flex justify-between text-body-sm">
                      <span className="text-light-on-surface-variant">{t('alerts.currentPrice')}</span>
                      <span className="font-label text-label-md text-light-on-surface tabular-nums">
                        {alert.currentPrice
                          ? `${formatCurrency(alert.currentPrice)}${t('common.perQtl')}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => toggleAlert(alert)}
                    className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                  >
                    {alert.enabled ? t('alerts.disable') : t('alerts.enable')}
                  </button>
                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => openEdit(alert)}
                      aria-label={`${t('common.edit')} ${alert.cropName}`}
                      className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                        edit
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(alert)}
                      aria-label={`${t('common.delete')} ${alert.cropName}`}
                      className="p-gutter-xs rounded text-light-on-surface-variant hover:text-light-error cursor-pointer"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                </footer>
              </article>
            );
          })}
        </section>
      ) : (
        <EmptyState
          title={t('alerts.noAlerts')}
          message={t('alerts.noAlertsHint')}
          icon="notifications_off"
          action={
            <Button icon="add_alert" onClick={openCreate}>
              {t('alerts.createAlert')}
            </Button>
          }
        />
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <article className="lg:col-span-8 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('alerts.alertHistory')}
          </h3>
          {history.length ? (
            <div className="divide-y divide-light-outline-variant">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div>
                    <p className="font-title text-title-md text-light-on-surface">
                      {item.cropName} · {item.mandi}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {t('alerts.triggeredOn', { date: formatDate(item.triggeredAt) })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-label text-label-lg text-light-primary tabular-nums">
                      {formatCurrency(item.triggeredPrice)}
                      {t('common.perQtl')}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {t('alerts.targetPrice')}: {formatCurrency(item.targetPrice)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title={t('alerts.noHistory')} icon="history" />
          )}
        </article>

        <article className="lg:col-span-4 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-base">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {t('alerts.notificationPreferences')}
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
      </section>

      {formState && (
        <AlertFormModal
          isOpen
          onClose={() => setFormState(null)}
          mode={formState.mode}
          alert={formState.alert}
        />
      )}

      <ConfirmDialog
        isOpen={confirmModal.isOpen}
        title={t('alerts.deleteConfirmTitle')}
        message={t('alerts.deleteConfirmMessage')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          confirmModal.close();
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
