import { LANGUAGES } from '../constants/app';
import { useSettings, useTranslation } from '../context/SettingsContext';

export default function Header({ pageTitle = 'Dashboard', onOpenSidebar, searchQuery = '', onSearchChange }) {
  const { t, language, setLanguage } = useTranslation();
  const { profile } = useSettings();

  return (
    <header className="sticky top-0 z-20 h-16 bg-light-surface-container border-b border-light-outline-variant px-gutter-base lg:px-gutter-xl flex items-center justify-between gap-gutter-base">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label={t('header.openMenu')}
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
            menu
          </span>
        </button>

        <div className="flex flex-col min-w-0">
          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-gutter-xs text-light-on-surface-variant"
          >
            <span className="font-label text-label-sm">{t('app.name')}</span>
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">
              chevron_right
            </span>
            <span className="font-label text-label-sm text-light-on-surface">{pageTitle}</span>
          </nav>
          <h1 className="font-headline text-headline-sm text-light-on-surface sm:hidden">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Header Right Controls */}
      <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
        {/* Search Field */}
        <div className="hidden md:flex items-center relative w-64">
          <span
            className="material-symbols-outlined absolute left-3 text-light-on-surface-variant pointer-events-none"
            style={{ fontSize: '18px' }}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange?.(event.target.value)}
            aria-label={t('header.searchLabel')}
            placeholder={t('header.searchPlaceholder')}
            className="w-full pl-9 pr-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </div>

        {/* Language Selector */}
        <div className="relative">
          <label htmlFor="language-select" className="sr-only">
            {t('header.selectLanguage')}
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-md py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none cursor-pointer"
          >
            {LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nativeLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Notification Icon */}
        <button
          type="button"
          aria-label={t('header.notifications')}
          className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
            notifications
          </span>
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-light-secondary"
          />
        </button>

        {/* Profile */}
        <button
          type="button"
          aria-label={t('header.accountMenu', { name: profile?.name })}
          className="inline-flex items-center gap-gutter-sm pl-1.5 pr-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
        >
          {profile?.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
          ) : (
            <span className="w-7 h-7 rounded-full bg-light-surface-container-high flex items-center justify-center">
              <span className="material-symbols-outlined text-light-on-surface-variant" style={{ fontSize: '18px' }} aria-hidden="true">
                person
              </span>
            </span>
          )}
          <span className="hidden sm:inline font-label text-label-md text-light-on-surface">
            {profile?.shortName || profile?.name}
          </span>
          <span
            className="material-symbols-outlined text-light-on-surface-variant"
            style={{ fontSize: '18px' }}
            aria-hidden="true"
          >
            expand_more
          </span>
        </button>
      </div>
    </header>
  );
}
