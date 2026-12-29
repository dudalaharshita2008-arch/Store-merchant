import { useEffect, useState } from 'react';
import { Modal } from '../shared/Modal';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export function RestockModal({ open, onClose, brands = [], initialBrandId = '', onSuccess }) {
  const toast = useToast();
  const [brandId, setBrandId] = useState(initialBrandId);
  const [quantity, setQuantity] = useState('10');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setBrandId(initialBrandId || brands[0]?.id || '');
      setQuantity('10');
      setNotes('');
      setError('');
    }
  }, [open, initialBrandId, brands]);

  const selectedBrand = brands.find((b) => b.id === brandId);
  const qtyNum = Number(quantity || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!brandId) {
      setError('Please select a rice brand.');
      return;
    }
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError('Please enter a positive whole number of bags.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/stock/restock', {
        brand_id: brandId,
        quantity: qtyNum,
        notes,
      });
      toast.success(res.message || 'Great! Your stock is updated.');
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update stock.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Restock Rice Bags"
      subtitle="Add newly arrived bags to your available warehouse stock."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Rice Brand
          </label>
          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
          >
            <option value="">Select a rice brand</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} (Current: {b.available_quantity} bags)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Bags to Add
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
          />
        </div>

        {selectedBrand && (
          <div className="rounded-xl bg-brand-50 p-3.5 text-xs text-brand-900">
            New available stock will be{' '}
            <strong className="tabular-nums">
              {selectedBrand.available_quantity + (qtyNum > 0 ? qtyNum : 0)} bags
            </strong>
            .
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Morning warehouse count adjustment"
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !selectedBrand}
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {submitting ? 'Updating Stock...' : 'Add Stock'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
