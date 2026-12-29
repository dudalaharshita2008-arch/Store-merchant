import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '../shared/Modal';
import { purchaseSchema } from '../../schemas/validation';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../utils/formatters';

export function PurchaseFormModal({
  open,
  onClose,
  suppliers = [],
  brands = [],
  initialSupplierId = '',
  onSuccess,
}) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplier_id: initialSupplierId || '',
      brand_id: '',
      purchase_date: new Date().toISOString().slice(0, 10),
      bags_quantity: 10,
      weight_per_bag: 25,
      purchase_price_per_bag: 1100,
      paid_amount: 0,
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      const firstBrand = brands[0];
      reset({
        supplier_id: initialSupplierId || suppliers[0]?.id || '',
        brand_id: firstBrand?.id || '',
        purchase_date: new Date().toISOString().slice(0, 10),
        bags_quantity: 10,
        weight_per_bag: firstBrand?.weight_per_bag || 25,
        purchase_price_per_bag: firstBrand?.price_per_bag ? Number(firstBrand.price_per_bag) * 0.85 : 1000,
        paid_amount: 0,
        notes: '',
      });
    }
  }, [open, initialSupplierId, suppliers, brands, reset]);

  const selectedBrandId = watch('brand_id');
  useEffect(() => {
    const brand = brands.find((b) => b.id === selectedBrandId);
    if (brand) {
      setValue('weight_per_bag', Number(brand.weight_per_bag));
    }
  }, [selectedBrandId, brands, setValue]);

  const bags = Number(watch('bags_quantity') || 0);
  const unitPrice = Number(watch('purchase_price_per_bag') || 0);
  const paid = Number(watch('paid_amount') || 0);
  const totalAmount = Math.max(0, Number((bags * unitPrice).toFixed(2)));
  const remainingBalance = Math.max(0, Number((totalAmount - paid).toFixed(2)));

  const onSubmit = async (values) => {
    if (values.paid_amount > totalAmount) {
      toast.error('Amount paid cannot exceed total purchase amount.');
      return;
    }
    try {
      const res = await api.post('/api/purchases', {
        ...values,
        purchase_date: new Date(`${values.purchase_date}T12:00:00Z`).toISOString(),
      });
      toast.success(res.message || 'Purchase recorded and stock updated!');
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not record purchase.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Supplier Purchase"
      subtitle="Automatically adds purchased bags to stock and updates supplier balance."
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Supplier *
            </label>
            <select
              {...register('supplier_id')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplier_name} {s.business_name ? `(${s.business_name})` : ''}
                </option>
              ))}
            </select>
            {errors.supplier_id && (
              <p className="mt-1 text-xs text-red-600">{errors.supplier_id.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Rice Brand *
            </label>
            <select
              {...register('brand_id')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            >
              <option value="">Select rice brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.weight_per_bag} {b.weight_unit})
                </option>
              ))}
            </select>
            {errors.brand_id && (
              <p className="mt-1 text-xs text-red-600">{errors.brand_id.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Purchase Date
            </label>
            <input
              type="date"
              {...register('purchase_date')}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Bags Purchased *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              {...register('bags_quantity')}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.bags_quantity && (
              <p className="mt-1 text-xs text-red-600">{errors.bags_quantity.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Weight / Bag
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              {...register('weight_per_bag')}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.weight_per_bag && (
              <p className="mt-1 text-xs text-red-600">{errors.weight_per_bag.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Purchase Price / Bag (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              {...register('purchase_price_per_bag')}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.purchase_price_per_bag && (
              <p className="mt-1 text-xs text-red-600">{errors.purchase_price_per_bag.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Initial Cash Paid Now (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              {...register('paid_amount')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-stone-500">
              Leave 0 to pay the supplier later via UPI, Bank Transfer, or Cash.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="Invoice # or transport details"
              {...register('notes')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Live Calculated Totals */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-stone-500">Total Purchase Amount</p>
            <p className="mt-0.5 text-lg font-extrabold text-stone-900 tabular-nums">
              {formatCurrency(totalAmount)}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Initial Paid</p>
            <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
              {formatCurrency(paid)}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Remaining Supplier Balance</p>
            <p className="mt-0.5 text-lg font-extrabold text-amber-700 tabular-nums">
              {formatCurrency(remainingBalance)}
            </p>
          </div>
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
            disabled={isSubmitting || paid > totalAmount}
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving Purchase...' : 'Save Purchase'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
