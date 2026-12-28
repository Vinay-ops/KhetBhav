import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { diaryService } from '../services/diary/diaryService';
import { useToast } from './ToastContext';

const DiaryContext = createContext(null);

export function DiaryProvider({ children }) {
  const [transactions, setTransactions] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const toast = useToast();

  const loadTransactions = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const data = await diaryService.list();
      setTransactions(data);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const addTransaction = useCallback(async (payload) => {
    try {
      const created = await diaryService.create(payload);
      setTransactions((prev) => [created, ...prev]);
      toast.success(created.type === 'income' ? 'toast.saleAdded' : 'toast.expenseAdded');
      return created;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const updateTransaction = useCallback(async (id, patch) => {
    try {
      const updated = await diaryService.update(id, patch);
      setTransactions((prev) => prev.map((tx) => (tx.id === id ? updated : tx)));
      toast.success('toast.entryUpdated');
      return updated;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const deleteTransaction = useCallback(async (id) => {
    try {
      await diaryService.remove(id);
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      toast.success('toast.entryDeleted');
      return true;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      transactions,
      status,
      error,
      loadTransactions,
      addTransaction,
      updateTransaction,
      deleteTransaction,
    }),
    [transactions, status, error, loadTransactions, addTransaction, updateTransaction, deleteTransaction]
  );

  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>;
}

export function useDiary() {
  const context = useContext(DiaryContext);
  if (!context) throw new Error('useDiary must be used inside a DiaryProvider');
  return context;
}

export default DiaryContext;
