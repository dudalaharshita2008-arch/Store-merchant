import { getSupabaseAnon } from '../config/supabase.js';
import { isSupabaseConfigured } from '../config/env.js';
import { AppError } from '../utils/errors.js';

function ensureSupabase() {
  const client = getSupabaseAnon();
  if (!client || !isSupabaseConfigured()) {
    throw new AppError(
      'Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY to server/.env.',
      503,
      'SUPABASE_NOT_CONFIGURED'
    );
  }
  return client;
}

export async function registerUser({ email, password, full_name, shop_name, phone }) {
  const supabase = ensureSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name,
        shop_name,
        phone: phone || '',
      },
    },
  });

  if (error) {
    throw new AppError(error.message, 400, 'REGISTRATION_FAILED');
  }

  return {
    user: data.user,
    session: data.session,
    requiresEmailVerification: !data.session,
  };
}

export async function loginUser({ email, password }) {
  const supabase = ensureSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    throw new AppError(error.message || 'Invalid email or password', 401, 'LOGIN_FAILED');
  }

  return {
    user: data.user,
    session: data.session,
  };
}

export async function logoutUser(supabase) {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new AppError(error.message, 400, 'LOGOUT_FAILED');
  }
  return { message: 'Logged out successfully' };
}

export async function sendForgotPassword({ email, redirectTo }) {
  const supabase = ensureSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectTo || undefined,
  });

  if (error) {
    throw new AppError(error.message, 400, 'PASSWORD_RESET_REQUEST_FAILED');
  }

  return {
    message: 'If an account exists for this email, a password reset link has been sent.',
  };
}

export async function getUserProfile(supabase, user) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    throw new AppError(error.message, 500, 'PROFILE_FETCH_FAILED');
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      email_confirmed_at: user.email_confirmed_at,
    },
    profile: profile || {
      id: user.id,
      full_name: user.user_metadata?.full_name || '',
      shop_name: user.user_metadata?.shop_name || 'My Rice Shop',
      phone: user.user_metadata?.phone || '',
    },
  };
}

export async function updateUserProfile(supabase, user, payload) {
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: payload.full_name,
        shop_name: payload.shop_name,
        phone: payload.phone || '',
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error) {
    throw new AppError(error.message, 400, 'PROFILE_UPDATE_FAILED');
  }

  return data;
}
