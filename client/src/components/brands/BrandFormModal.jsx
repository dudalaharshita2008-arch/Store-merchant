import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '../shared/Modal';
import { brandSchema } from '../../schemas/validation';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export function BrandFormModal({ open, onClose, brand = null, onSuccess }) {
  const toast = useToast();
  const isEditing = Boolean(brand);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(brandSchema),
    defaultValues: {
      name: '',
      price_per_bag: 1200,
      weight_per_bag: 25,
      weight_unit: 'kg',
      available_quantity: 0,
      sold_quantity: 0,
      low_stock_threshold: 10,
      description: '',
    },
  });

  useEffect(() => {
    if (open) {
      reset(
        brand
          ? {
              name: brand.name,
              price_per_bag: brand.price_per_bag,
              weight_per_bag: brand.weight_per_bag,
              weight_unit: brand.weight_unit || 'kg',
              available_quantity: brand.available_quantity,
              sold_quantity: brand.sold_quantity,
              low_stock_threshold: brand.low_stock_threshold,
              description: brand.description || '',
            }
          : {
              name: '',
              price_per_bag: '',
              weight_per_bag: 25,
              weight_unit: 'kg',
              available_quantity: 0,
              sold_quantity: 0,
              low_stock_threshold: 10,
              description: '',
            }
      );
    }
  }, [open, brand, reset]);

  const onSubmit = async (values) => {
    try {
      if (isEditing) {
        await api.put(`/api/brands/${brand.id}`, values);
        toast.success('Rice brand updated successfully!');
      } else {
        await api.post('/api/brands', values);
        toast.success('Great! Your new rice brand has been added.');
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Unable to save rice brand.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit ${brand.name}` : 'Add Rice Brand'}
      subtitle="Enter bag weight, selling price, and stock thresholds."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Brand Name
          </label>
          <input
            type="text"
            placeholder="e.g., Sona Masoori Premium"
            {...register('name')}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Price Per Bag (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="1450"
              {...register('price_per_bag')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.price_per_bag && (
              <p className="mt-1 text-xs text-red-600">{errors.price_per_bag.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Weight Per Bag
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              {...register('weight_per_bag')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.weight_per_bag && (
              <p className="mt-1 text-xs text-red-600">{errors.weight_per_bag.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Unit
            </label>
            <select
              {...register('weight_unit')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            >
              <option value="kg">kg (Kilograms)</option>
              <option value="lb">lb (Pounds)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Available Bags
            </label>
            <input
              type="number"
              min="0"
              step="1"
              {...register('available_quantity')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.available_quantity && (
              <p className="mt-1 text-xs text-red-600">{errors.available_quantity.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Sold Bags
            </label>
            <input
              type="number"
              min="0"
              step="1"
              {...register('sold_quantity')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.sold_quantity && (
              <p className="mt-1 text-xs text-red-600">{errors.sold_quantity.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Low-Stock Alert At
            </label>
            <input
              type="number"
              min="0"
              step="1"
              {...register('low_stock_threshold')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
            {errors.low_stock_threshold && (
              <p className="mt-1 text-xs text-red-600">{errors.low_stock_threshold.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Description (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="e.g., Aged 12 months, steamed raw rice"
            {...register('description')}
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm focus:border-brand-700 focus:outline-none"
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
            disabled={isSubmitting}
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Brand'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
