import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  PackageCheck,
  MapPin,
  PlusCircle,
  ImagePlus,
  LogOut,
  X,
  UserCheck,
} from 'lucide-react';
import { apiFetch, clearAuthSession, getAuthUser, subscribeRealtime } from '../lib/api';
import { CropListing, PurchaseEnquiry } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';
import { readCompressedImageDataUrl } from '../lib/imageUpload';
import { useLanguage } from '../lib/i18n';

type TraderTab = 'approved_crops' | 'sell_inputs' | 'enquiries';

export const BuyerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const authUser = getAuthUser();

  const [tab, setTab] = useState<TraderTab>('approved_crops');
  const [enquiries, setEnquiries] = useState<PurchaseEnquiry[]>([]);
  const [approvedCrops, setApprovedCrops] = useState<CropListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Buy Crop Modal
  const [selectedCrop, setSelectedCrop] = useState<CropListing | null>(null);
  const [buyerName, setBuyerName] = useState(authUser?.name || '');
  const [buyerPhone, setBuyerPhone] = useState(authUser?.phone_number || '');
  const [reqQty, setReqQty] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [message, setMessage] = useState('');
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  // Sell Pesticide / Farm Input Form
  const [inputName, setInputName] = useState('');
  const [inputCategory, setInputCategory] = useState('Pesticides');
  const [inputQty, setInputQty] = useState('');
  const [inputUnit, setInputUnit] = useState<CropListing['unit']>('bag');
  const [inputPrice, setInputPrice] = useState('');
  const [inputDistrict, setInputDistrict] = useState('');
  const [inputDesc, setInputDesc] = useState('');
  const [inputPhoto, setInputPhoto] = useState<string | null>(null);
  const [submittingInput, setSubmittingInput] = useState(false);

  async function load() {
    try {
      const [enqRes, listRes] = await Promise.all([
        apiFetch<PurchaseEnquiry[]>('/api/enquiries'),
        apiFetch<CropListing[]>('/api/listings'),
      ]);
      setEnquiries(enqRes);
      setApprovedCrops(listRes.filter((l) => l.seller_role !== 'BUYER'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trader data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    const unsub = subscribeRealtime(() => {
      void load();
    });
    return unsub;
  }, []);

  async function handleBuySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCrop) return;
    setSubmittingEnquiry(true);
    setError(null);
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: selectedCrop.id,
          buyer_name: buyerName || authUser?.name || 'Trader',
          buyer_phone: buyerPhone || authUser?.phone_number || '',
          requested_quantity: Number(reqQty),
          offered_price: Number(offerPrice),
          message: message || undefined,
        }),
      });
      setToast(t('ನಿಮ್ಮ ಖರೀದಿ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ!', 'Purchase enquiry submitted to farmer!'));
      setSelectedCrop(null);
      setReqQty('');
      setOfferPrice('');
      setMessage('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit enquiry');
    } finally {
      setSubmittingEnquiry(false);
    }
  }

  async function handleSellInputSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingInput(true);
    setError(null);
    try {
      await apiFetch('/api/trader/me/products', {
        method: 'POST',
        body: JSON.stringify({
          crop_name: inputName,
          category: inputCategory,
          photo_url: inputPhoto || undefined,
          quantity: Number(inputQty),
          unit: inputUnit,
          expected_price: Number(inputPrice),
          district: inputDistrict || undefined,
          quality_description: inputDesc || undefined,
        }),
      });
      setToast(t('ನಿಮ್ಮ ಉತ್ಪನ್ನ ರೈತರ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಪ್ರಕಟವಾಗಿದೆ!', 'Your farm input/pesticide is now live for Farmers to buy!'));
      setInputName('');
      setInputQty('');
      setInputPrice('');
      setInputDesc('');
      setInputPhoto(null);
      setTab('approved_crops');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list product');
    } finally {
      setSubmittingInput(false);
    }
  }

  const total = enquiries.length;
  const pending = enquiries.filter((e) => e.status === 'PENDING' || e.status === 'REVIEWED').length;
  const accepted = enquiries.filter((e) => e.status === 'ACCEPTED').length;
  const completed = enquiries.filter((e) => e.status === 'COMPLETED').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-stone-900">
            {t('ವ್ಯಾಪಾರಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ (Business Trader Dashboard)', 'Business Trader Dashboard')}
          </h1>
          <p className="text-stone-600 text-sm">
            {t(
              'ನಿರ್ವಾಹಕರಿಂದ ಅನುಮೋದಿತ ರೈತರ ಬೆಳೆಗಳನ್ನು ಫೋಟೋ ಸಹಿತ ನೋಡಿ ಖರೀದಿಸಿ, ಮತ್ತು ಕೀಟನಾಶಕ/ಬೀಜಗಳನ್ನು ಮಾರಾಟ ಮಾಡಿ.',
              'View Admin-approved farmer crops with photos & farmer info, buy produce, or sell pesticides & farm inputs.'
            )}
          </p>
        </div>
        {authUser && (
          <button
            type="button"
            onClick={() => {
              clearAuthSession();
              navigate('/login');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm font-medium text-stone-700 hover:bg-stone-100 self-start"
          >
            <LogOut className="w-4 h-4" />
            {t('ಲಾಗ್‌ಔಟ್', 'Logout')}
          </button>
        )}
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between text-sm">
          <span className="font-medium">{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={ShoppingBag} label="Approved Farmer Crops" value={approvedCrops.length} />
        <StatCard icon={Clock} label="Pending Enquiries" value={pending} />
        <StatCard icon={CheckCircle2} label="Accepted Offers" value={accepted} />
        <StatCard icon={PackageCheck} label="Completed Orders" value={completed || total} />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('approved_crops')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            tab === 'approved_crops' ? 'bg-green-700 text-white' : 'bg-white border border-stone-200 text-stone-700'
          }`}
        >
          {t(`ಅನುಮೋದಿತ ರೈತರ ಬೆಳೆಗಳು (${approvedCrops.length})`, `Approved Farmer Crops (${approvedCrops.length})`)}
        </button>
        {authUser?.role === 'BUYER' && (
          <button
            type="button"
            onClick={() => setTab('sell_inputs')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'sell_inputs' ? 'bg-green-700 text-white' : 'bg-white border border-stone-200 text-stone-700'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            {t('ಕೀಟನಾಶಕ / ಬೀಜ ಮಾರಾಟ ಮಾಡಿ', 'Sell Pesticides & Farm Inputs')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('enquiries')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
            tab === 'enquiries' ? 'bg-green-700 text-white' : 'bg-white border border-stone-200 text-stone-700'
          }`}
        >
          {t(`ನನ್ನ ಖರೀದಿ ವಿಚಾರಣೆಗಳು (${enquiries.length})`, `My Enquiries (${enquiries.length})`)}
        </button>
      </div>

      {/* TAB 1: APPROVED FARMER CROPS WITH PHOTO & FARMER INFO */}
      {tab === 'approved_crops' && (
        loading ? (
          <p className="text-sm text-stone-500">Loading approved farmer crops...</p>
        ) : approvedCrops.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500">
            No Admin-approved farmer crops published yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {approvedCrops.map((crop) => (
              <div key={crop.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between">
                {crop.photo_url ? (
                  <img src={crop.photo_url} alt={crop.crop_name} className="w-full h-44 object-cover bg-stone-100" />
                ) : (
                  <div className="h-32 bg-gradient-to-br from-green-800 to-emerald-700 p-4 text-white flex items-end">
                    <h3 className="text-xl font-bold">
                      {crop.crop_name_kn ? `${crop.crop_name_kn} (${crop.crop_name})` : crop.crop_name}
                    </h3>
                  </div>
                )}

                <div className="p-5 space-y-3 text-sm">
                  {crop.photo_url && (
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-bold text-stone-900">
                        {crop.crop_name_kn ? `${crop.crop_name_kn} (${crop.crop_name})` : crop.crop_name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800 text-[11px] font-semibold">
                        {crop.category || 'Crop'}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs bg-stone-50 rounded-xl p-3 border border-stone-100">
                    <div>
                      <span className="text-stone-500 block">Expected Price</span>
                      <span className="font-bold text-green-800 text-sm">₹{crop.expected_price}/{crop.unit}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Quantity</span>
                      <span className="font-bold text-stone-900 text-sm">{crop.quantity} {crop.unit}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Available</span>
                      <span className="font-medium text-stone-800">{crop.availability_date}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">Quality</span>
                      <span className="font-medium text-stone-800">{crop.quality_description}</span>
                    </div>
                  </div>

                  {/* Farmer Details */}
                  <div className="border-t border-stone-100 pt-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-900">
                        <UserCheck className="w-3.5 h-3.5 text-green-700" />
                        {crop.farmer_name || 'Verified Farmer'}
                      </span>
                      <StatusBadge status={crop.farmer_verification_status || 'FARMER_APPROVED'} />
                    </div>
                    <p className="text-stone-600 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-green-700" />
                      {crop.village}, {crop.district}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCrop(crop);
                      setReqQty(String(crop.quantity));
                      setOfferPrice(String(crop.expected_price));
                    }}
                    className="w-full py-2.5 rounded-xl bg-green-700 text-white font-semibold text-xs hover:bg-green-800"
                  >
                    {t('ಈ ಬೆಳೆಯನ್ನು ಖರೀದಿಸಿ (Buy / Enquire)', 'Buy / Submit Offer')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 2: SELL PESTICIDES, SEEDS & FARM INPUTS */}
      {tab === 'sell_inputs' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6 max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-stone-900">
            {t('ರೈತರಿಗಾಗಿ ಕೀಟನಾಶಕ / ಬೀಜ / ಗೊಬ್ಬರ ಮಾರಾಟ ಮಾಡಿ', 'List Pesticides, Seeds & Farm Inputs for Farmers')}
          </h2>
          <form onSubmit={handleSellInputSubmit} className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Product Name</label>
              <input
                type="text"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                placeholder="e.g. Neem Organic Pesticide 1L"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={inputCategory}
                onChange={(e) => setInputCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
              >
                <option value="Pesticides">Pesticides</option>
                <option value="Seeds & Fertilizers">Seeds & Fertilizers</option>
                <option value="Farm Equipment">Farm Equipment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Stock Quantity</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={inputQty}
                  onChange={(e) => setInputQty(e.target.value)}
                  placeholder="50"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  required
                />
                <select
                  value={inputUnit}
                  onChange={(e) => setInputUnit(e.target.value as CropListing['unit'])}
                  className="px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  <option value="bag">bag</option>
                  <option value="crate">crate</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Price (₹ per unit)</label>
              <input
                type="number"
                min="0"
                value={inputPrice}
                onChange={(e) => setInputPrice(e.target.value)}
                placeholder="450"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">District</label>
              <input
                type="text"
                value={inputDistrict}
                onChange={(e) => setInputDistrict(e.target.value)}
                placeholder="e.g. Bengaluru"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Product Photo</label>
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-green-400 bg-green-50/50 text-xs font-medium text-green-800 cursor-pointer">
                <ImagePlus className="w-4 h-4 shrink-0" />
                <span>{inputPhoto ? 'Photo selected (Change)' : 'Upload product photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const dataUrl = await readCompressedImageDataUrl(file);
                    setInputPhoto(dataUrl);
                  }}
                />
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
              <input
                type="text"
                value={inputDesc}
                onChange={(e) => setInputDesc(e.target.value)}
                placeholder="Usage, dosage, or brand details"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submittingInput}
                className="px-6 py-2.5 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
              >
                {submittingInput ? 'Publishing...' : 'Publish Farm Input for Farmers'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: ENQUIRIES */}
      {tab === 'enquiries' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">Recent Purchase Enquiries</h2>
          {loading ? (
            <p className="text-sm text-stone-500">Loading enquiries...</p>
          ) : enquiries.length === 0 ? (
            <p className="text-sm text-stone-500">No enquiries submitted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-stone-500 uppercase bg-stone-50 border-y border-stone-200">
                  <tr>
                    <th className="py-3 px-3">Crop &amp; Farmer</th>
                    <th className="py-3 px-3">Buyer</th>
                    <th className="py-3 px-3">Quantity</th>
                    <th className="py-3 px-3">Offered Price</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {enquiries.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-stone-900">{e.crop_name}</p>
                        <p className="text-xs text-stone-500">
                          {e.farmer_name} • {e.district}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-stone-900">{e.buyer_name}</p>
                        <p className="text-xs text-stone-500">{e.buyer_company || 'Direct Buyer'}</p>
                      </td>
                      <td className="py-3 px-3">{e.requested_quantity} kg</td>
                      <td className="py-3 px-3 font-semibold">₹{e.offered_price}/kg</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={e.status} />
                      </td>
                      <td className="py-3 px-3 text-xs text-stone-500">
                        {new Date(e.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Buy Crop Modal */}
      {selectedCrop && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">
                Buy {selectedCrop.crop_name} from {selectedCrop.farmer_name}
              </h3>
              <button type="button" onClick={() => setSelectedCrop(null)} className="text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBuySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Your Name</label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Your Phone</label>
                <input
                  type="tel"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Quantity ({selectedCrop.unit})</label>
                  <input
                    type="number"
                    min="1"
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Offered Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Message</label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingEnquiry}
                className="w-full py-2.5 rounded-xl bg-green-700 text-white font-semibold text-sm hover:bg-green-800 disabled:opacity-50"
              >
                {submittingEnquiry ? 'Submitting...' : 'Submit Offer to Farmer'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
}) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
      <div className="flex items-center justify-between text-stone-500 mb-1.5">
        <span className="text-xs font-medium">{label}</span>
        <Icon className="w-4 h-4 text-green-700" />
      </div>
      <p className="text-2xl font-bold text-stone-900">{value}</p>
    </div>
  );
}
