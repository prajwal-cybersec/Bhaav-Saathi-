import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic,
  PlusCircle,
  Package,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Search,
  MapPin,
  LogOut,
  CheckCircle2,
  X,
  Phone,
  ImagePlus,
} from 'lucide-react';
import { apiFetch, clearAuthSession, getAuthUser, subscribeRealtime } from '../lib/api';
import { readCompressedImageDataUrl } from '../lib/imageUpload';
import { CallSession, CropListing, FarmerProfile, PurchaseEnquiry } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';
import { useLanguage } from '../lib/i18n';

interface FarmerDashboardPayload {
  user: { id: string; name: string; phone_number: string; role: string };
  farmer: FarmerProfile | null;
  listings: CropListing[];
  enquiries: PurchaseEnquiry[];
  myPurchases: PurchaseEnquiry[];
  calls: CallSession[];
}

type SidebarTab = 'marketplace' | 'add_crop' | 'my_crops' | 'my_sales' | 'my_orders';

const CATEGORIES = [
  'All Categories',
  'Vegetables',
  'Grains & Millets',
  'Fruits',
  'Spices & Cash Crops',
  'Pesticides',
  'Seeds & Fertilizers',
  'Farm Equipment',
];

function getCropCategory(item: CropListing): string {
  if (item.category) return item.category;
  const lower = item.crop_name.toLowerCase();
  if (['tomato', 'onion', 'potato', 'chilli', 'brinjal', 'carrot', 'cabbage', 'garlic', 'ginger'].some((k) => lower.includes(k))) {
    return 'Vegetables';
  }
  if (['ragi', 'paddy', 'rice', 'maize', 'tur', 'gram'].some((k) => lower.includes(k))) {
    return 'Grains & Millets';
  }
  if (['banana', 'mango', 'grapes', 'pomegranate', 'coconut'].some((k) => lower.includes(k))) {
    return 'Fruits';
  }
  return 'Spices & Cash Crops';
}

export const FarmerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [data, setData] = useState<FarmerDashboardPayload | null>(null);
  const [marketListings, setMarketListings] = useState<CropListing[]>([]);
  const [activeTab, setActiveTab] = useState<SidebarTab>('marketplace');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Crop (Sell) form
  const [cropName, setCropName] = useState('');
  const [cropNameKn, setCropNameKn] = useState('');
  const [cropCategory, setCropCategory] = useState('Vegetables');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<CropListing['unit']>('kg');
  const [expectedPrice, setExpectedPrice] = useState('');
  const [availabilityDate, setAvailabilityDate] = useState('');
  const [qualityDesc, setQualityDesc] = useState('');
  const [submittingCrop, setSubmittingCrop] = useState(false);

  // Buy / Enquire modal
  const [buyModalListing, setBuyModalListing] = useState<CropListing | null>(null);
  const [buyQty, setBuyQty] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [buyMsg, setBuyMsg] = useState('');
  const [submittingBuy, setSubmittingBuy] = useState(false);

  async function loadAll() {
    try {
      const [dash, market] = await Promise.all([
        apiFetch<FarmerDashboardPayload>('/api/farmer/me/dashboard'),
        apiFetch<CropListing[]>('/api/listings'),
      ]);
      setData(dash);
      setMarketListings(market);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load farmer dashboard';
      setError(msg);
      if (msg.toLowerCase().includes('authentication') || msg.toLowerCase().includes('farmer access')) {
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const u = getAuthUser();
    if (!u || u.role !== 'FARMER') {
      navigate('/login');
      return;
    }
    void loadAll();
    const unsub = subscribeRealtime(() => {
      void loadAll();
    });
    return unsub;
  }, []);

  const filteredMarket = useMemo(() => {
    return marketListings.filter((item) => {
      if (selectedCategory !== 'All Categories' && getCropCategory(item) !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.crop_name.toLowerCase().includes(q) ||
          (item.crop_name_kn || '').toLowerCase().includes(q) ||
          item.district.toLowerCase().includes(q) ||
          item.village.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [marketListings, selectedCategory, searchQuery]);

  async function handleAddCrop(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingCrop(true);
    setError(null);
    try {
      await apiFetch('/api/farmer/me/listings', {
        method: 'POST',
        body: JSON.stringify({
          crop_name: cropName,
          crop_name_kn: cropNameKn || undefined,
          category: cropCategory,
          photo_url: photoUrl || undefined,
          quantity: Number(quantity),
          unit,
          expected_price: Number(expectedPrice),
          availability_date: availabilityDate || 'Available now',
          quality_description: qualityDesc || undefined,
        }),
      });
      setToast(t('ನಿಮ್ಮ ಬೆಳೆ ಮತ್ತು ಫೋಟೋ ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ!', 'Your crop & photo were submitted for Admin approval!'));
      setCropName('');
      setCropNameKn('');
      setPhotoUrl(null);
      setQuantity('');
      setExpectedPrice('');
      setAvailabilityDate('');
      setQualityDesc('');
      setActiveTab('my_crops');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add crop');
    } finally {
      setSubmittingCrop(false);
    }
  }

  async function handleBuyEnquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!buyModalListing || !data) return;
    setSubmittingBuy(true);
    setError(null);
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: buyModalListing.id,
          buyer_name: data.farmer?.full_name || data.user.name,
          buyer_company: `${data.farmer?.village || ''}, ${data.farmer?.district || ''} (Farmer Buyer)`,
          buyer_phone: data.user.phone_number,
          requested_quantity: Number(buyQty),
          offered_price: Number(buyPrice),
          message: buyMsg || undefined,
        }),
      });
      setToast(t('ಖರೀದಿ ವಿಚಾರಣೆ ಕಳುಹಿಸಲಾಗಿದೆ!', 'Purchase request submitted!'));
      setBuyModalListing(null);
      setBuyQty('');
      setBuyPrice('');
      setBuyMsg('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit purchase request');
    } finally {
      setSubmittingBuy(false);
    }
  }

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-12 text-stone-500">Loading farmer dashboard...</div>;
  }

  const farmer = data?.farmer;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT SIDEBAR (Inspired by Agro Marketplace Reference) */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-stone-200 p-4 space-y-5 shadow-sm">
          <div className="bg-stone-50 rounded-xl p-3 border border-stone-200/80 space-y-1.5">
            <p className="text-[11px] text-stone-500 font-medium">{t('ಲಾಗಿನ್ ಆಗಿರುವುದು:', 'Logged as:')}</p>
            <p className="font-bold text-stone-900 text-sm">{farmer?.full_name || data?.user.name}</p>
            <p className="text-xs text-stone-600 flex items-center gap-1">
              <Phone className="w-3 h-3 text-green-700" />
              {data?.user.phone_number}
            </p>
            {farmer && (
              <div className="pt-1 flex flex-wrap gap-1">
                <StatusBadge status={farmer.farmer_verification_status} />
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400 px-2 mb-2">
              {t('ಮಾರುಕಟ್ಟೆ (Marketplace)', 'Marketplace')}
            </p>
            <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl mb-3">
              <button
                type="button"
                onClick={() => setActiveTab('marketplace')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === 'marketplace' ? 'bg-green-800 text-white shadow-sm' : 'text-stone-700'
                }`}
              >
                {t('ಬೆಳೆ ಖರೀದಿ', 'Buy Crops')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('add_crop')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === 'add_crop' ? 'bg-green-800 text-white shadow-sm' : 'text-stone-700'
                }`}
              >
                {t('ಬೆಳೆ ಮಾರಾಟ', 'Sell Crop')}
              </button>
            </div>

            <nav className="space-y-1">
              {[
                { key: 'add_crop' as const, label: t('ಹೊಸ ಬೆಳೆ ಸೇರಿಸಿ', 'Add Product (Sell)'), icon: PlusCircle },
                { key: 'my_crops' as const, label: t(`ನನ್ನ ಬೆಳೆಗಳು (${data?.listings.length || 0})`, `My Products (${data?.listings.length || 0})`), icon: Package },
                { key: 'my_sales' as const, label: t(`ನನ್ನ ಮಾರಾಟ (${data?.enquiries.length || 0})`, `My Sales (${data?.enquiries.length || 0})`), icon: TrendingUp },
                { key: 'my_orders' as const, label: t(`ನನ್ನ ಖರೀದಿಗಳು (${data?.myPurchases?.length || 0})`, `My Orders (${data?.myPurchases?.length || 0})`), icon: ShoppingCart },
                { key: 'marketplace' as const, label: t('ಮಾರುಕಟ್ಟೆ ನೋಡಿ', 'Browse Marketplace'), icon: ShoppingBag },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      activeTab === item.key
                        ? 'bg-green-50 text-green-800 font-semibold'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-stone-200 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400 px-2 mb-2">
              {t('ವರ್ಗಗಳು (Categories)', 'Categories')}
            </p>
            <div className="space-y-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setActiveTab('marketplace');
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-green-100 text-green-900 font-semibold'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-stone-200 pt-3 space-y-2">
            <Link
              to="/voice-registration"
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-400 text-stone-950 font-bold text-xs hover:bg-amber-300"
            >
              <Mic className="w-4 h-4" />
              {t('ಕನ್ನಡ ಧ್ವನಿ ಸಹಾಯಕ', 'Kannada Voice AI')}
            </Link>
            <button
              type="button"
              onClick={() => {
                clearAuthSession();
                navigate('/login');
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-stone-200 text-xs font-medium text-stone-600 hover:bg-stone-100"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('ಲಾಗ್‌ಔಟ್ (Logout)', 'Logout')}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <div className="lg:col-span-9 space-y-5">
          {toast && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                {toast}
              </span>
              <button type="button" onClick={() => setToast(null)} className="text-xs underline">Dismiss</button>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {/* Top Search Bar */}
          {activeTab === 'marketplace' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-stone-900">
                  {t('ಬೆಳೆ ಮಾರುಕಟ್ಟೆ — ಖರೀದಿ ಮತ್ತು ಮಾರಾಟ', 'Crop Marketplace — Buy & Sell')}
                </h1>
                <p className="text-xs text-stone-500">
                  {t('ಅನುಮೋದಿತ ರೈತರ ಬೆಳೆಗಳನ್ನು ಖರೀದಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಬೆಳೆ ಮಾರಾಟ ಮಾಡಿ.', 'Buy verified produce from farmers or list your own crops.')}
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('ಬೆಳೆ ಅಥವಾ ಜಿಲ್ಲೆ ಹುಡುಕಿ...', 'Search crop or district...')}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
                />
              </div>
            </div>
          )}

          {/* MARKETPLACE GRID (BUY CROPS) */}
          {activeTab === 'marketplace' && (
            filteredMarket.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-3">
                <ShoppingBag className="w-10 h-10 text-stone-300 mx-auto" />
                <p className="font-semibold text-stone-700">
                  {t('ಪ್ರಸ್ತುತ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಯಾವುದೇ ಬೆಳೆಗಳಿಲ್ಲ.', 'No published crops in the marketplace yet.')}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('add_crop')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-700 text-white text-sm font-semibold hover:bg-green-800"
                >
                  <PlusCircle className="w-4 h-4" />
                  {t('ನಿಮ್ಮ ಮೊದಲ ಬೆಳೆ ಸೇರಿಸಿ', 'List Your First Crop')}
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredMarket.map((item) => (
                  <div key={item.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between">
                    {item.photo_url ? (
                      <div className="relative h-40 bg-stone-100">
                        <img
                          src={item.photo_url}
                          alt={item.crop_name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-green-900/80 text-white text-[11px] font-medium">
                          {getCropCategory(item)}
                        </span>
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-stone-950/75 text-white text-[11px] font-semibold">
                          {item.seller_role === 'BUYER' ? 'Trader Supply' : 'Sell'}
                        </span>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-br from-green-800 to-emerald-700 p-4 text-white">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/20 font-medium">
                            {getCropCategory(item)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-stone-950/60 font-semibold">
                            {item.seller_role === 'BUYER' ? 'Trader Supply' : 'Sell'}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold">
                          {item.crop_name_kn ? `${item.crop_name_kn} (${item.crop_name})` : item.crop_name}
                        </h3>
                      </div>
                    )}

                    <div className="p-4 space-y-2.5 text-sm">
                      {item.photo_url && (
                        <h3 className="text-base font-bold text-stone-900">
                          {item.crop_name_kn ? `${item.crop_name_kn} (${item.crop_name})` : item.crop_name}
                        </h3>
                      )}
                      <div className="flex items-baseline justify-between">
                        <span className="text-stone-500 text-xs">{t('ಬೆಲೆ:', 'Price:')}</span>
                        <span className="text-lg font-bold text-green-800">₹{item.expected_price}/{item.unit === 'kg' ? 'kg' : item.unit}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-600">
                        <span>{t('ಲಭ್ಯವಿರುವ ಪ್ರಮಾಣ:', 'Available:')}</span>
                        <span className="font-semibold text-stone-900">{item.quantity} {item.unit}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-green-700" />
                          {item.village}, {item.district}
                        </span>
                        <StatusBadge status={item.farmer_verification_status || 'FARMER_APPROVED'} />
                      </div>
                      <p className="text-xs text-stone-500">
                        {t('ಮಾರಾಟಗಾರ:', 'Sold by:')} <strong className="text-stone-700">{item.farmer_name || 'Verified Farmer'}</strong>
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          setBuyModalListing(item);
                          setBuyQty(String(item.quantity));
                          setBuyPrice(String(item.expected_price));
                        }}
                        className="w-full mt-2 py-2.5 rounded-xl bg-green-700 text-white font-semibold text-xs hover:bg-green-800"
                      >
                        {t('ಖರೀದಿ ವಿನಂತಿ ಕಳುಹಿಸಿ (Buy / Enquire)', 'Buy / Request Quote')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* ADD CROP (SELL) */}
          {activeTab === 'add_crop' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-stone-900">
                    {t('ಮಾರಾಟಕ್ಕೆ ಬೆಳೆ ಸೇರಿಸಿ (Sell Your Crop)', 'Add Crop for Sale')}
                  </h2>
                  <p className="text-xs text-stone-500">
                    {t('ಕೆಳಗಿನ ಫಾರ್ಮ್ ಭರ್ತಿ ಮಾಡಿ ಅಥವಾ ಕನ್ನಡ ಧ್ವನಿ ಸಹಾಯಕ ಬಳಸಿ.', 'Fill the form below or use the Kannada Voice Assistant.')}
                  </p>
                </div>
                <Link
                  to="/voice-registration"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold hover:bg-amber-300"
                >
                  <Mic className="w-4 h-4" />
                  {t('ಧ್ವನಿ ಮೂಲಕ ಸೇರಿಸಿ', 'Use Voice Assistant')}
                </Link>
              </div>

              <form onSubmit={handleAddCrop} className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಬೆಳೆ ಹೆಸರು (Crop Name)', 'Crop Name (English)')}
                  </label>
                  <input
                    type="text"
                    value={cropName}
                    onChange={(e) => setCropName(e.target.value)}
                    placeholder="e.g. Tomato"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಕನ್ನಡ ಹೆಸರು (ಐಚ್ಛಿಕ)', 'Kannada Name (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={cropNameKn}
                    onChange={(e) => setCropNameKn(e.target.value)}
                    placeholder="ಉದಾ: ಟೊಮ್ಯಾಟೊ"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಪ್ರಮಾಣ (Quantity)', 'Quantity')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="500"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                      required
                    />
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as CropListing['unit'])}
                      className="px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                    >
                      <option value="kg">kg</option>
                      <option value="quintal">quintal</option>
                      <option value="ton">ton</option>
                      <option value="bag">bag</option>
                      <option value="crate">crate</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ನಿರೀಕ್ಷಿತ ಬೆಲೆ ₹/ಕೆಜಿ (Expected Price)', 'Expected Price (₹ / kg)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={expectedPrice}
                    onChange={(e) => setExpectedPrice(e.target.value)}
                    placeholder="20"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಲಭ್ಯತೆ ದಿನಾಂಕ (Availability)', 'Availability Date')}
                  </label>
                  <input
                    type="text"
                    value={availabilityDate}
                    onChange={(e) => setAvailabilityDate(e.target.value)}
                    placeholder="e.g. Next week / Tomorrow"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಗುಣಮಟ್ಟ ವಿವರ (Self-Declared Quality)', 'Quality Description (Self-Declared)')}
                  </label>
                  <input
                    type="text"
                    value={qualityDesc}
                    onChange={(e) => setQualityDesc(e.target.value)}
                    placeholder="e.g. Fresh Grade A"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ವರ್ಗ (Category)', 'Category')}
                  </label>
                  <select
                    value={cropCategory}
                    onChange={(e) => setCropCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    <option value="Vegetables">Vegetables</option>
                    <option value="Grains & Millets">Grains & Millets</option>
                    <option value="Fruits">Fruits</option>
                    <option value="Spices & Cash Crops">Spices & Cash Crops</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('ಬೆಳೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (Admin Approval)', 'Upload Crop Photo (for Admin Approval)')}
                  </label>
                  <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-green-400 bg-green-50/50 text-xs font-medium text-green-800 cursor-pointer hover:bg-green-50">
                    <ImagePlus className="w-4 h-4 shrink-0" />
                    <span>{photoUrl ? t('ಫೋಟೋ ಆಯ್ಕೆಯಾಗಿದೆ (ಬದಲಾಯಿಸಿ)', 'Photo selected (Change)') : t('ಬೆಳೆಯ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ', 'Choose crop photo')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await readCompressedImageDataUrl(file);
                          setPhotoUrl(dataUrl);
                        } catch {
                          setError('Could not process image');
                        }
                      }}
                    />
                  </label>
                  {photoUrl && (
                    <img src={photoUrl} alt="Crop preview" className="mt-2 h-24 w-36 object-cover rounded-xl border border-stone-200" />
                  )}
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submittingCrop}
                    className="px-6 py-3 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
                  >
                    {submittingCrop ? t('ಸೇರಿಸಲಾಗುತ್ತಿದೆ...', 'Posting...') : t('ಮಾರಾಟಕ್ಕೆ ಪಟ್ಟಿ ಮಾಡಿ (Post Crop)', 'Post Crop for Sale')}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* MY CROPS */}
          {activeTab === 'my_crops' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
              <h2 className="text-lg font-bold text-stone-900">{t('ನನ್ನ ಬೆಳೆ ಪಟ್ಟಿಗಳು (My Products)', 'My Products')}</h2>
              {!data?.listings.length ? (
                <p className="text-sm text-stone-500">{t('ಇನ್ನೂ ಯಾವುದೇ ಬೆಳೆ ಪಟ್ಟಿ ಇಲ್ಲ.', 'No crop listings yet.')}</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {data.listings.map((l) => (
                    <div key={l.id} className="border border-stone-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-900">
                          {l.crop_name_kn ? `${l.crop_name_kn} (${l.crop_name})` : l.crop_name}
                        </span>
                        <StatusBadge status={l.listing_status} />
                      </div>
                      <p className="text-sm text-stone-600">
                        {l.quantity} {l.unit} • ₹{l.expected_price}/kg • {l.availability_date}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MY SALES (INCOMING ENQUIRIES) */}
          {activeTab === 'my_sales' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
              <h2 className="text-lg font-bold text-stone-900">{t('ಖರೀದಿದಾರರ ವಿಚಾರಣೆಗಳು (My Sales)', 'Incoming Buyer Enquiries')}</h2>
              {!data?.enquiries.length ? (
                <p className="text-sm text-stone-500">{t('ಇನ್ನೂ ಯಾವುದೇ ವಿಚಾರಣೆ ಬಂದಿಲ್ಲ.', 'No incoming enquiries yet.')}</p>
              ) : (
                <div className="space-y-3">
                  {data.enquiries.map((e) => (
                    <div key={e.id} className="border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-stone-900">{e.buyer_name}</p>
                        <p className="text-sm text-stone-600">
                          {e.crop_name} • {e.requested_quantity} kg @ ₹{e.offered_price}/kg
                        </p>
                      </div>
                      <StatusBadge status={e.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MY ORDERS (FARMER BUYING CROPS) */}
          {activeTab === 'my_orders' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
              <h2 className="text-lg font-bold text-stone-900">{t('ನನ್ನ ಖರೀದಿ ವಿನಂತಿಗಳು (My Orders)', 'My Purchase Requests')}</h2>
              {!data?.myPurchases?.length ? (
                <p className="text-sm text-stone-500">{t('ನೀವು ಇನ್ನೂ ಯಾವುದೇ ಬೆಳೆ ಖರೀದಿ ವಿನಂತಿ ಕಳುಹಿಸಿಲ್ಲ.', 'You have not sent any purchase requests yet.')}</p>
              ) : (
                <div className="space-y-3">
                  {data.myPurchases.map((e) => (
                    <div key={e.id} className="border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-stone-900">{e.crop_name}</p>
                        <p className="text-sm text-stone-600">
                          {e.requested_quantity} kg @ ₹{e.offered_price}/kg • {e.district}
                        </p>
                      </div>
                      <StatusBadge status={e.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Buy / Enquire Modal */}
      {buyModalListing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                {t('ಖರೀದಿ ವಿನಂತಿ:', 'Buy / Request Quote:')} {buyModalListing.crop_name}
              </h3>
              <button type="button" onClick={() => setBuyModalListing(null)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBuyEnquiry} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('ಬೇಕಾದ ಪ್ರಮಾಣ (kg)', 'Required Quantity (kg)')}
                </label>
                <input
                  type="number"
                  min="1"
                  value={buyQty}
                  onChange={(e) => setBuyQty(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('ನೀವು ನೀಡುವ ಬೆಲೆ ₹/ಕೆಜಿ', 'Offered Price (₹/kg)')}
                </label>
                <input
                  type="number"
                  min="0"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('ಸಂದೇಶ (ಐಚ್ಛಿಕ)', 'Message (Optional)')}
                </label>
                <textarea
                  rows={2}
                  value={buyMsg}
                  onChange={(e) => setBuyMsg(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingBuy}
                className="w-full py-2.5 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
              >
                {submittingBuy ? t('ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Submitting...') : t('ವಿನಂತಿ ಕಳುಹಿಸಿ', 'Submit Purchase Request')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
