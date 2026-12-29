import { getSupabaseAnon, getSupabaseForUser } from '../config/supabase.js';
import { isSupabaseConfigured } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export async function requireAuth(req, res, next) {
  try {
    if (!isSupabaseConfigured()) {
      return next(
        new AppError(
          'Supabase is not configured on the server. Please set SUPABASE_URL and SUPABASE_ANON_KEY in server/.env.',
          503,
          'SUPABASE_NOT_CONFIGURED'
        )
      );
    }

    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    const token = match[1].trim();
    const supabase = getSupabaseAnon();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return next(new AppError('Your session has expired or is invalid. Please log in again.', 401, 'INVALID_TOKEN'));
    }

    req.user = data.user;
    req.accessToken = token;
    req.supabase = getSupabaseForUser(token);
    return next();
  } catch (err) {
    return next(err);
  }
}
