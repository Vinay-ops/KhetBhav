import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { cropsService } from '../services/crops/cropsService';
import { useToast } from './ToastContext';

const CropsContext = createContext(null);

export function CropsProvider({ children }) {
  const [crops, setCrops] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const toast = useToast();

  const loadCrops = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const data = await cropsService.list();
      setCrops(data);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadCrops();
  }, [loadCrops]);

  const addCrop = useCallback(async (payload) => {
    try {
      const created = await cropsService.create(payload);
      setCrops((prev) => [created, ...prev]);
      toast.success('toast.cropAdded');
      return created;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const updateCrop = useCallback(async (id, patch) => {
    try {
      const updated = await cropsService.update(id, patch);
      setCrops((prev) => prev.map((crop) => (crop.id === id ? updated : crop)));
      toast.success('toast.cropUpdated');
      return updated;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const deleteCrop = useCallback(async (id) => {
    try {
      await cropsService.remove(id);
      setCrops((prev) => prev.filter((crop) => crop.id !== id));
      toast.success('toast.cropDeleted');
      return true;
    } catch (err) {
      toast.error('toast.error');
      throw err;
    }
  }, [toast]);

  const value = useMemo(
    () => ({ crops, status, error, loadCrops, addCrop, updateCrop, deleteCrop }),
    [crops, status, error, loadCrops, addCrop, updateCrop, deleteCrop]
  );

  return <CropsContext.Provider value={value}>{children}</CropsContext.Provider>;
}

export function useCrops() {
  const context = useContext(CropsContext);
  if (!context) throw new Error('useCrops must be used inside a CropsProvider');
  return context;
}

export default CropsContext;
