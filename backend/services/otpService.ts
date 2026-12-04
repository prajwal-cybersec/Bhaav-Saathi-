import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { PhoneVerificationRecord } from '../types.js';

const OTP_SECRET = process.env.OTP_HASH_SECRET || 'bhaav-saathi-dev-otp-secret';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_ATTEMPTS = 5;

export function hashOtp(phone: string, otp: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${phone.trim()}:${otp.trim()}`)
    .digest('hex');
}

export function generateOtpCode(): string {
  // Cryptographically random 6-digit OTP
  return String(crypto.randomInt(100000, 999999));
}

export function createOtpRecord(
  phone: string,
  farmerId?: string | null,
  existing?: PhoneVerificationRecord
): { record: PhoneVerificationRecord; plainOtpForDelivery: string } {
  const now = Date.now();
  if (existing && new Date(existing.resend_available_at).getTime() > now) {
    const waitSec = Math.ceil((new Date(existing.resend_available_at).getTime() - now) / 1000);
    throw new Error(`Please wait ${waitSec} seconds before requesting a new OTP.`);
  }

  const otp = generateOtpCode();
  const record: PhoneVerificationRecord = {
    id: uuidv4(),
    farmer_id: farmerId ?? null,
    phone_number: phone.trim(),
    otp_hash: hashOtp(phone, otp),
    attempts: 0,
    max_attempts: MAX_ATTEMPTS,
    status: 'PENDING',
    expires_at: new Date(now + OTP_TTL_MS).toISOString(),
    resend_available_at: new Date(now + RESEND_COOLDOWN_MS).toISOString(),
    verified_at: null,
    created_at: new Date(now).toISOString(),
  };

  return { record, plainOtpForDelivery: otp };
}

export function verifyOtpRecord(
  record: PhoneVerificationRecord,
  submittedOtp: string
): { valid: boolean; updated: PhoneVerificationRecord; reason?: string } {
  const now = Date.now();

  if (record.status === 'LOCKED' || record.attempts >= record.max_attempts) {
    return {
      valid: false,
      updated: { ...record, status: 'LOCKED' },
      reason: 'Maximum OTP verification attempts exceeded. Request a new OTP.',
    };
  }

  if (new Date(record.expires_at).getTime() < now) {
    return {
      valid: false,
      updated: { ...record, status: 'EXPIRED' },
      reason: 'OTP has expired. Please request a new OTP.',
    };
  }

  const expectedHash = hashOtp(record.phone_number, submittedOtp);
  const isMatch = crypto.timingSafeEqual(
    Buffer.from(expectedHash, 'hex'),
    Buffer.from(record.otp_hash, 'hex')
  );

  if (!isMatch) {
    const attempts = record.attempts + 1;
    const locked = attempts >= record.max_attempts;
    return {
      valid: false,
      updated: {
        ...record,
        attempts,
        status: locked ? 'LOCKED' : 'PENDING',
      },
      reason: locked
        ? 'Too many incorrect attempts. OTP is now locked.'
        : `Invalid OTP. ${record.max_attempts - attempts} attempts remaining.`,
    };
  }

  return {
    valid: true,
    updated: {
      ...record,
      status: 'VERIFIED',
      verified_at: new Date(now).toISOString(),
    },
  };
}
