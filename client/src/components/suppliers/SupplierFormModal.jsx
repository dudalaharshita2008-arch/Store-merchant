import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '../shared/Modal';
import { supplierSchema } from '../../schemas/validation';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export function SupplierFormModal({ open, onClose, supplier = null, onSuccess }) {
  const toast = useToast();
  const isEditing = Boolean(supplier);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(supplierSchema),
  });

  useEffect(() => {
    if (open) {
      reset(
        supplier
          ? {
              supplier_name: supplier.supplier_name || '',
              business_name: supplier.business_name || '',
              phone: supplier.phone || '',
              email: supplier.email || '',
              address: supplier.address || '',
              gst_number: supplier.gst_number || '',
              notes: supplier.notes || '',
            }
          : {
              supplier_name: '',
              business_name: '',
              phone: '',
              email: '',
              address: '',
              gst_number: '',
              notes: '',
            }
      );
    }
  }, [open, supplier, reset]);

  const onSubmit = async (values) => {
    try {
      if (isEditing) {
        await api.put(`/api/suppliers/${supplier.id}`, values);
        toast.success('Supplier details updated!');
      } else {
        await api.post('/api/suppliers', values);
        toast.success('Supplier added successfully!');
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save supplier.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit ${supplier.supplier_name}` : 'Add Supplier'}
      subtitle="Save rice mill or wholesale supplier contact and tax details."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Supplier Name *
            </label>
            <input
              type="text"
              placeholder="Venkateswara Rao"
              {...register('supplier_name')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
            {errors.supplier_name && (
              <p className="mt-1 text-xs text-red-600">{errors.supplier_name.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Business / Mill Name
            </label>
            <input
              type="text"
              placeholder="Annapurna Rice Mill"
              {...register('business_name')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Phone Number *
            </label>
            <input
              type="tel"
              placeholder="+91 98765 43210"
              {...register('phone')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
            {errors.phone && (
              <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Email Address
            </label>
            <input
              type="email"
              placeholder="accounts@ricemill.com"
              {...register('email')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              GST Number (Optional)
            </label>
            <input
              type="text"
              placeholder="36ABCDE1234F1Z5"
              {...register('gst_number')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm uppercase focus:border-brand-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Address
            </label>
            <input
              type="text"
              placeholder="Market Yard, Guntur"
              {...register('address')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-stone-700">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="Delivery schedule or payment terms..."
            {...register('notes')}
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
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Supplier'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
