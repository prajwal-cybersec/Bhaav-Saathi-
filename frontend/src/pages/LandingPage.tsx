import React from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  Languages,
  CheckCircle2,
  ShoppingBag,
  ShieldCheck,
  Mic,
  ArrowRight,
  Sprout,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-green-900 via-green-800 to-emerald-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-emerald-100 text-sm font-medium">
              <Languages className="w-4 h-4" />
              <span>ಕನ್ನಡ • हिंदी • English — Voice-First AgriTech</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Your Farm. Your Language. Your Digital Marketplace.
            </h1>

            <p className="text-lg sm:text-xl text-emerald-100 leading-relaxed max-w-2xl">
              Helping farmers connect with buyers through simple voice-based AI technology.
            </p>

            <div className="bg-amber-400/15 border border-amber-300/40 rounded-2xl p-4 sm:p-5 max-w-xl">
              <p className="text-base sm:text-lg font-semibold text-amber-100 flex items-center gap-2.5">
                <PhoneCall className="w-5 h-5 text-amber-300 shrink-0" />
                No app required. Just call and speak in your language.
              </p>
              <p className="text-sm text-emerald-100/90 mt-1">
                ನಮಸ್ಕಾರ! ಅಪ್ಲಿಕೇಶನ್ ಅಗತ್ಯವಿಲ್ಲ — ಕರೆ ಮಾಡಿ, ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-400 text-stone-950 font-bold text-base hover:bg-amber-300 transition-colors shadow-lg"
              >
                <Sprout className="w-5 h-5" />
                Register (Farmer / Trader)
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white text-green-900 font-bold text-base hover:bg-emerald-50 transition-colors shadow-md"
              >
                Login
              </Link>
              <Link
                to="/voice-registration"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-700/60 text-white font-semibold text-base hover:bg-emerald-700 border border-emerald-400/30 transition-colors"
              >
                <Mic className="w-5 h-5" />
                Voice Assistant
              </Link>
            </div>
          </div>

          {/* Live Voice Card Preview */}
          <div className="lg:col-span-5">
            <div className="bg-white text-stone-900 rounded-2xl shadow-2xl border border-emerald-200/30 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-bold text-stone-900">AI Voice Assistant (ಕನ್ನಡ)</span>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-800">
                  1-Call Onboarding
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="bg-green-50 border border-green-100 rounded-xl p-3">
                  <p className="text-xs font-semibold text-green-800 mb-1">AI Assistant</p>
                  <p className="text-stone-800">
                    “ನಮಸ್ಕಾರ! ನೀವು ಯಾವ ಬೆಳೆಯನ್ನು ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?”
                  </p>
                </div>
                <div className="bg-stone-100 rounded-xl p-3 ml-6">
                  <p className="text-xs font-semibold text-stone-600 mb-1">Farmer (Ramesh)</p>
                  <p className="text-stone-900">“ಟೊಮ್ಯಾಟೊ, 500 ಕೆಜಿ, ಕೆಜಿಗೆ 20 ರೂಪಾಯಿ.”</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-xs font-semibold text-amber-900 mb-1">Auto-Populated Listing</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-stone-700 mt-1">
                    <div><span className="font-semibold">Crop:</span> Tomato (ಟೊಮ್ಯಾಟೊ)</div>
                    <div><span className="font-semibold">Qty:</span> 500 kg</div>
                    <div><span className="font-semibold">Price:</span> ₹20 / kg</div>
                    <div><span className="font-semibold">Source:</span> VOICE_CALL</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-stone-900">How Bhaav Saathi Works</h2>
          <p className="text-stone-600 mt-2 text-lg">
            Zero smartphone literacy required for farmers. Complete verification and marketplace transparency for buyers.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-green-100 text-green-800 flex items-center justify-center">
              <PhoneCall className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">1. Simple Phone Call</h3>
            <p className="text-stone-600 leading-relaxed">
              Farmer calls one number and speaks naturally in Kannada, Hindi, or English. The AI asks one polite question at a time and reads back all details for confirmation.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">2. Verification &amp; Review</h3>
            <p className="text-stone-600 leading-relaxed">
              Phone ownership (hashed OTP) and farmer status (FPO / Admin review, inclusive of tenant farmers &amp; sharecroppers) are verified with full audit logs before publishing.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Sprout className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">3. Direct Buyer Enquiries</h3>
            <p className="text-stone-600 leading-relaxed">
              Approved produce appears in the Buyer Marketplace. Buyers filter by crop, district, and quantity and submit purchase enquiries without exposing farmer phone numbers.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
