import React, { createContext, useContext, useEffect, useState } from "react";
import { api, AUTH_TOKEN_KEY, UNAUTHORIZED_EVENT } from "../lib/api";
import { supabase } from "../lib/supabase";
import type { AuthUser } from "../types/dns";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (fullName: string, email: string, password: string) => Promise<void>;
  completeOAuthLogin: (supabaseAccessToken: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_TOKEN_KEY));
  const [loading, setLoading] = useState<boolean>(Boolean(localStorage.getItem(AUTH_TOKEN_KEY)));

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setToken(null);
      setUser(null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!stored) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .getMe(stored)
      .then((u) => {
        if (!active) return;
        setUser(u);
        setToken(stored);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem(AUTH_TOKEN_KEY);
        setUser(null);
        setToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
    setToken(res.access_token);
    setUser(res.user);
  };

  const signup = async (fullName: string, email: string, password: string) => {
    const res = await api.signup(fullName, email, password);
    localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
    setToken(res.access_token);
    setUser(res.user);
  };

  const completeOAuthLogin = async (supabaseAccessToken: string) => {
    const res = await api.exchangeSupabaseOAuth(supabaseAccessToken);
    localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
    setToken(res.access_token);
    setUser(res.user);
  };

  const logout = async () => {
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // ignore network error on logout
      }
    }
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore Supabase signOut error
      }
    }
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, completeOAuthLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
