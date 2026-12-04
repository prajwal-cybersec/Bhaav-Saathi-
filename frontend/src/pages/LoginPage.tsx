import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserCheck,
  Phone,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { apiFetch, setAuthSession, StoredAuthUser } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [view, setView] = useState<'login' | 'forgot'>('login');

  // Login state (supports Phone Number for Farmer/Trader OR confidential Admin Email/Phone)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password state
  const [resetPhone, setResetPhone] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetOtpPreview, setResetOtpPreview] = useState<string | null>(null);
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const isEmail = identifier.includes('@');
      const payload = isEmail ? { email: identifier.trim(), password } : { phone_number: identifier.trim(), password };
      const res = await apiFetch<{ token: string; user: StoredAuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(res.token, res.user);
      if (res.user.role === 'ADMIN') {
        navigate('/admin');
      } else if (res.user.role === 'FARMER') {
        navigate('/farmer/dashboard');
      } else {
        navigate('/buyer-dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleSendResetOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>(
        '/api/auth/forgot-password/send-otp',
        {
          method: 'POST',
          body: JSON.stringify({ phone_number: resetPhone }),
        }
      );
      setResetOtpSent(true);
      setResetOtpPreview(res.demoOtpPreview || null);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reset OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendResetOtp() {
    if (resendCooldown > 0) return;
    setError(null);
    setResending(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>(
        '/api/auth/forgot-password/send-otp',
        {
          method: 'POST',
          body: JSON.stringify({ phone_number: resetPhone }),
        }
      );
      setResetOtpPreview(res.demoOtpPreview || null);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP');
    } finally {
      setResending(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: resetPhone,
          otp: resetOtp,
          new_password: newPassword,
        }),
      });
      setSuccessMsg(t('ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಲಾಗಿದೆ! ಈಗ ಲಾಗಿನ್ ಮಾಡಿ.', 'Password updated! Please log in with your new password.'));
      setIdentifier(resetPhone);
      setPassword('');
      setView('login');
      setResetOtpSent(false);
      setResetOtp('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-lg p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-xl bg-green-100 text-green-800 flex items-center justify-center mx-auto">
            <UserCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900">
            {view === 'login'
              ? t('ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಿ (Login)', 'Sign In to Bhaav Saathi')
              : t('ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ? (Reset)', 'Reset Your Password')}
          </h1>
          <p className="text-sm text-stone-600">
            {view === 'login'
              ? t('ನಿಮ್ಮ ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.', 'Enter your registered phone number and password.')
              : t('ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ OTP ಪಡೆಯಿರಿ ಮತ್ತು ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ರಚಿಸಿ.', 'Verify your phone via OTP to set a new password.')}
          </p>
        </div>

        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {view === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                {t('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ / ಇಮೇಲ್', 'Phone Number or Email')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="9876543210"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-stone-700">
                  {t('ಪಾಸ್‌ವರ್ಡ್ (Password)', 'Password')}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setView('forgot');
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs font-semibold text-green-700 hover:underline"
                >
                  {t('ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?', 'Forgot Password?')}
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-stone-400 hover:text-stone-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
            >
              {loading ? t('ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...', 'Signing in...') : t('ಲಾಗಿನ್ ಮಾಡಿ (Login)', 'Login')}
            </button>
          </form>
        ) : !resetOtpSent ? (
          <form onSubmit={handleSendResetOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                {t('ನೋಂದಾಯಿತ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'Registered Phone Number')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  value={resetPhone}
                  onChange={(e) => setResetPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
            >
              {loading ? t('OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending OTP...') : t('OTP ಕಳುಹಿಸಿ (Send OTP)', 'Send Reset OTP')}
            </button>
            <button
              type="button"
              onClick={() => { setView('login'); setError(null); }}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('ಲಾಗಿನ್‌ಗೆ ಹಿಂತಿರುಗಿ', 'Back to Login')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-3.5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{t(`OTP ${resetPhone} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ`, `OTP sent to ${resetPhone}`)}</p>
                {resetOtpPreview && (
                  <p className="mt-1 font-mono text-emerald-800">
                    OTP Code: <strong>{resetOtpPreview}</strong>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleResendResetOtp}
                disabled={resendCooldown > 0 || resending}
                className="font-semibold text-green-800 hover:underline disabled:text-stone-400 disabled:no-underline shrink-0"
              >
                {resending
                  ? t('ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending...')
                  : resendCooldown > 0
                  ? t(`ಮತ್ತೆ ಕಳುಹಿಸಿ (${resendCooldown}s)`, `Resend (${resendCooldown}s)`)
                  : t('OTP ಮತ್ತೆ ಕಳುಹಿಸಿ', 'Resend OTP')}
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">OTP</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                {t('ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ (New Password)', 'New Password (min 6 chars)')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••"
                  minLength={6}
                  className="w-full pl-10 pr-10 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
            >
              {loading ? t('ಉಳಿಸಲಾಗುತ್ತಿದೆ...', 'Updating...') : t('ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಿ', 'Update Password & Login')}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-stone-500 pt-2 border-t border-stone-100">
          {t('ಹೊಸ ಬಳಕೆದಾರರೇ?', 'New to Bhaav Saathi?')}{' '}
          <Link to="/register" className="font-semibold text-green-700 hover:underline">
            {t('ಇಲ್ಲಿ ನೋಂದಾಯಿಸಿ (Register)', 'Register here')}
          </Link>
        </p>
      </div>
    </div>
  );
};
