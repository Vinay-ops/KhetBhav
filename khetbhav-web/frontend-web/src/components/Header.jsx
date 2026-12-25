import { USER_PROFILE } from '../data/dashboardData';

export default function Header({
  onOpenSidebar,
  language,
  onLanguageChange,
  searchQuery,
  onSearchChange,
}) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-light-surface-container border-b border-light-outline-variant px-gutter-base lg:px-gutter-xl flex items-center justify-between gap-gutter-base">
      <div className="flex items-center gap-gutter-md min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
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
            <span className="font-label text-label-sm">KhetBhav</span>
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">
              chevron_right
            </span>
            <span className="font-label text-label-sm text-light-on-surface">Dashboard</span>
          </nav>
          <h1 className="font-headline text-headline-sm text-light-on-surface sm:hidden">
            Dashboard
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
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search crops, expenses, or mandis"
            placeholder="Search crops, expenses, mandis..."
            className="w-full pl-9 pr-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </div>

        {/* Language Selector */}
        <div className="relative">
          <label htmlFor="language-select" className="sr-only">
            Select Language
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-md py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none cursor-pointer"
          >
            <option value="en">English</option>
            <option value="mr">मराठी (Marathi)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        {/* Notification Icon */}
        <button
          type="button"
          aria-label="Notifications (2 unread)"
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

        {/* Profile Dropdown */}
        <button
          type="button"
          aria-label={`Account menu for ${USER_PROFILE.name}`}
          className="inline-flex items-center gap-gutter-sm pl-1.5 pr-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
        >
          <img
            src={USER_PROFILE.avatarUrl}
            alt=""
            className="w-7 h-7 rounded-full object-cover"
          />
          <span className="hidden sm:inline font-label text-label-md text-light-on-surface">
            {USER_PROFILE.shortName}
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
