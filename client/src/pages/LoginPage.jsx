import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Wheat, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { loginSchema } from '../schemas/validation';
import { PasswordInput } from '../components/auth/PasswordInput';

export function LoginPage() {
  const { signIn, isAuthenticated, configured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  if (isAuthenticated) {
    const dest = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={dest} replace />;
  }

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await signIn(values);
      toast.success("Welcome back! Here's how your store is doing today.");
      const dest = location.state?.from?.pathname || '/dashboard';
      navigate(dest, { replace: true });
    } catch (err) {
      setServerError(err?.message || 'Unable to sign in. Please check your credentials.');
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
            <p className="text-xs font-medium text-stone-500">
              Rice Shop Business Management
            </p>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-stone-900">Sign in to your shop</h2>
        <p className="mt-1 text-sm text-stone-500">
          Manage rice inventory, supplier purchases, and payments in one place.
        </p>

        {!configured && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Supabase configuration required</p>
              <p className="mt-0.5">
                Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code>client/.env</code> to enable login and registration.
              </p>
            </div>
          </div>
        )}

        {serverError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="shopkeeper@example.com"
              {...register('email')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.email.message}</p>
            )}
          </div>

          <PasswordInput
            id="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !configured}
            className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-800 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          New to Store Merchant?{' '}
          <Link to="/signup" className="font-bold text-brand-700 hover:underline">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}
