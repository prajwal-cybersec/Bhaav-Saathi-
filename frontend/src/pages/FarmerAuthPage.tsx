import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sprout, Phone, Lock, KeyRound, User, MapPin, AlertCircle, CheckCircle2, Mic } from 'lucide-react';
import { apiFetch, setAuthSession, StoredAuthUser } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export const FarmerAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [mode, setMode] = useState<'register' | 'login'>('register');

  // Common
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Register OTP step
  const [otpSent, setOtpSent] = useState(false);
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone_number: phone, role: 'FARMER' }),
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
          village,
          district,
          role: 'FARMER',
          preferred_language: 'kn',
        }),
      });
      setAuthSession(res.token, res.user);
      navigate('/farmer/dashboard');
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
        body: JSON.stringify({ phone_number: phone, password, role: 'FARMER' }),
      });
      setAuthSession(res.token, res.user);
      navigate('/farmer/dashboard');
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
          <div className="w-12 h-12 rounded-xl bg-green-100 text-green-800 flex items-center justify-center mx-auto">
            <Sprout className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900">
            {t('ರೈತರ ಪೋರ್ಟಲ್ (Farmer Portal)', 'Farmer Portal')}
          </h1>
          <p className="text-sm text-stone-600">
            {t(
              'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು OTP ಮೂಲಕ ನೋಂದಾಯಿಸಿ ಅಥವಾ ಲಾಗಿನ್ ಆಗಿ.',
              'Register with your phone number & OTP, or log in with your password.'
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
            {t('ಹೊಸ ನೋಂದಣಿ (Register)', 'Register')}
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
                  {t('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (Phone Number)', 'Phone Number')}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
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
                  <p className="font-semibold">
                    {t(`OTP ${phone} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ`, `OTP sent to ${phone}`)}
                  </p>
                  {otpPreview && (
                    <p className="mt-1 font-mono text-emerald-800">
                      OTP Code: <strong>{otpPreview}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {t('OTP ನಮೂದಿಸಿ', 'Enter 6-digit OTP')}
                </label>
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
                  {t('ಪೂರ್ಣ ಹೆಸರು (Full Name)', 'Full Name')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('ಉದಾ: ರಮೇಶ್', 'e.g. Ramesh')}
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    {t('ಗ್ರಾಮ (Village)', 'Village')}
                  </label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder={t('ಗ್ರಾಮ', 'Village')}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    {t('ಜಿಲ್ಲೆ (District)', 'District')}
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder={t('ಜಿಲ್ಲೆ', 'District')}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 text-sm"
                      required
                    />
                  </div>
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
                {loading ? t('ನೋಂದಣಿ ಆಗುತ್ತಿದೆ...', 'Creating Account...') : t('ನೋಂದಣಿ ಪೂರ್ಣಗೊಳಿಸಿ', 'Complete Registration')}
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
                  placeholder="9876543210"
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
              {loading ? t('ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...', 'Signing in...') : t('ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಲಾಗಿನ್', 'Sign In to Farmer Dashboard')}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-stone-100 text-center">
          <Link
            to="/voice-registration"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:underline"
          >
            <Mic className="w-3.5 h-3.5" />
            {t('ಅಥವಾ ಕರೆ ಮೂಲಕ ನೋಂದಾಯಿಸಿ (Voice Call)', 'Or register directly by Voice Call without typing')}
          </Link>
        </div>
      </div>
    </div>
  );
};
