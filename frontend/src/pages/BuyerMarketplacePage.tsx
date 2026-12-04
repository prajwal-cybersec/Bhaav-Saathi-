import React, { useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  Calendar,
  Scale,
  BadgeCheck,
  ShoppingBag,
  X,
  CheckCircle2,
  Sprout,
} from 'lucide-react';
import { apiFetch, subscribeRealtime } from '../lib/api';
import { CropListing } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

const CROP_THEMES: Record<string, string> = {
  tomato: 'from-rose-500 to-orange-500',
  onion: 'from-purple-500 to-pink-500',
  potato: 'from-amber-600 to-yellow-600',
  ragi: 'from-amber-700 to-stone-700',
  paddy: 'from-emerald-600 to-green-700',
};

function getCropGradient(crop: string): string {
  const lower = crop.toLowerCase();
  for (const [k, v] of Object.entries(CROP_THEMES)) {
    if (lower.includes(k)) return v;
  }
  return 'from-green-700 to-emerald-600';
}

export const BuyerMarketplacePage: React.FC = () => {
  const [listings, setListings] = useState<CropListing[]>([]);
  const [cropQuery, setCropQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [minQty, setMinQty] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerCompany, setBuyerCompany] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [requestedQty, setRequestedQty] = useState('');
  const [offeredPrice, setOfferedPrice] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadListings() {
    const params = new URLSearchParams();
    if (cropQuery.trim()) params.set('crop', cropQuery.trim());
    if (districtFilter !== 'ALL') params.set('district', districtFilter);
    if (minQty.trim()) params.set('minQty', minQty.trim());
    try {
      const data = await apiFetch<CropListing[]>(`/api/listings?${params.toString()}`);
      setListings(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadListings();
    const unsub = subscribeRealtime((ev) => {
      if (ev.event === 'listing_updated') {
        void loadListings();
      }
    });
    return unsub;
  }, [cropQuery, districtFilter, minQty]);

  const districts = Array.from(new Set(listings.map((l) => l.district))).sort();

  function openEnquiry(listing: CropListing) {
    setSelectedListing(listing);
    setRequestedQty(String(listing.quantity));
    setOfferedPrice(String(listing.expected_price));
    setErrorMsg(null);
  }

  async function handleSubmitEnquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedListing) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: selectedListing.id,
          buyer_name: buyerName,
          buyer_company: buyerCompany,
          buyer_phone: buyerPhone,
          requested_quantity: Number(requestedQty),
          offered_price: Number(offeredPrice),
          message,
        }),
      });
      setSuccessMsg(`Enquiry submitted for ${selectedListing.crop_name}! Track it in the Buyer Dashboard.`);
      setSelectedListing(null);
      setBuyerName('');
      setBuyerCompany('');
      setBuyerPhone('');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit enquiry');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-stone-900">Buyer Produce Marketplace</h1>
          <p className="text-stone-600 mt-1">
            Browse verified farmers’ approved produce. Farmer contact numbers remain protected until enquiry review.
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between text-sm font-medium">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm grid sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={cropQuery}
            onChange={(e) => setCropQuery(e.target.value)}
            placeholder="Search crop (e.g. Tomato, ಟೊಮ್ಯಾಟೊ)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
        >
          <option value="ALL">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          value={minQty}
          onChange={(e) => setMinQty(e.target.value)}
          placeholder="Minimum quantity (kg)"
          className="px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
        />
      </div>

      {/* Listings Grid */}
      {loading ? (
        <p className="text-stone-500">Loading approved produce...</p>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500">
          No published produce matches your filters right now.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden flex flex-col"
            >
              <div className={`h-32 bg-gradient-to-br ${getCropGradient(item.crop_name)} p-5 text-white flex flex-col justify-between`}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-sm">
                    <Sprout className="w-3.5 h-3.5" />
                    {item.is_demo ? 'Demo Listing' : 'Verified Farm'}
                  </span>
                  <span className="text-lg font-extrabold">
                    ₹{item.expected_price}/{item.price_unit.replace('per ', '')}
                  </span>
                </div>
                <div>
                  <h2 className="text-2xl font-bold leading-tight">
                    {item.crop_name} {item.crop_name_kn ? `• ${item.crop_name_kn}` : ''}
                  </h2>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5 text-sm text-stone-700">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-900">{item.farmer_name}</span>
                    <StatusBadge
                      status={item.farmer_verification_status || 'FARMER_APPROVED'}
                      label="Verified Farmer"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-stone-600">
                    <Scale className="w-4 h-4 text-green-700 shrink-0" />
                    <span>
                      Available: <strong>{item.quantity} {item.unit}</strong> ({item.standard_quantity_kg} kg)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-stone-600">
                    <MapPin className="w-4 h-4 text-green-700 shrink-0" />
                    <span>{item.village}, {item.district}</span>
                  </div>
                  <div className="flex items-center gap-2 text-stone-600">
                    <Calendar className="w-4 h-4 text-green-700 shrink-0" />
                    <span>Available: {item.availability_date}</span>
                  </div>
                  <p className="text-xs text-stone-500 bg-stone-50 border border-stone-200/70 rounded-lg p-2">
                    <BadgeCheck className="w-3.5 h-3.5 inline mr-1 text-amber-600" />
                    {item.quality_description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openEnquiry(item)}
                  className="w-full py-2.5 rounded-xl bg-green-700 text-white font-semibold hover:bg-green-800 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Submit Purchase Enquiry
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Enquiry Modal */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Enquire: {selectedListing.crop_name}
                </h3>
                <p className="text-xs text-stone-500">
                  {selectedListing.farmer_name} • {selectedListing.district}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                {errorMsg}
              </p>
            )}

            <form onSubmit={handleSubmitEnquiry} className="space-y-3 text-sm">
              <div>
                <label className="block font-medium text-stone-700 mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g., Suresh Shetty"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-medium text-stone-700 mb-1">Company / Mandi</label>
                <input
                  type="text"
                  value={buyerCompany}
                  onChange={(e) => setBuyerCompany(e.target.value)}
                  placeholder="e.g., Bengaluru Fresh Traders"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-medium text-stone-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="+91 98450 00002"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Quantity (kg) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={requestedQty}
                    onChange={(e) => setRequestedQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Offer (₹/kg) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={offeredPrice}
                    onChange={(e) => setOfferedPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-stone-700 mb-1">Message</label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Pickup preference or delivery notes..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-green-700 text-white font-semibold hover:bg-green-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Send Purchase Enquiry'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
