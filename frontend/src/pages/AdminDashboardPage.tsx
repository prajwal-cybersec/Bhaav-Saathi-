import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Clock,
  PhoneCall,
  Wheat,
  ShoppingBag,
  LogOut,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, clearAuthSession, getAdminToken, getAuthUser, setAdminToken, subscribeRealtime } from '../lib/api';
import {
  AdminSummary,
  CallSession,
  CropListing,
  FarmerProfile,
  PurchaseEnquiry,
} from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

type TabKey = 'overview' | 'farmers' | 'listings' | 'enquiries';

function maskPhone(phone: string): string {
  if (phone.length < 6) return phone;
  return `${phone.slice(0, 6)}••••${phone.slice(-2)}`;
}

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('overview');
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [farmers, setFarmers] = useState<FarmerProfile[]>([]);
  const [calls, setCalls] = useState<CallSession[]>([]);
  const [listings, setListings] = useState<CropListing[]>([]);
  const [enquiries, setEnquiries] = useState<PurchaseEnquiry[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [sum, frm, cls, lst, enq] = await Promise.all([
        apiFetch<AdminSummary>('/api/admin/summary'),
        apiFetch<FarmerProfile[]>('/api/farmers'),
        apiFetch<CallSession[]>('/api/calls'),
        apiFetch<CropListing[]>('/api/admin/listings'),
        apiFetch<PurchaseEnquiry[]>('/api/enquiries'),
      ]);
      setSummary(sum);
      setFarmers(frm);
      setCalls(cls);
      setListings(lst);
      setEnquiries(enq);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin data';
      setError(msg);
      if (msg.toLowerCase().includes('authentication')) {
        clearAuthSession();
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const authUser = getAuthUser();
    if (!getAdminToken() || authUser?.role !== 'ADMIN') {
      navigate('/login', { replace: true });
      return;
    }
    void loadAll();
    const unsub = subscribeRealtime(() => {
      void loadAll();
    });
    return unsub;
  }, []);

  async function publishListing(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/admin/listings/${id}/publish`, { method: 'POST' });
      setToast('Crop listing published to Buyer Marketplace!');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish listing');
    }
  }

  async function rejectListing(id: string) {
    setError(null);
    try {
      await apiFetch(`/api/admin/listings/${id}/reject`, { method: 'POST' });
      setToast('Listing rejected.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject listing');
    }
  }

  async function updateEnquiryStatus(id: string, status: PurchaseEnquiry['status']) {
    try {
      await apiFetch(`/api/enquiries/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setToast(`Enquiry marked ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update enquiry');
    }
  }

  function handleLogout() {
    clearAuthSession();
    navigate('/login');
  }

  const filteredFarmers = farmers.filter((f) => {
    const matchesStatus = filterStatus === 'ALL' || f.farmer_verification_status === filterStatus;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      f.full_name.toLowerCase().includes(q) ||
      f.village.toLowerCase().includes(q) ||
      f.district.toLowerCase().includes(q) ||
      f.phone_number.includes(q);
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return <div className="max-w-7xl mx-auto p-8 text-stone-500">Loading Admin Dashboard...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">Admin Operations Dashboard</h1>
          <p className="text-sm text-stone-600">
            Live voice onboarding monitor, farmer verification, produce approvals, and buyer enquiries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="p-2 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-medium hover:bg-stone-50"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <SummaryCard icon={Users} label="Total Farmers" value={summary.totalFarmers} />
          <SummaryCard icon={UserCheck} label="Verified Farmers" value={summary.verifiedFarmers} accent="emerald" />
          <SummaryCard icon={Clock} label="Pending Review" value={summary.pendingVerification} accent="amber" />
          <SummaryCard icon={Wheat} label="Produce Listings" value={summary.totalListings} />
          <SummaryCard icon={ShoppingBag} label="Buyer Enquiries" value={summary.totalEnquiries} />
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {(
          [
            ['overview', 'Farmer Verification'],
            ['farmers', 'Farmer Management'],
            ['listings', 'Crop Listings'],
            ['enquiries', 'Buyer Enquiries'],
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === key
                ? 'bg-green-700 text-white'
                : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Farmer Verification Table */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-lg font-bold text-stone-900">Farmer Verification Queue</h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['ALL', 'All'],
                  ['FARMER_VERIFICATION_PENDING', 'Pending'],
                  ['FARMER_APPROVED', 'Verified'],
                  ['ADDITIONAL_INFORMATION_REQUIRED', 'Info Required'],
                  ['FARMER_REJECTED', 'Rejected'],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFilterStatus(val)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      filterStatus === val
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-stone-500 uppercase bg-stone-50 border-y border-stone-200">
                  <tr>
                    <th className="py-3 px-3">Farmer</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Village / District</th>
                    <th className="py-3 px-3">Phone Check</th>
                    <th className="py-3 px-3">Farmer Status</th>
                    <th className="py-3 px-3">Source</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredFarmers.map((f) => (
                    <tr key={f.id} className="hover:bg-stone-50/70">
                      <td className="py-3 px-3 font-semibold text-stone-900">
                        {f.full_name}
                        {f.is_demo && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">
                            DEMO
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-stone-600">{maskPhone(f.phone_number)}</td>
                      <td className="py-3 px-3 text-stone-600">
                        {f.village}, {f.district}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={f.phone_verification_status} />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={f.farmer_verification_status} />
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-stone-600">
                        {f.registration_source}
                      </td>
                      <td className="py-3 px-3 text-right space-x-2">
                        <Link
                          to={`/admin/verify/${f.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                        >
                          Review
                        </Link>
                        <Link
                          to={`/farmers/${f.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-stone-700 text-xs font-medium hover:bg-stone-100"
                        >
                          Profile
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: FARMER MANAGEMENT */}
      {tab === 'farmers' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg font-bold text-stone-900">Farmer Management</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, village, district..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFarmers.map((f) => (
              <div key={f.id} className="border border-stone-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-stone-900">{f.full_name}</h3>
                    <p className="text-xs text-stone-500">
                      {f.village}, {f.district} • Lang: {f.preferred_language.toUpperCase()}
                    </p>
                  </div>
                  <StatusBadge status={f.farmer_verification_status} />
                </div>
                <div className="text-xs text-stone-600 space-y-1">
                  <p>Phone: {f.phone_number}</p>
                  <p>Farming Type: {f.farming_type}</p>
                  <p>Source: <span className="font-mono">{f.registration_source}</span></p>
                </div>
                <div className="flex gap-2 pt-2 border-t border-stone-100">
                  <Link
                    to={`/farmers/${f.id}`}
                    className="flex-1 text-center py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    View Full Profile
                  </Link>
                  <Link
                    to={`/admin/verify/${f.id}`}
                    className="flex-1 text-center py-1.5 rounded-lg bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                  >
                    Verify / Review
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CROP LISTINGS */}
      {tab === 'listings' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">Crop Listings Management</h2>
            <span className="text-xs text-stone-500">
              Farmer must be approved before a listing can be published.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-stone-500 uppercase bg-stone-50 border-y border-stone-200">
                <tr>
                  <th className="py-3 px-3">Photo</th>
                  <th className="py-3 px-3">Crop</th>
                  <th className="py-3 px-3">Farmer</th>
                  <th className="py-3 px-3">Quantity &amp; Price</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-3">
                      {l.photo_url ? (
                        <img
                          src={l.photo_url}
                          alt={l.crop_name}
                          className="w-14 h-14 object-cover rounded-lg border border-stone-200"
                        />
                      ) : (
                        <span className="text-[11px] text-stone-400">No photo</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-stone-900">
                      {l.crop_name} {l.crop_name_kn ? `(${l.crop_name_kn})` : ''}
                      <p className="text-[11px] font-normal text-stone-500">
                        {l.quality_is_self_declared ? 'Self-declared quality' : 'Inspected'}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-stone-700">
                      {l.farmer_name}
                      <div className="mt-0.5">
                        <StatusBadge status={l.farmer_verification_status || 'FARMER_VERIFICATION_PENDING'} />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-stone-700">
                      {l.quantity} {l.unit} • ₹{l.expected_price}/{l.price_unit.replace('per ', '')}
                    </td>
                    <td className="py-3 px-3 text-stone-600">
                      {l.village}, {l.district}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={l.listing_status} />
                    </td>
                    <td className="py-3 px-3 text-right space-x-2">
                      {l.listing_status !== 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={() => void publishListing(l.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Publish
                        </button>
                      )}
                      {l.listing_status !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => void rejectListing(l.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: ENQUIRIES */}
      {tab === 'enquiries' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">Buyer Purchase Enquiries</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-stone-500 uppercase bg-stone-50 border-y border-stone-200">
                <tr>
                  <th className="py-3 px-3">Buyer</th>
                  <th className="py-3 px-3">Crop / Farmer</th>
                  <th className="py-3 px-3">Qty &amp; Offer</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {enquiries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-stone-900">{e.buyer_name}</p>
                      <p className="text-xs text-stone-500">
                        {e.buyer_company || 'Direct Buyer'} • {e.buyer_phone}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-stone-900">{e.crop_name}</p>
                      <p className="text-xs text-stone-500">
                        {e.farmer_name} ({e.district})
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      {e.requested_quantity} kg @ ₹{e.offered_price}/kg
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={e.status} />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <select
                        value={e.status}
                        onChange={(ev) =>
                          void updateEnquiryStatus(e.id, ev.target.value as PurchaseEnquiry['status'])
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-medium"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="REVIEWED">REVIEWED</option>
                        <option value="ACCEPTED">ACCEPTED</option>
                        <option value="REJECTED">REJECTED</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* END TABS */}
    </div>
  );
};

const SummaryCard: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  accent?: 'emerald' | 'amber' | 'sky';
}> = ({ icon: Icon, label, value, accent }) => {
  const color =
    accent === 'emerald'
      ? 'text-emerald-700 bg-emerald-50'
      : accent === 'amber'
      ? 'text-amber-700 bg-amber-50'
      : accent === 'sky'
      ? 'text-sky-700 bg-sky-50'
      : 'text-green-800 bg-green-50';
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
      <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center mb-2.5`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-extrabold text-stone-900">{value}</p>
      <p className="text-xs font-medium text-stone-500 mt-0.5">{label}</p>
    </div>
  );
};
