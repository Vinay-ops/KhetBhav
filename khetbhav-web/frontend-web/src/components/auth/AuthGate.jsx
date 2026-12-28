import { useEffect, useState } from 'react';
import { useMockProvider } from '../../config/env';
import { AUTH_CONFIGURED, onAuthChanged } from '../../services/auth/authService';
import { useTranslation } from '../../context/SettingsContext';
import { LoadingState } from '../common/StateViews';
import AuthScreen from './AuthScreen';

/**
 * Gates the application on Firebase auth state. While auth resolves a loading
 * state is shown; when unauthenticated the sign-in screen replaces the app.
 * The mock provider and disabled-Firebase cases are handled without any gating
 * so unit tests and local development keep working.
 */
export default function AuthGate({ children }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(AUTH_CONFIGURED ? 'loading' : 'ready');
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!AUTH_CONFIGURED) return undefined;
    return onAuthChanged((nextUser) => {
      setUser(nextUser);
      setStatus('ready');
    });
  }, []);

  // Development / test provider: never gate.
  if (useMockProvider) return children;

  // Firebase not configured: surface a clear state instead of inventing creds.
  if (!AUTH_CONFIGURED) return <AuthNotConfigured />;

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface">
        <LoadingState message={t('auth.loading')} />
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return children;
}

function AuthNotConfigured() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex items-center justify-center bg-light-surface p-gutter-base">
      <div className="w-full max-w-md bg-light-surface-container border border-light-outline-variant rounded-md shadow-sm p-gutter-xl flex flex-col items-center gap-gutter-base text-center">
        <span
          className="material-symbols-outlined text-light-warning"
          style={{ fontSize: '32px' }}
          aria-hidden="true"
        >
          key_off
        </span>
        <h1 className="font-headline text-headline-md text-light-on-surface">
          {t('auth.notConfiguredTitle')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t('auth.notConfiguredMessage')}
        </p>
        <div className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-base py-gutter-sm text-left">
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            VITE_FIREBASE_API_KEY
            <br />
            VITE_FIREBASE_AUTH_DOMAIN
            <br />
            VITE_FIREBASE_PROJECT_ID
            <br />
            VITE_FIREBASE_APP_ID
          </span>
        </div>
      </div>
    </div>
  );
}
