import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Wheat, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { signupSchema } from '../schemas/validation';
import { PasswordInput } from '../components/auth/PasswordInput';

export function SignupPage() {
  const { signUp, isAuthenticated, configured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
  });

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await signUp(values);
      if (data?.session) {
        toast.success('Account created! Welcome to Store Merchant.');
        navigate('/dashboard', { replace: true });
      } else {
        setVerificationSent(true);
      }
    } catch (err) {
      setServerError(err?.message || 'Could not create account. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-700 text-white">
            <Wheat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-stone-900">Store Merchant</h1>
            <p className="text-xs font-medium text-stone-500">Create Your Rice Shop Account</p>
          </div>
        </div>

        {verificationSent ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-lg font-bold text-stone-900">Verify your email</h2>
            <p className="mt-1 text-sm text-stone-600">
              We sent a confirmation link to your email address. Once verified, you can log in to
              your rice shop dashboard.
            </p>
            <Link
              to="/login"
              className="mt-5 inline-block rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-stone-900">Create your account</h2>
            <p className="mt-1 text-sm text-stone-500">
              Replace manual notebooks with a clean digital store register.
            </p>

            {serverError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="Ramesh Kumar"
                  {...register('full_name')}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
                />
                {errors.full_name && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.full_name.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                  Rice Shop Name
                </label>
                <input
                  type="text"
                  placeholder="Sri Lakshmi Rice Traders"
                  {...register('shop_name')}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
                />
                {errors.shop_name && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.shop_name.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  {...register('phone')}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.phone.message}</p>
                )}
              </div>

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

              <PasswordInput
                id="signup-password"
                label="Password"
                placeholder="At least 8 characters"
                error={errors.password?.message}
                {...register('password')}
              />

              <PasswordInput
                id="signup-confirm-password"
                label="Confirm Password"
                placeholder="Re-enter password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />

              <button
                type="submit"
                disabled={isSubmitting || !configured}
                className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-60"
              >
                {isSubmitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-stone-600">
              Already have an account?{' '}
              <Link to="/login" className="font-bold text-brand-700 hover:underline">
                Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
