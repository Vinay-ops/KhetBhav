import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: 'bg-light-primary-container border-light-secondary text-light-on-primary-container',
    icon: 'check_circle',
  },
  error: {
    container: 'bg-light-error-container border-light-error text-light-on-error-container',
    icon: 'error',
  },
  info: {
    container: 'bg-light-surface-container border-light-outline-variant text-light-on-surface',
    icon: 'info',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const pushToast = useCallback(
    (message, variant = 'success', duration = 3200) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      timers.current.set(
        id,
        setTimeout(() => dismissToast(id), duration)
      );
      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const currentTimers = timers.current;
    return () => {
      currentTimers.forEach((timer) => clearTimeout(timer));
      currentTimers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      toasts,
      pushToast,
      dismissToast,
      success: (message) => pushToast(message, 'success'),
      error: (message) => pushToast(message, 'error', 5000),
      info: (message) => pushToast(message, 'info'),
    }),
    [toasts, pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-gutter-sm max-w-sm pointer-events-none"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.variant] || TOAST_STYLES.info;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-gutter-sm rounded-md border px-gutter-base py-gutter-md shadow-md ${style.container}`}
            >
              <span
                className="material-symbols-outlined shrink-0"
                style={{ fontSize: '20px' }}
                aria-hidden="true"
              >
                {style.icon}
              </span>
              <p className="font-body text-body-md flex-1">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside a ToastProvider');
  return context;
}

export default ToastContext;
