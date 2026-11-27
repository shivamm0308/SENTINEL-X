import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export const GoogleCallbackPage: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const completeLogin = async () => {
      const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
      const params = new URLSearchParams(hash);
      const token = params.get('token');

      // Clear sensitive token fragment from browser history
      window.history.replaceState(null, '', window.location.pathname);

      if (!token) {
        setError('Missing authentication token from Google callback.');
        return;
      }

      try {
        const userRes = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        login(token, userRes.data);
        navigate('/', { replace: true });
      } catch (err: any) {
        setError(
          err.response?.data?.detail || 'Failed to verify Google session. Please try signing in again.'
        );
      }
    };

    completeLogin();
  }, [login, navigate]);

  return (
    <div className="min-h-screen bg-[#060a12] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute inset-0 cyber-grid pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-950/25 via-[#060a12] to-[#060a12] pointer-events-none" />

      <div className="relative w-full max-w-md bg-[#0a101f] border border-slate-800 rounded-xl shadow-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25 border border-cyan-400/30">
          <ShieldAlert className="w-7 h-7 text-white" />
        </div>

        {error ? (
          <>
            <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/40 flex items-start space-x-3 text-red-200 text-xs text-left">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium transition"
            >
              Return to Sign In
            </Link>
          </>
        ) : (
          <div className="space-y-3">
            <Loader2 className="w-7 h-7 text-cyan-400 animate-spin mx-auto" />
            <h2 className="text-base font-bold text-white">Completing Google Sign-In</h2>
            <p className="text-xs text-slate-400 font-mono">
              Verifying OpenID Connect session & issuing SOC access token...
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
