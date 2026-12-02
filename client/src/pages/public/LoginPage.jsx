import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Trash2, Lock, Mail, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { signIn } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Preset demo account buttons for fast developer/testing validation
  const handleQuickDemo = (persona) => {
    setAuthError('');
    setErrors({});
    if (persona === 'resident') {
      setEmail('resident@smartwaste.demo');
      setPassword('Resident@123');
    } else if (persona === 'worker') {
      setEmail('worker@smartwaste.demo');
      setPassword('Worker@123');
    } else if (persona === 'admin') {
      setEmail('admin@smartwaste.demo');
      setPassword('Admin@123');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password.trim()) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const result = await signIn({ email, password });
      addToast('Authentication successful. Welcome back!', 'success');

      // Determine destination based on return route or user role
      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
        return;
      }

      const assignedRole = result?.profile?.role || result?.user?.user_metadata?.role || 'resident';
      if (assignedRole === 'admin') {
        navigate('/admin', { replace: true });
      } else if (assignedRole === 'worker') {
        navigate('/worker', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      console.error('Login error:', err);
      let message = err.message || 'Authentication failed. Please check your credentials.';
      if (message.includes('Database error querying schema')) {
        message = 'Database error querying schema: auth.users contains NULL token fields from manual SQL insertion. Please run migration 003_seed_demo_accounts.sql in the Supabase SQL Editor to heal these records.';
      }
      setAuthError(message);
      addToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-1">
            <Trash2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Sign In to SmartWaste
          </h2>
          <p className="text-xs text-slate-400">
            Secure municipal waste management &amp; citizen services portal
          </p>
        </div>

        {/* Quick Role Fill Pills for Evaluation */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-3xs font-semibold uppercase tracking-wider text-slate-400">
              Fill Demo Credentials
            </label>
            <span className="text-3xs text-emerald-400 font-mono">Real Supabase Auth</span>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-slate-800/80 p-1 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => handleQuickDemo('resident')}
              className="py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/80 transition-all cursor-pointer text-center"
            >
              Resident
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('worker')}
              className="py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/80 transition-all cursor-pointer text-center"
            >
              Worker
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('admin')}
              className="py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/80 transition-all cursor-pointer text-center"
            >
              Admin
            </button>
          </div>
        </div>

        {/* Auth Error Banner */}
        {authError && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="space-y-0.5">
              <span className="font-semibold block">Authentication Error</span>
              <span className="text-rose-300/90 leading-tight">{authError}</span>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Official Email / Citizen ID
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="resident@smartwaste.demo"
                autoComplete="email"
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 transition-colors ${
                  errors.email ? 'border-rose-500 focus:ring-rose-500/50' : 'border-slate-700'
                }`}
              />
            </div>
            {errors.email && (
              <span className="text-2xs text-rose-400 mt-1 block">{errors.email}</span>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-300">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-2xs text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 transition-colors ${
                  errors.password ? 'border-rose-500 focus:ring-rose-500/50' : 'border-slate-700'
                }`}
              />
            </div>
            {errors.password && (
              <span className="text-2xs text-rose-400 mt-1 block">{errors.password}</span>
            )}
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-700 bg-slate-800 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span>Remember this session</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950 disabled:opacity-60 transition-all cursor-pointer"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Signing In...
              </span>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Sign In with Supabase</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-slate-400">
          New citizen resident?{' '}
          <Link to="/register" className="font-semibold text-emerald-400 hover:text-emerald-300">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
