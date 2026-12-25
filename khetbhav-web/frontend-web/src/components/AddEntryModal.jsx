import { useState } from 'react';

export default function AddEntryModal({ isOpen, onClose, onAddEntry }) {
  const [type, setType] = useState('expense');
  const [crop, setCrop] = useState('Wheat');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!description.trim() || !numericAmount || numericAmount <= 0) {
      onClose();
      return;
    }

    onAddEntry({
      id: `tx-${Date.now()}`,
      description: description.trim(),
      crop,
      category: type === 'income' ? 'Crop Sale' : 'Farming Input',
      date: '25 Dec 2026',
      type,
      amount: numericAmount,
    });

    setDescription('');
    setAmount('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-base bg-light-on-surface/50"
    >
      <div className="w-full max-w-md bg-light-surface-container border border-light-outline-variant rounded-md shadow-md p-gutter-lg flex flex-col gap-gutter-base">
        <header className="flex items-center justify-between">
          <h3 id="entry-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            Add New Entry
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-gutter-xs rounded text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div>
            <label htmlFor="entry-type" className="block font-label text-label-md text-light-on-surface mb-1">
              Entry Type
            </label>
            <select
              id="entry-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md py-2 px-3 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="expense">Farming Expense</option>
              <option value="income">Crop Sale (Income)</option>
            </select>
          </div>

          <div>
            <label htmlFor="entry-crop" className="block font-label text-label-md text-light-on-surface mb-1">
              Crop
            </label>
            <select
              id="entry-crop"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md py-2 px-3 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            >
              <option value="Wheat">Wheat (Lokwan)</option>
              <option value="Onion">Onion (Red Nashik)</option>
              <option value="Tomato">Tomato (Hybrid)</option>
            </select>
          </div>

          <div>
            <label htmlFor="entry-desc" className="block font-label text-label-md text-light-on-surface mb-1">
              Description
            </label>
            <input
              id="entry-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Urea Fertilizer (4 Bags)"
              className="w-full rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md py-2 px-3 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="entry-amount" className="block font-label text-label-md text-light-on-surface mb-1">
              Amount (₹)
            </label>
            <input
              id="entry-amount"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="2500"
              className="w-full rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md py-2 px-3 tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <div className="pt-gutter-sm flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-base py-2 rounded border border-light-outline-variant bg-light-surface-container text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-base py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-secondary-container cursor-pointer"
            >
              Save Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
