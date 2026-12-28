import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../constants/app';
import { useSettings, useTranslation } from '../context/SettingsContext';
import { useAlerts } from '../context/AlertsContext';

export default function Sidebar({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { profile } = useSettings();
  const { alerts } = useAlerts();

  const activeAlertCount = alerts.filter((alert) => alert.enabled).length;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-light-on-surface/40 z-30 lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 min-h-screen bg-light-surface-container border-r border-light-outline-variant flex flex-col justify-between transform lg:translate-x-0 lg:static lg:shrink-0 transition-transform duration-surface-enter ease-surface-enter ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col">
          {/* Brand Identity */}
          <div className="h-16 px-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
            <NavLink
              to="/"
              onClick={onClose}
              className="flex items-center gap-gutter-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
            >
              <div className="w-9 h-9 rounded bg-light-primary flex items-center justify-center shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3C7.5 3 4 6.5 4 11C4 15.5 7.5 19 12 19C16.5 19 20 15.5 20 11"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 19V9M12 9C12 6.5 14.5 4 19 4C19 8.5 16.5 11 12 11"
                    stroke="#84CC16"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-headline-sm text-light-on-surface leading-none">
                  {t('app.name')}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant mt-0.5">
                  {t('app.tagline')}
                </span>
              </div>
            </NavLink>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('header.closeMenu')}
              className="lg:hidden p-gutter-xs rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-gutter-base flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const badgeCount = item.id === 'alerts' ? activeAlertCount : item.badgeCount;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                    }`
                  }
                >
                  <div className="flex items-center gap-gutter-md">
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: '20px' }}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg">{t(item.labelKey)}</span>
                  </div>
                  {badgeCount ? (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-gutter-xs rounded-full bg-light-primary-container text-light-on-primary-container tabular-nums">
                      <span className="font-label text-label-sm">{badgeCount}</span>
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile Section */}
        <div className="p-gutter-base border-t border-light-outline-variant">
          <div className="flex items-center gap-gutter-md p-gutter-sm rounded bg-light-surface border border-light-outline-variant">
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-light-surface-container-high flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-light-on-surface-variant" style={{ fontSize: '20px' }} aria-hidden="true">
                  person
                </span>
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-title text-title-md text-light-on-surface truncate">
                {profile?.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                {profile?.village ? `${profile.village}, ${profile.district}` : profile?.district}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
