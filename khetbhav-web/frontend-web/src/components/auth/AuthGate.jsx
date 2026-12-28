import { useEffect, useState } from 'react';
import { useMockProvider } from '../../config/env';
import { AUTH_CONFIGURED, onAuthChanged } from '../../services/auth/authService';
import { useTranslation } from '../../context/SettingsContext';
import { LoadingState } from '../common/StateViews';
import AuthScreen from './AuthScreen';

/**
 * Gates the application on auth state. The backend owns all Firebase
 * configuration; the browser only ever calls the Express API (VITE_API_BASE_URL).
 * Auth state is derived from the locally stored ID/refresh tokens. While auth resolves
 * a loading state is shown; when unauthenticated the sign-in screen replaces
 * the app. The mock provider is handled without any gating so unit tests
 * keep working.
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
