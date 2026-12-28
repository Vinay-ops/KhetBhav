import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { mandiService } from '../services/mandi/mandiService';
import { useToast } from './ToastContext';

const MandiContext = createContext(null);

export function MandiProvider({ children }) {
  const [rates, setRates] = useState([]);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const toast = useToast();

  const loadMandi = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const [rateList, historyList] = await Promise.all([
        mandiService.list(),
        mandiService.listHistory(),
      ]);
      setRates(rateList);
      setHistory(historyList);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadMandi();
  }, [loadMandi]);

  const addRate = useCallback(async (payload) => {
    try {
      const created = await mandiService.create(payload);
      setRates((prev) => [created, ...prev]);
      toast.success('toast.priceAdded');
      return created;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const updateRate = useCallback(async (id, patch) => {
    try {
      const updated = await mandiService.update(id, patch);
      setRates((prev) => prev.map((rate) => (rate.id === id ? updated : rate)));
      toast.success('toast.priceAdded');
      return updated;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const deleteRate = useCallback(async (id) => {
    try {
      await mandiService.remove(id);
      setRates((prev) => prev.filter((rate) => rate.id !== id));
      toast.success('toast.entryDeleted');
      return true;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const value = useMemo(
    () => ({ rates, history, status, error, loadMandi, addRate, updateRate, deleteRate }),
    [rates, history, status, error, loadMandi, addRate, updateRate, deleteRate]
  );

  return <MandiContext.Provider value={value}>{children}</MandiContext.Provider>;
}

export function useMandi() {
  const context = useContext(MandiContext);
  if (!context) throw new Error('useMandi must be used inside a MandiProvider');
  return context;
}

export default MandiContext;
