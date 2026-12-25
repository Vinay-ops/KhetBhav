export default function WelcomeSection({ season, onSeasonChange, onOpenEntryModal }) {
  return (
    <section
      aria-labelledby="welcome-heading"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-base"
    >
      <div>
        <h2 id="welcome-heading" className="font-headline text-headline-lg text-light-on-surface">
          Namaskar, Vinay!
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant mt-1">
          Here&apos;s your farming financial overview.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <div>
          <label htmlFor="season-select" className="sr-only">
            Select Crop Season
          </label>
          <select
            id="season-select"
            value={season}
            onChange={(e) => onSeasonChange(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-lg py-2 pl-3 pr-9 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none cursor-pointer"
          >
            <option value="rabi-2025-26">Rabi 2025-26 (Current)</option>
            <option value="kharif-2025">Kharif 2025</option>
            <option value="annual-2025-26">Full Year 2025-26</option>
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
          <span className="font-label text-label-lg">Add New Entry</span>
        </button>
      </div>
    </section>
  );
}
