import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Wheat, MailCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { forgotPasswordSchema } from '../schemas/validation';

export function ForgotPasswordPage() {
  const { requestPasswordReset, configured } = useAuth();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async ({ email }) => {
    setServerError('');
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setServerError(err?.message || 'Unable to send reset link.');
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

        {sent ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-lg font-bold text-stone-900">Check your inbox</h2>
            <p className="mt-1 text-sm text-stone-600">
              If an account exists for that email, we sent instructions to reset your password.
            </p>
            <Link
              to="/login"
              className="mt-5 inline-block rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white"
            >
              Back to Login
            </Link>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-stone-900">Reset your password</h2>
            <p className="mt-1 text-sm text-stone-500">
              Enter your registered email and we will send you a password reset link.
            </p>

            {serverError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="owner@example.com"
                  {...register('email')}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.email.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !configured}
                className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
              >
                {isSubmitting ? 'Sending link...' : 'Send Reset Link'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-stone-600">
              Remembered your password?{' '}
              <Link to="/login" className="font-bold text-brand-700 hover:underline">
                Back to Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
