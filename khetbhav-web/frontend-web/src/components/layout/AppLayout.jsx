import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../Sidebar';
import Header from '../Header';
import { NAV_ITEMS } from '../../constants/app';
import { useTranslation } from '../../context/SettingsContext';

/**
 * Application shell: sidebar + header + routed content.
 * The global search query is shared with pages through the router outlet
 * context so individual pages do not need prop drilling.
 */
export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const { t } = useTranslation();

  const pageTitle = useMemo(() => {
    const item = NAV_ITEMS.find((nav) => nav.path === location.pathname);
    return item ? t(item.labelKey) : t('app.name');
  }, [location.pathname, t]);

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface font-body antialiased">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          pageTitle={pageTitle}
          onOpenSidebar={() => setSidebarOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto p-gutter-base sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <Outlet context={{ searchQuery }} />
        </main>
      </div>
    </div>
  );
}
