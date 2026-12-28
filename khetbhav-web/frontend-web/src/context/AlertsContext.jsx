import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { alertsService } from '../services/alerts/alertsService';
import { useToast } from './ToastContext';

const AlertsContext = createContext(null);

export function AlertsProvider({ children }) {
  const [alerts, setAlerts] = useState([]);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const toast = useToast();

  const loadAlerts = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const [alertList, historyList] = await Promise.all([
        alertsService.list(),
        alertsService.listHistory(),
      ]);
      setAlerts(alertList);
      setHistory(historyList);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const addAlert = useCallback(async (payload) => {
    try {
      const created = await alertsService.create(payload);
      setAlerts((prev) => [created, ...prev]);
      toast.success('toast.alertCreated');
      return created;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const updateAlert = useCallback(async (id, patch) => {
    try {
      const updated = await alertsService.update(id, patch);
      setAlerts((prev) => prev.map((alert) => (alert.id === id ? updated : alert)));
      toast.success('toast.alertUpdated');
      return updated;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const deleteAlert = useCallback(async (id) => {
    try {
      await alertsService.remove(id);
      setAlerts((prev) => prev.filter((alert) => alert.id !== id));
      toast.success('toast.alertDeleted');
      return true;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      alerts,
      history,
      status,
      error,
      loadAlerts,
      addAlert,
      updateAlert,
      deleteAlert,
    }),
    [alerts, history, status, error, loadAlerts, addAlert, updateAlert, deleteAlert]
  );

  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>;
}

export function useAlerts() {
  const context = useContext(AlertsContext);
  if (!context) throw new Error('useAlerts must be used inside an AlertsProvider');
  return context;
}

export default AlertsContext;
