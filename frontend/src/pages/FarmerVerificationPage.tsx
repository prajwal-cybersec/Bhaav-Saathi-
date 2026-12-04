import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Phone,
  ShieldAlert,
  History,
} from 'lucide-react';
import { apiFetch, getAdminToken, getAuthUser } from '../lib/api';
import { FarmerProfile, VerificationAuditLog } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

export const FarmerVerificationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [logs, setLogs] = useState<VerificationAuditLog[]>([]);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadData() {
    if (!id) return;
    try {
      const data = await apiFetch<{
        farmer: FarmerProfile;
        auditLogs: VerificationAuditLog[];
      }>(`/api/farmers/${id}`);
      setFarmer(data.farmer);
      setLogs(data.auditLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load farmer');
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
    void loadData();
  }, [id]);

  async function handleSendOtp() {
    if (!farmer) return;
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>(
        '/api/phone-verification/send-otp',
        {
          method: 'POST',
          body: JSON.stringify({ phone_number: farmer.phone_number, farmer_id: farmer.id }),
        }
      );
      setOtpPreview(res.demoOtpPreview || null);
      setStatusMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!farmer) return;
    setError(null);
    try {
      await apiFetch('/api/phone-verification/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: farmer.phone_number,
          otp: otpCode,
          farmer_id: farmer.id,
        }),
      });
      setStatusMsg('Phone ownership verified!');
      setOtpCode('');
      setOtpPreview(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    }
  }

  async function handleApprove() {
    if (!farmer) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/verifications/${farmer.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          notes: notes || 'Approved via Demo Admin Review.',
          markPhoneVerified: true,
        }),
      });
      setStatusMsg('Farmer approved! You can now publish their produce listings.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    }
  }

  async function handleRequestInfo() {
    if (!farmer) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/verifications/${farmer.id}/request-info`, {
        method: 'POST',
        body: JSON.stringify({
          requestedInfo: notes || 'Please provide FPO or tenancy confirmation.',
        }),
      });
      setStatusMsg('Requested additional information.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function handleReject() {
    if (!farmer) return;
    if (!reason.trim()) {
      setError('Please enter a rejection reason.');
      return;
    }
    setError(null);
    try {
      await apiFetch(`/api/admin/verifications/${farmer.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setStatusMsg('Farmer verification rejected.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-stone-500">Loading verification record...</div>;
  }

  if (!farmer) {
    return <div className="max-w-5xl mx-auto p-8 text-rose-600">{error || 'Farmer not found'}</div>;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-medium text-green-800 hover:underline">
        <ArrowLeft className="w-4 h-4" />
        Back to Admin Dashboard
      </Link>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Demo Review Workflow:</strong> Manual admin &amp; FPO review supports smallholder, tenant, and sharecropper farmers (land ownership is not required). This demo review does not claim to be an authorised government registry check.
        </span>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm font-medium">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Farmer Details */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-stone-900">{farmer.full_name}</h1>
              <p className="text-sm text-stone-500">
                {farmer.village}, {farmer.district} • Source: {farmer.registration_source}
              </p>
            </div>
            {farmer.is_demo && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-100 text-violet-800">
                DEMO RECORD
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <p className="text-xs text-stone-500">Phone</p>
              <p className="font-semibold text-stone-900">{farmer.phone_number}</p>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <p className="text-xs text-stone-500">Farming Type</p>
              <p className="font-semibold text-stone-900">{farmer.farming_type}</p>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <p className="text-xs text-stone-500">Phone Verification</p>
              <div className="mt-1">
                <StatusBadge status={farmer.phone_verification_status} />
              </div>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <p className="text-xs text-stone-500">Farmer Status</p>
              <div className="mt-1">
                <StatusBadge status={farmer.farmer_verification_status} />
              </div>
            </div>
          </div>

          {/* Phone OTP Section */}
          <div className="border-t border-stone-100 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-green-700" />
                A. Phone Ownership Verification (Hashed OTP)
              </h2>
              <button
                type="button"
                onClick={handleSendOtp}
                className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
              >
                Send OTP
              </button>
            </div>
            {otpPreview && (
              <p className="text-xs bg-sky-50 border border-sky-200 text-sky-900 p-2 rounded-lg">
                Demo OTP Preview (dev only): <strong className="font-mono">{otpPreview}</strong>
              </p>
            )}
            <form onSubmit={handleVerifyOtp} className="flex gap-2">
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="flex-1 px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
              >
                Verify OTP
              </button>
            </form>
          </div>
        </div>

        {/* Farmer Status Review Actions */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold text-stone-900">B. Farmer-Status Verification Review</h2>
          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Review Notes / Requested Information
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Confirmed via Kolar FPO representative / tenant declaration."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApprove}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-green-700 text-white text-sm font-semibold hover:bg-green-800"
            >
              <CheckCircle2 className="w-4 h-4" />
              Approve Farmer
            </button>
            <button
              type="button"
              onClick={handleRequestInfo}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 text-amber-900 text-sm font-semibold hover:bg-amber-200"
            >
              <MessageSquareWarning className="w-4 h-4" />
              Request Info
            </button>
          </div>

          <div className="border-t border-stone-100 pt-3 space-y-2">
            <label className="block text-xs font-semibold text-stone-600">
              Rejection Reason (required to reject)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for rejection..."
                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
              />
              <button
                type="button"
                onClick={handleReject}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Verification Audit Log */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <History className="w-4 h-4 text-green-700" />
          Verification Audit History
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-stone-500">No audit entries yet.</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="text-sm border-l-2 border-green-600 pl-3 py-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-stone-900">{log.action}</span>
                  <span className="text-xs text-stone-500">by {log.actor_name}</span>
                  <span className="text-xs text-stone-400">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                {log.notes && <p className="text-stone-600 text-xs mt-0.5">{log.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
