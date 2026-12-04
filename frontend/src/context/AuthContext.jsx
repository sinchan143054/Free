import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profileCompletion, setProfileCompletion] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('freelancer_token');
    if (!token) {
      setUser(null);
      setProfileCompletion(0);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await authAPI.me();
      setUser(data.user);
      setProfileCompletion(data.profileCompletion ?? 0);
      return data.user;
    } catch {
      localStorage.removeItem('freelancer_token');
      setUser(null);
      setProfileCompletion(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(async (token, userData) => {
    localStorage.setItem('freelancer_token', token);
    setUser(userData);
    await refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const { data } = await authAPI.login(credentials);
    await setSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await authAPI.register(payload);
    await setSession(data.token, data.user);
    return data.user;
  };

  const googleSignIn = async (credential, role) => {
    const { data } = await authAPI.google({ credential, role });
    await setSession(data.token, data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('freelancer_token');
    setUser(null);
    setProfileCompletion(0);
  };

  const updateLocalUser = (nextUser, nextCompletion) => {
    setUser(nextUser);
    if (typeof nextCompletion === 'number') {
      setProfileCompletion(nextCompletion);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profileCompletion,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        googleSignIn,
        logout,
        refreshUser,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
