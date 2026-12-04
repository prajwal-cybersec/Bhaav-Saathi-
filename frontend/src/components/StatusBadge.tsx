import React from 'react';

const STYLES: Record<string, string> = {
  FARMER_APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PHONE_VERIFIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PUBLISHED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  SAVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',

  FARMER_VERIFICATION_PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PHONE_PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800 border-amber-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  IN_PROGRESS: 'bg-sky-100 text-sky-800 border-sky-200',
  AWAITING_CONFIRMATION: 'bg-sky-100 text-sky-800 border-sky-200',

  ADDITIONAL_INFORMATION_REQUIRED: 'bg-orange-100 text-orange-800 border-orange-200',
  FARMER_REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  DEMO_SIMULATOR: 'bg-violet-100 text-violet-800 border-violet-200',
  EXOTEL_REAL: 'bg-green-100 text-green-800 border-green-200',
};

export const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const cls = STYLES[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  const display = label || status.replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {display}
    </span>
  );
};
