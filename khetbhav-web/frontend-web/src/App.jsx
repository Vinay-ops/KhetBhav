import { useMemo, useState } from 'react';
import AddEntryModal from './components/AddEntryModal';
import CropCard from './components/CropCard';
import FinancialChart from './components/FinancialChart';
import Header from './components/Header';
import MandiSnapshot from './components/MandiSnapshot';
import Sidebar from './components/Sidebar';
import StatCard from './components/StatCard';
import TransactionsTable from './components/TransactionsTable';
import WelcomeSection from './components/WelcomeSection';
import {
  ACTIVE_CROPS,
  FINANCIAL_STATS,
  INITIAL_TRANSACTIONS,
} from './data/dashboardData';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('dashboard');
  const [language, setLanguage] = useState('en');
  const [season, setSeason] = useState('rabi-2025-26');
  const [searchQuery, setSearchQuery] = useState('');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return transactions;
    return transactions.filter(
      (tx) =>
        tx.description.toLowerCase().includes(query) ||
        tx.crop.toLowerCase().includes(query) ||
        tx.category.toLowerCase().includes(query)
    );
  }, [transactions, searchQuery]);

  const handleAddEntry = (newEntry) => {
    setTransactions((prev) => [newEntry, ...prev]);
  };

  return (
    <div className="min-h-screen flex bg-light-surface text-light-on-surface font-body antialiased">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeNav={activeNav}
        onSelectNav={setActiveNav}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          language={language}
          onLanguageChange={setLanguage}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto p-gutter-base sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <WelcomeSection
            season={season}
            onSeasonChange={setSeason}
            onOpenEntryModal={() => setEntryModalOpen(true)}
          />

          {/* Financial Overview Cards */}
          <section
            aria-label="Financial Overview"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-base lg:gap-gutter-lg items-stretch"
          >
            {FINANCIAL_STATS.map((stat) => (
              <StatCard key={stat.id} {...stat} />
            ))}
          </section>

          {/* Financial Performance Chart & Mandi Price Snapshot */}
          <section
            aria-label="Financial Analytics and Mandi Snapshot"
            className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch"
          >
            <FinancialChart />
            <MandiSnapshot />
          </section>

          {/* My Active Crops */}
          <section aria-labelledby="active-crops-heading" className="flex flex-col gap-gutter-base">
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="active-crops-heading"
                  className="font-headline text-headline-md text-light-on-surface"
                >
                  My Active Crops
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Crop-wise expenses and current seasonal performance
                </p>
              </div>
              <a
                href="#my-crops"
                className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg"
              >
                <span>All Crops</span>
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '18px' }}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-base lg:gap-gutter-lg items-stretch">
              {ACTIVE_CROPS.map((crop) => (
                <CropCard key={crop.id} crop={crop} />
              ))}
            </div>
          </section>

          {/* Recent Transactions */}
          <TransactionsTable transactions={filteredTransactions} />
        </main>
      </div>

      <AddEntryModal
        isOpen={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        onAddEntry={handleAddEntry}
      />
    </div>
  );
}
