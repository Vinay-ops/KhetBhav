import TransactionFormModal from './diary/TransactionFormModal';

/**
 * Dashboard quick-add wrapper. Delegates to the shared TransactionFormModal so
 * the expense / sale form logic lives in one place.
 */
export default function AddEntryModal({ isOpen, onClose, initialType = 'expense' }) {
  return (
    <TransactionFormModal
      isOpen={isOpen}
      onClose={onClose}
      mode="create"
      initialType={initialType}
    />
  );
}
