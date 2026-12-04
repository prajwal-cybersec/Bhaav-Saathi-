import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sprout, PhoneCall, ShoppingBag, Menu, X, BarChart3, Languages, LogIn, UserPlus } from 'lucide-react';
import { getAuthUser } from '../lib/api';
import { useLanguage } from '../lib/i18n';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const authUser = getAuthUser();
  const isAdmin = authUser?.role === 'ADMIN';
  const isFarmer = authUser?.role === 'FARMER';
  const isTrader = authUser?.role === 'BUYER';
  const { uiLang, toggleUiLang, t } = useLanguage();

  const navItems = [
    { to: '/voice-registration', label: t('ಧ್ವನಿ ಕರೆ', 'Voice Call'), icon: PhoneCall },
    { to: '/marketplace', label: t('ಮಾರುಕಟ್ಟೆ', 'Marketplace'), icon: ShoppingBag },
    ...(isFarmer ? [{ to: '/farmer/dashboard', label: t('ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', 'Farmer Dashboard'), icon: BarChart3 }] : []),
    ...(isTrader ? [{ to: '/buyer-dashboard', label: t('ವ್ಯಾಪಾರಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', 'Trader Dashboard'), icon: BarChart3 }] : []),
    ...(isAdmin ? [{ to: '/admin', label: t('ನಿರ್ವಾಹಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', 'Admin Dashboard'), icon: BarChart3 }] : []),
    ...(!authUser
      ? [
          { to: '/login', label: t('ಲಾಗಿನ್', 'Login'), icon: LogIn },
          { to: '/register', label: t('ನೋಂದಣಿ', 'Register'), icon: UserPlus },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-green-700 text-white flex items-center justify-center shadow-sm group-hover:bg-green-800 transition-colors">
            <Sprout className="w-6 h-6" />
          </div>
          <div>
            <span className="text-lg font-bold text-stone-900 tracking-tight block leading-none">
              Bhaav Saathi
            </span>
            <span className="text-[11px] font-medium text-green-700">
              ಭಾವ ಸಾಥಿ • Voice AgriTech
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to || (item.to === '/admin' && location.pathname.startsWith('/admin') && location.pathname !== '/admin/login');
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-green-50 text-green-800 border border-green-200'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={toggleUiLang}
            className="ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-700 hover:bg-green-50 hover:text-green-800 transition-colors"
            title="Switch UI Language"
          >
            <Languages className="w-3.5 h-3.5 text-green-700" />
            {uiLang === 'kn' ? 'ಕನ್ನಡ' : 'English'}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="md:hidden p-2 rounded-lg text-stone-600 hover:bg-stone-100"
          aria-label="Toggle menu"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-stone-700 hover:bg-green-50 hover:text-green-800"
              >
                <Icon className="w-5 h-5 text-green-700" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
};
