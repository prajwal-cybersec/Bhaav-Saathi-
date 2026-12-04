import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, User, Wheat, PhoneCall, ShoppingBag } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { CallSession, CropListing, FarmerProfile, PurchaseEnquiry } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export const FarmerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{
    farmer: FarmerProfile;
    listings: CropListing[];
    enquiries: PurchaseEnquiry[];
    calls: CallSession[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiFetch<typeof data>(`/api/farmers/${id}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile'));
  }, [id]);

  if (error) {
    return <div className="max-w-5xl mx-auto p-8 text-rose-700">{error}</div>;
  }
  if (!data) {
    return <div className="max-w-5xl mx-auto p-8 text-stone-500">Loading farmer profile...</div>;
  }

  const { farmer, listings, enquiries, calls } = data;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-green-800 hover:underline">
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-green-100 text-green-800 flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-stone-900">{farmer.full_name}</h1>
            <p className="text-sm text-stone-600">
              {farmer.village}, {farmer.district} • Preferred Language: {farmer.preferred_language.toUpperCase()}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              Phone: {farmer.phone_number} • Source: {farmer.registration_source}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={farmer.phone_verification_status} />
          <StatusBadge status={farmer.farmer_verification_status} />
        </div>
      </div>

      {/* Produce Listings */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
          <Wheat className="w-5 h-5 text-green-700" />
          Produce Listings ({listings.length})
        </h2>
        {listings.length === 0 ? (
          <p className="text-sm text-stone-500">No crop listings yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {listings.map((l) => (
              <div key={l.id} className="border border-stone-200 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">
                    {l.crop_name} {l.crop_name_kn ? `(${l.crop_name_kn})` : ''}
                  </span>
                  <StatusBadge status={l.listing_status} />
                </div>
                <p className="text-sm text-stone-700">
                  {l.quantity} {l.unit} • ₹{l.expected_price}/kg • Available: {l.availability_date}
                </p>
                <p className="text-xs text-stone-500">{l.quality_description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Enquiries & Call History */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-green-700" />
            Buyer Enquiries ({enquiries.length})
          </h2>
          {enquiries.length === 0 ? (
            <p className="text-sm text-stone-500">No enquiries received yet.</p>
          ) : (
            <div className="space-y-2">
              {enquiries.map((e) => (
                <div key={e.id} className="p-3 rounded-xl border border-stone-200 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{e.buyer_name}</span>
                    <StatusBadge status={e.status} />
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    {e.requested_quantity} kg @ ₹{e.offered_price}/kg
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-green-700" />
            Voice Call History ({calls.length})
          </h2>
          {calls.length === 0 ? (
            <p className="text-sm text-stone-500">No voice calls linked.</p>
          ) : (
            <div className="space-y-2">
              {calls.map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-stone-200 text-sm">
                  <div className="flex items-center justify-between">
                    <StatusBadge status={c.call_mode} />
                    <StatusBadge status={c.call_status} />
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Language: {c.language.toUpperCase()} • {new Date(c.started_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
