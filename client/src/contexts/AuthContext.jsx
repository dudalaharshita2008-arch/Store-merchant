import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  const loadProfile = useCallback(async (activeSession) => {
    if (!activeSession?.user) {
      setProfile(null);
      return;
    }
    try {
      const res = await api.get('/api/auth/me');
      setProfile(res.profile || null);
    } catch {
      setProfile({
        id: activeSession.user.id,
        full_name: activeSession.user.user_metadata?.full_name || '',
        shop_name: activeSession.user.user_metadata?.shop_name || 'My Rice Shop',
        phone: activeSession.user.user_metadata?.phone || '',
      });
    }
  }, []);

  useEffect(() => {
    if (!configured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);
      loadProfile(currentSession).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user || null);
      loadProfile(nextSession);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [configured, loadProfile]);

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured. Check client/.env.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const signUp = async ({ email, password, full_name, shop_name, phone }) => {
    if (!supabase) throw new Error('Supabase is not configured. Check client/.env.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name, shop_name, phone: phone || '' },
      },
    });
    if (error) throw error;
    return data;
  };

  const requestPasswordReset = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured. Check client/.env.');
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured. Check client/.env.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = () => loadProfile(session);

  return (
    <AuthContext.Provider
      value={{
        configured,
        session,
        user,
        profile,
        loading,
        isAuthenticated: Boolean(session?.user),
        signIn,
        signUp,
        requestPasswordReset,
        updatePassword,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
