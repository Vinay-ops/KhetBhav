import { useState } from 'react';
import Button from '../common/Button';
import { TextField } from '../common/FormFields';
import { useTranslation } from '../../context/SettingsContext';
import { signInWithEmail, signUpWithEmail } from '../../services/auth/authService';

/**
 * Firebase email/password sign-in / sign-up screen. Matches the approved
 * design system (palette, typography, spacing, Tailwind v4 tokens).
 */
export default function AuthScreen() {
  const { t } = useTranslation();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorKey, setErrorKey] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorKey(null);

    if (!email.trim() || !password) {
      setErrorKey('auth.errors.required');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignUp) await signUpWithEmail(email.trim(), password);
      else await signInWithEmail(email.trim(), password);
      // AuthGate reacts to the auth-state change and swaps in the app.
    } catch (error) {
      setErrorKey(error?.messageKey || 'auth.errors.generic');
      setSubmitting(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp((prev) => !prev);
    setErrorKey(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-light-surface p-gutter-base">
      <div className="w-full max-w-md bg-light-surface-container border border-light-outline-variant rounded-md shadow-sm p-gutter-xl flex flex-col gap-gutter-lg">
        {/* Brand identity */}
        <div className="flex items-center gap-gutter-md justify-center">
          <div className="w-11 h-11 rounded bg-light-primary flex items-center justify-center shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
            <span className="font-headline text-headline-md text-light-on-surface leading-none">
              {t('app.name')}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant mt-1">
              {t('app.tagline')}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs text-center">
          <h1 className="font-headline text-headline-md text-light-on-surface">
            {isSignUp ? t('auth.signUpTitle') : t('auth.signInTitle')}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {isSignUp ? t('auth.signUpSubtitle') : t('auth.signInSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-base" noValidate>
          <TextField
            id="auth-email"
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            id="auth-password"
            label={t('auth.password')}
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {errorKey && (
            <div
              role="alert"
              className="flex items-start gap-gutter-sm rounded border border-light-error bg-light-error-container px-gutter-base py-gutter-sm"
            >
              <span
                className="material-symbols-outlined text-light-error shrink-0"
                style={{ fontSize: '18px' }}
                aria-hidden="true"
              >
                error
              </span>
              <p className="font-body text-body-sm text-light-on-error-container">{t(errorKey)}</p>
            </div>
          )}

          <Button
            type="submit"
            icon="login"
            disabled={submitting}
            className="w-full justify-center"
          >
            {submitting
              ? t('auth.submitting')
              : isSignUp
                ? t('auth.createAccount')
                : t('auth.signIn')}
          </Button>
        </form>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center">
          {isSignUp ? t('auth.haveAccount') : t('auth.noAccount')}{' '}
          <button
            type="button"
            onClick={toggleMode}
            className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
          >
            {isSignUp ? t('auth.signIn') : t('auth.createAccount')}
          </button>
        </p>
      </div>
    </div>
  );
}
