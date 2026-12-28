import { BrowserRouter } from 'react-router-dom';
import { SettingsProvider } from './context/SettingsContext';
import { ToastProvider } from './context/ToastContext';
import { CropsProvider } from './context/CropsContext';
import { DiaryProvider } from './context/DiaryContext';
import { MandiProvider } from './context/MandiContext';
import { AlertsProvider } from './context/AlertsContext';
import AuthGate from './components/auth/AuthGate';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <AuthGate>
          <CropsProvider>
            <DiaryProvider>
              <MandiProvider>
                <AlertsProvider>
                  <BrowserRouter>
                    <AppRoutes />
                  </BrowserRouter>
                </AlertsProvider>
              </MandiProvider>
            </DiaryProvider>
          </CropsProvider>
        </AuthGate>
      </ToastProvider>
    </SettingsProvider>
  );
}
