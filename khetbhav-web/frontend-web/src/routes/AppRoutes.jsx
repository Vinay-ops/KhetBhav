import { Route, Routes } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import DashboardPage from '../pages/DashboardPage';
import MyCropsPage from '../pages/MyCropsPage';
import CropDiaryPage from '../pages/CropDiaryPage';
import MandiPricesPage from '../pages/MandiPricesPage';
import ProfitAnalysisPage from '../pages/ProfitAnalysisPage';
import PriceAlertsPage from '../pages/PriceAlertsPage';
import SettingsPage from '../pages/SettingsPage';
import NotFoundPage from '../pages/NotFoundPage';
import { ROUTES } from './paths';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path={ROUTES.crops} element={<MyCropsPage />} />
        <Route path={ROUTES.diary} element={<CropDiaryPage />} />
        <Route path={ROUTES.mandi} element={<MandiPricesPage />} />
        <Route path={ROUTES.analytics} element={<ProfitAnalysisPage />} />
        <Route path={ROUTES.alerts} element={<PriceAlertsPage />} />
        <Route path={ROUTES.settings} element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
