import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout,
  ShoppingBag,
  Phone,
  Lock,
  KeyRound,
  User,
  MapPin,
  Building2,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch, setAuthSession, StoredAuthUser } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [role, setRole] = useState<'FARMER' | 'BUYER'>('FARMER');
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; smsSent?: boolean; demoOtpPreview?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone_number: phone, role }),
      });
      setOtpSent(true);
      setOtpPreview(res.demoOtpPreview || null);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0) return;
    setError(null);
    setResending(true);
    try {
      const res = await apiFetch<{ message: string; smsSent?: boolean; demoOtpPreview?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone_number: phone, role }),
      });
      setOtpPreview(res.demoOtpPreview || null);
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP');
    } finally {
      setResending(false);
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
          village: role === 'FARMER' ? village : undefined,
          district: role === 'FARMER' ? district : undefined,
          company_name: role === 'BUYER' ? companyName : undefined,
          role,
          preferred_language: 'kn',
        }),
      });
      setAuthSession(res.token, res.user);
      navigate(role === 'FARMER' ? '/farmer/dashboard' : '/buyer-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[84vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-stone-200 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl font-bold text-stone-900">
            {t('ಹೊಸ ಖಾತೆ ನೋಂದಣಿ (Register)', 'Create Your Account')}
          </h1>
          <p className="text-sm text-stone-600">
            {t('ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಮೊಬೈಲ್ OTP ಮೂಲಕ ನೋಂದಾಯಿಸಿ.', 'Select your role and register with phone OTP.')}
          </p>
        </div>

        {/* Two Role Options: Farmer vs Business Trader */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setRole('FARMER');
              setOtpSent(false);
              setError(null);
            }}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              role === 'FARMER'
                ? 'border-green-700 bg-green-50/70 shadow-sm'
                : 'border-stone-200 hover:border-stone-300'
            }`}
          >
            <Sprout className={`w-6 h-6 mb-2 ${role === 'FARMER' ? 'text-green-700' : 'text-stone-500'}`} />
            <p className="font-bold text-sm text-stone-900">{t('ರೈತರು (Farmer)', 'Farmer')}</p>
            <p className="text-xs text-stone-500 mt-0.5">{t('ಬೆಳೆ ಮಾರಾಟ ಮತ್ತು ಖರೀದಿ', 'Sell & buy crops')}</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole('BUYER');
              setOtpSent(false);
              setError(null);
            }}
            className={`p-4 rounded-xl border-2 text-left transition-all ${
              role === 'BUYER'
                ? 'border-green-700 bg-green-50/70 shadow-sm'
                : 'border-stone-200 hover:border-stone-300'
            }`}
          >
            <ShoppingBag className={`w-6 h-6 mb-2 ${role === 'BUYER' ? 'text-green-700' : 'text-stone-500'}`} />
            <p className="font-bold text-sm text-stone-900">{t('ವ್ಯಾಪಾರಿ (Business Trader)', 'Business Trader')}</p>
            <p className="text-xs text-stone-500 mt-0.5">{t('ರೈತರಿಂದ ನೇರ ಖರೀದಿ', 'Buy produce directly')}</p>
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!otpSent ? (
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
              {loading ? t('OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending OTP...') : t('OTP ಕಳುಹಿಸಿ (Send OTP)', 'Send OTP')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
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
              <div className="flex flex-col items-end gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || resending}
                  className="font-semibold text-green-800 hover:underline disabled:text-stone-400 disabled:no-underline"
                >
                  {resending
                    ? t('ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending...')
                    : resendCooldown > 0
                    ? t(`ಮತ್ತೆ ಕಳುಹಿಸಿ (${resendCooldown}s)`, `Resend (${resendCooldown}s)`)
                    : t('OTP ಮತ್ತೆ ಕಳುಹಿಸಿ', 'Resend OTP')}
                </button>
                <button
                  type="button"
                  onClick={() => { setOtpSent(false); setOtp(''); setError(null); }}
                  className="text-[11px] text-stone-500 hover:text-stone-800 underline"
                >
                  {t('ಸಂಖ್ಯೆ ಬದಲಾಯಿಸಿ', 'Change number')}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                {t('6-ಅಂಕಿಯ OTP ನಮೂದಿಸಿ', 'Enter 6-digit OTP')}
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
                  placeholder={role === 'FARMER' ? t('ಉದಾ: ರಮೇಶ್', 'e.g. Ramesh') : 'e.g. Suresh Shetty'}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
            </div>

            {role === 'FARMER' ? (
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
            ) : (
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {t('ಕಂಪನಿ / ಮಂಡಿ ಹೆಸರು (Company / Mandi)', 'Company / Mandi Name')}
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
            )}

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                {t('ಪಾಸ್‌ವರ್ಡ್ ರಚಿಸಿ (Create Password)', 'Create Password (min 6 chars)')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  minLength={6}
                  className="w-full pl-10 pr-10 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700"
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
              {loading
                ? t('ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...', 'Creating Account...')
                : t('ನೋಂದಣಿ ಪೂರ್ಣಗೊಳಿಸಿ (Register)', 'Complete Registration')}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-stone-500 pt-2 border-t border-stone-100">
          {t('ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?', 'Already have an account?')}{' '}
          <Link to="/login" className="font-semibold text-green-700 hover:underline">
            {t('ಲಾಗಿನ್ ಮಾಡಿ (Login)', 'Login here')}
          </Link>
        </p>
      </div>
    </div>
  );
};
