import { SEASONS } from '../constants/app';
import { useTranslation } from '../context/SettingsContext';

export default function WelcomeSection({ name, season, onSeasonChange, onOpenEntryModal }) {
  const { t } = useTranslation();

  return (
    <section
      aria-labelledby="welcome-heading"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-base"
    >
      <div>
        <h2 id="welcome-heading" className="font-headline text-headline-lg text-light-on-surface">
          {t('dashboard.greeting', { name: name || '' })}
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          {t('dashboard.subtitle')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <div>
          <label htmlFor="season-select" className="sr-only">
            {t('dashboard.selectSeason')}
          </label>
          <select
            id="season-select"
            value={season}
            onChange={(event) => onSeasonChange(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-lg py-2 pl-3 pr-9 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none cursor-pointer"
          >
            <option value="all">{t('season.all')}</option>
            {SEASONS.map((item) => (
              <option key={item.id} value={item.id}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenEntryModal}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-base py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-on-secondary-container active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary focus-visible:ring-offset-2 transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            add
          </span>
          <span className="font-label text-label-lg">{t('dashboard.addNewEntry')}</span>
        </button>
      </div>
    </section>
  );
}
