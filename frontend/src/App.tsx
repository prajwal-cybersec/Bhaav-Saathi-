import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { LiveVoiceRegistrationPage } from './pages/LiveVoiceRegistrationPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { FarmerVerificationPage } from './pages/FarmerVerificationPage';
import { FarmerProfilePage } from './pages/FarmerProfilePage';
import { BuyerMarketplacePage } from './pages/BuyerMarketplacePage';
import { BuyerDashboardPage } from './pages/BuyerDashboardPage';
import { FarmerAuthPage } from './pages/FarmerAuthPage';
import { FarmerDashboardPage } from './pages/FarmerDashboardPage';
import { TraderAuthPage } from './pages/TraderAuthPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { LanguageProvider } from './lib/i18n';

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#FAF8F4]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/voice-registration" element={<LiveVoiceRegistrationPage />} />
            <Route path="/farmer/auth" element={<RegisterPage />} />
            <Route path="/farmer/dashboard" element={<FarmerDashboardPage />} />
            <Route path="/trader/auth" element={<RegisterPage />} />
            <Route path="/admin/login" element={<LoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/verify/:id" element={<FarmerVerificationPage />} />
            <Route path="/farmers/:id" element={<FarmerProfilePage />} />
            <Route path="/marketplace" element={<BuyerMarketplacePage />} />
            <Route path="/buyer-dashboard" element={<BuyerDashboardPage />} />
          </Routes>
        </main>
        <footer className="border-t border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
          Bhaav Saathi (ಭಾವ ಸಾಥಿ) — “Your Farm. Your Language. Your Digital Marketplace.”
        </footer>
      </div>
    </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
