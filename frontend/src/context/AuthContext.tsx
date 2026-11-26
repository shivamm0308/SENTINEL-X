import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';
import api from '../services/api';
import { DEMO_USER } from '../data/demoData';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isDemoSession: boolean;
  login: (token: string, userData: User) => void;
  enterDemoMode: () => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('sentinel_token'));
  const [isDemoSession, setIsDemoSession] = useState<boolean>(
    localStorage.getItem('sentinel_demo_mode') === 'true'
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const demoFlag = localStorage.getItem('sentinel_demo_mode') === 'true';
      if (demoFlag) {
        setUser(DEMO_USER);
        setToken('demo-offline-token');
        setIsDemoSession(true);
        setIsLoading(false);
        return;
      }

      const storedToken = localStorage.getItem('sentinel_token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          setUser(res.data);
          setToken(storedToken);
          setIsDemoSession(false);
        } catch (err) {
          console.error('Auth session expired or backend unreachable', err);
          localStorage.removeItem('sentinel_token');
          localStorage.removeItem('sentinel_user');
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };
    initAuth();
  }, []);

  const login = (newToken: string, userData: User) => {
    localStorage.removeItem('sentinel_demo_mode');
    localStorage.setItem('sentinel_token', newToken);
    localStorage.setItem('sentinel_user', JSON.stringify(userData));
    setIsDemoSession(false);
    setToken(newToken);
    setUser(userData);
  };

  const enterDemoMode = () => {
    localStorage.setItem('sentinel_demo_mode', 'true');
    localStorage.setItem('sentinel_token', 'demo-offline-token');
    localStorage.setItem('sentinel_user', JSON.stringify(DEMO_USER));
    setIsDemoSession(true);
    setToken('demo-offline-token');
    setUser(DEMO_USER);
  };

  const logout = () => {
    localStorage.removeItem('sentinel_demo_mode');
    localStorage.removeItem('sentinel_token');
    localStorage.removeItem('sentinel_user');
    setIsDemoSession(false);
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isDemoSession, login, enterDemoMode, logout, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
