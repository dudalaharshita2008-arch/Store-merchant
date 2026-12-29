import { useEffect, useState } from 'react';
import { Modal } from '../shared/Modal';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../utils/formatters';

export function RecordSaleModal({ open, onClose, brands = [], initialBrandId = '', onSuccess }) {
  const toast = useToast();
  const [brandId, setBrandId] = useState(initialBrandId);
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setBrandId(initialBrandId || brands[0]?.id || '');
      setQuantity('1');
      setNotes('');
      setError('');
    }
  }, [open, initialBrandId, brands]);

  const selectedBrand = brands.find((b) => b.id === brandId);
  const qtyNum = Number(quantity || 0);
  const remainingStock = selectedBrand ? selectedBrand.available_quantity - qtyNum : 0;
  const saleTotal = selectedBrand ? qtyNum * Number(selectedBrand.price_per_bag || 0) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!brandId) {
      setError('Please select a rice brand.');
      return;
    }
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError('Please enter a valid whole number of bags greater than 0.');
      return;
    }
    if (selectedBrand && qtyNum > selectedBrand.available_quantity) {
      setError(`Only ${selectedBrand.available_quantity} bags available in stock.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/stock/sale', {
        brand_id: brandId,
        quantity: qtyNum,
        notes,
      });
      toast.success(res.message || 'Great! Your stock is updated.');
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not record sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Rice Sale"
      subtitle="Deduct sold bags from inventory and update your store ledger."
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
                {b.name} ({b.available_quantity} bags left · {formatCurrency(b.price_per_bag)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Bags Sold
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
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-stone-50 p-3.5 text-xs">
            <div>
              <p className="text-stone-500">Available</p>
              <p className="mt-0.5 text-sm font-bold text-stone-900 tabular-nums">
                {selectedBrand.available_quantity} bags
              </p>
            </div>
            <div>
              <p className="text-stone-500">Remaining</p>
              <p
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  remainingStock < 0 ? 'text-red-600' : 'text-brand-700'
                }`}
              >
                {remainingStock} bags
              </p>
            </div>
            <div>
              <p className="text-stone-500">Sale Value</p>
              <p className="mt-0.5 text-sm font-bold text-stone-900 tabular-nums">
                {formatCurrency(saleTotal > 0 ? saleTotal : 0)}
              </p>
            </div>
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
            placeholder="e.g., Retail customer cash sale"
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
            disabled={submitting || !selectedBrand || remainingStock < 0}
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {submitting ? 'Saving Sale...' : 'Save Sale'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
