import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Wheat } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { resetPasswordSchema } from '../schemas/validation';
import { PasswordInput } from '../components/auth/PasswordInput';

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async ({ password }) => {
    setServerError('');
    try {
      await updatePassword(password);
      toast.success('Your password has been updated!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err?.message || 'Unable to update password. Please request a new reset link.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-700 text-white">
            <Wheat className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-stone-900">Store Merchant</h1>
        </div>

        <h2 className="text-2xl font-bold text-stone-900">Choose a new password</h2>
        <p className="mt-1 text-sm text-stone-500">
          Set a strong password to protect your rice shop account.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <PasswordInput
            id="new-password"
            label="New Password"
            placeholder="At least 8 characters"
            error={errors.password?.message}
            {...register('password')}
          />

          <PasswordInput
            id="confirm-new-password"
            label="Confirm New Password"
            placeholder="Re-enter password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          <Link to="/login" className="font-bold text-brand-700 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
