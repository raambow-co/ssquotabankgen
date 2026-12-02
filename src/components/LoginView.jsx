import React, { useState, useEffect } from 'react';
import { Mail, Lock, Eye, EyeOff, LogIn, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import ASSETS from '../assets/assetsData';
import { loginWithEmailPassword } from '../services/firebase';

export const LoginView = ({ externalError = '', onClearExternalError }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (externalError) {
      setFormError(externalError);
    }
  }, [externalError]);

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    if (formError) setFormError('');
    if (externalError && onClearExternalError) onClearExternalError();
  };

  const handlePasswordChange = (e) => {
    setPassword(e.target.value);
    if (formError) setFormError('');
    if (externalError && onClearExternalError) onClearExternalError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    setFormError('');
    if (onClearExternalError) onClearExternalError();

    const result = await loginWithEmailPassword(trimmedEmail, password);
    if (!result.success) {
      setFormError(result.error || 'Authentication failed. Please check your credentials.');
      setIsLoading(false);
    }
    // Note: On success, onAuthStateChanged in App.jsx transitions to the protected app.
  };

  return (
    <div className="min-h-screen bg-[#0b132b] relative overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6 antialiased">
      {/* Subtle Ambient Solar Glows */}
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden">
          {/* Top Brand Accent Bar */}
          <div className="h-2 bg-gradient-to-r from-[#d84315] via-amber-500 to-emerald-600" />

          <div className="p-6 sm:p-8 space-y-6">
            {/* Company Logo & Identity */}
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="h-16 w-36 rounded-xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shadow-xs">
                <img
                  src={ASSETS.srimaan_logo}
                  alt="Srimaan Solar Solutions Logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div>
                <div className="text-[10px] tracking-[0.2em] font-extrabold uppercase text-amber-600">
                  SRIMAAN SOLAR SOLUTIONS
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Welcome Back
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Sign in to access the Solar Quotation &amp; EPC Document Workspace
                </p>
              </div>
            </div>

            {/* Error Feedback Alert */}
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
              >
                <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                <span className="font-medium">{formError}</span>
              </div>
            )}

            {/* Sign In Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Email Input */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isLoading}
                    value={email}
                    onChange={handleEmailChange}
                    placeholder="Enter authorized email address"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0b132b] focus:border-[#0b132b] transition disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    disabled={isLoading}
                    value={password}
                    onChange={handlePasswordChange}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0b132b] focus:border-[#0b132b] transition disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isLoading}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer disabled:opacity-50"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0b132b] hover:bg-slate-800 text-white font-bold text-sm rounded-xl shadow-md transition-all active:scale-[0.99] cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={17} className="animate-spin text-amber-400" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <LogIn size={17} className="text-amber-400" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>

            {/* Footer Security Notice */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
              <span>Protected single-account portal &bull; Srimaan Solar Solutions</span>
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-400 mt-4 tracking-wide">
          TURNKEY SOLAR EPC &bull; GET YOUR OWN POWER STATION ON YOUR ROOFTOP
        </p>
      </div>
    </div>
  );
};

export default LoginView;
