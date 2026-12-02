import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, User, Mail, MapPin, Lock, Phone, ArrowRight, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    role: 'resident',
    phone: '',
    ward: 'Ward 12 — Central',
    address: '',
    password: '',
    confirmPassword: '',
    termsAgreed: false
  });
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { signUp } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const newErrors = {};

    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required.';
    if (!formData.email.trim()) newErrors.email = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Valid email is required.';

    if (!formData.address.trim()) newErrors.address = 'Residential / Work street address is required.';
    if (!formData.password) newErrors.password = 'Password is required.';
    else if (formData.password.length < 6) newErrors.password = 'Minimum 6 characters required.';

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!formData.termsAgreed) {
      newErrors.termsAgreed = 'You must agree to the municipal data governance terms.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const data = await signUp({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        role: formData.role, // Only 'resident' or 'worker'
        phone: formData.phone,
        ward: formData.ward,
        address: formData.address
      });

      setIsSuccess(true);
      addToast('Registration successful! Profile registered in Supabase.', 'success');

      // If user session is active immediately (no confirmation needed)
      if (data?.session) {
        setTimeout(() => {
          navigate(formData.role === 'worker' ? '/worker' : '/dashboard', { replace: true });
        }, 1500);
      }
    } catch (err) {
      console.error('Registration error:', err);
      const message = err.message || 'Failed to complete registration.';
      setAuthError(message);
      addToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full space-y-6 bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl">
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-1">
            <Trash2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            SmartWaste Account Registration
          </h2>
          <p className="text-xs text-slate-400">
            Sign up to track waste collection schedules, log grievances, and access municipal services
          </p>
        </div>

        {/* Success Confirmation Card */}
        {isSuccess ? (
          <div className="p-6 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Account Created Successfully</h3>
              <p className="text-xs text-slate-300 mt-1">
                Your profile has been created with the{' '}
                <span className="font-semibold text-emerald-400 uppercase font-mono">{formData.role}</span> role.
                If email confirmation is enabled on your Supabase project, check your inbox to verify your address.
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md"
              >
                Proceed to Sign In
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Auth Error Banner */}
            {authError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <div className="space-y-0.5">
                  <span className="font-semibold block">Registration Error</span>
                  <span className="text-rose-300/90 leading-tight">{authError}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Role Selection */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Register Account Type
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-800/80 p-1.5 rounded-xl text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, role: 'resident' }))}
                    className={`py-2 rounded-lg transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                      formData.role === 'resident'
                        ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>Citizen Resident</span>
                    <span className="text-3xs opacity-80">Waste reporting &amp; schedule tracking</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, role: 'worker' }))}
                    className={`py-2 rounded-lg transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                      formData.role === 'worker'
                        ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>Collection Worker</span>
                    <span className="text-3xs opacity-80">Route navigation &amp; task updates</span>
                  </button>
                </div>
                <p className="text-3xs text-slate-500 mt-1 italic">
                  * Note: Municipal Administrator roles cannot be registered publicly and must be designated by system administrators.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="Anita Sharma"
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                        errors.fullName ? 'border-rose-500' : 'border-slate-700'
                      }`}
                    />
                  </div>
                  {errors.fullName && <span className="text-2xs text-rose-400 mt-1 block">{errors.fullName}</span>}
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="anita@example.com"
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                        errors.email ? 'border-rose-500' : 'border-slate-700'
                      }`}
                    />
                  </div>
                  {errors.email && <span className="text-2xs text-rose-400 mt-1 block">{errors.email}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Municipal Ward
                  </label>
                  <select
                    name="ward"
                    value={formData.ward}
                    onChange={handleChange}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-800/80 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                  >
                    <option value="Ward 12 — Central">Ward 12 — Central</option>
                    <option value="Ward 04 — North District">Ward 04 — North District</option>
                    <option value="Ward 08 — East Sector">Ward 08 — East Sector</option>
                    <option value="Ward 15 — South Ridge">Ward 15 — South Ridge</option>
                    <option value="Ward 21 — Tech Corridor">Ward 21 — Tech Corridor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  Street Address / Work Station *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Flat 402, Green Meadows, 5th Main Rd"
                    className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                      errors.address ? 'border-rose-500' : 'border-slate-700'
                    }`}
                  />
                </div>
                {errors.address && <span className="text-2xs text-rose-400 mt-1 block">{errors.address}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••••••"
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                        errors.password ? 'border-rose-500' : 'border-slate-700'
                      }`}
                    />
                  </div>
                  {errors.password && <span className="text-2xs text-rose-400 mt-1 block">{errors.password}</span>}
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="••••••••••••"
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                        errors.confirmPassword ? 'border-rose-500' : 'border-slate-700'
                      }`}
                    />
                  </div>
                  {errors.confirmPassword && (
                    <span className="text-2xs text-rose-400 mt-1 block">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    name="termsAgreed"
                    checked={formData.termsAgreed}
                    onChange={handleChange}
                    className="mt-0.5 rounded border-slate-700 bg-slate-800 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>
                    I agree to the municipal data governance regulations and declare the information provided is truthful.
                  </span>
                </label>
                {errors.termsAgreed && (
                  <span className="text-2xs text-rose-400 mt-1 block">{errors.termsAgreed}</span>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950 disabled:opacity-60 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Creating Supabase Account...
                  </span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Complete Registration</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <div className="pt-2 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-400 hover:text-emerald-300">
            Sign In here
          </Link>
        </div>
      </div>
    </div>
  );
}
