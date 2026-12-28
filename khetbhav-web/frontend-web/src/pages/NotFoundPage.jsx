import { Link } from 'react-router-dom';
import { useTranslation } from '../context/SettingsContext';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center gap-gutter-base py-gutter-xl text-center">
      <span className="material-symbols-outlined text-light-on-surface-variant" style={{ fontSize: '40px' }} aria-hidden="true">
        explore_off
      </span>
      <h2 className="font-headline text-headline-lg text-light-on-surface">{t('notFound.title')}</h2>
      <p className="font-body text-body-md text-light-on-surface-variant">{t('notFound.message')}</p>
      <Link
        to="/"
        className="inline-flex items-center gap-gutter-sm px-gutter-base py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
      >
        <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
          home
        </span>
        {t('notFound.goHome')}
      </Link>
    </div>
  );
}
