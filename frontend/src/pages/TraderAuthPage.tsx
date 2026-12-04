import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag, Phone, Lock, KeyRound, User, Building2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiFetch, setAuthSession, StoredAuthUser } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export const TraderAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [mode, setMode] = useState<'register' | 'login'>('register');

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [otpSent, setOtpSent] = useState(false);
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone_number: phone, role: 'BUYER' }),
      });
      setOtpSent(true);
      setOtpPreview(res.demoOtpPreview || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: StoredAuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: phone,
          otp,
          password,
          full_name: fullName,
          company_name: companyName,
          role: 'BUYER',
          preferred_language: 'kn',
        }),
      });
      setAuthSession(res.token, res.user);
      navigate('/buyer-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: StoredAuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone_number: phone, password, role: 'BUYER' }),
      });
      setAuthSession(res.token, res.user);
      navigate('/buyer-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-lg p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900">
            {t('ವ್ಯಾಪಾರಿ / ಖರೀದಿದಾರ ಪೋರ್ಟಲ್ (Business Trader)', 'Business Trader Portal')}
          </h1>
          <p className="text-sm text-stone-600">
            {t(
              'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು OTP ಮೂಲಕ ನೋಂದಾಯಿಸಿ, ಬೆಳೆ ಖರೀದಿ ಆಫರ್ ಕಳುಹಿಸಿ.',
              'Register with your phone & OTP to browse verified produce and submit offers.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => { setMode('register'); setError(null); }}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white text-green-800 shadow-sm' : 'text-stone-600'
            }`}
          >
            {t('ವ್ಯಾಪಾರಿ ನೋಂದಣಿ (Register)', 'Register Trader')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
              mode === 'login' ? 'bg-white text-green-800 shadow-sm' : 'text-stone-600'
            }`}
          >
            {t('ಲಾಗಿನ್ (Login)', 'Login')}
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'register' ? (
          !otpSent ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">
                  {t('ವ್ಯಾಪಾರಿ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'Trader Phone Number')}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9845012345"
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
                {loading ? t('ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending OTP...') : t('OTP ಕಳುಹಿಸಿ (Send OTP)', 'Send OTP')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t(`OTP ${phone} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ`, `OTP sent to ${phone}`)}</p>
                  {otpPreview && (
                    <p className="mt-1 font-mono text-emerald-800">
                      OTP Code: <strong>{otpPreview}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">OTP</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {t('ನಿಮ್ಮ ಹೆಸರು (Full Name)', 'Full Name')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Suresh Shetty"
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {t('ಕಂಪನಿ / ಮಂಡಿ ಹೆಸರು (Business Name)', 'Company / Mandi Name')}
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Bengaluru Fresh Traders"
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {t('ಪಾಸ್‌ವರ್ಡ್ ರಚಿಸಿ (Create Password)', 'Create Password (min 6 chars)')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    minLength={6}
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
              >
                {loading ? t('ನೋಂದಣಿ ಆಗುತ್ತಿದೆ...', 'Creating Account...') : t('ವ್ಯಾಪಾರಿ ಖಾತೆ ರಚಿಸಿ', 'Create Trader Account')}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                {t('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (Phone Number)', 'Phone Number')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9845012345"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                {t('ಪಾಸ್‌ವರ್ಡ್ (Password)', 'Password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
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
              {loading ? t('ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...', 'Signing in...') : t('ವ್ಯಾಪಾರಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಲಾಗಿನ್', 'Sign In to Trader Dashboard')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
