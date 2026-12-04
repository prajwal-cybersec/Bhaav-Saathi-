import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { store, realtimeBus, isSupabaseConnected } from './store.js';
import {
  computeMissingFields,
  getGreetingMessage,
  processConversationTurn,
  convertToStandardKg,
} from './services/aiEngine.js';
import {
  isSarvamConfigured,
  synthesizeSpeechSarvam,
  transcribeSpeechSarvam,
} from './services/speechService.js';
import { createOtpRecord, verifyOtpRecord } from './services/otpService.js';
import { sendOtpSms } from './services/smsService.js';
import { hashPassword, normalizeIndianPhone, verifyPassword } from './services/passwordService.js';
import {
  AppUser,
  CallSession,
  CropListing,
  FarmerProfile,
  LanguageCode,
  PurchaseEnquiry,
} from './types.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const SESSION_SECRET = process.env.SESSION_SECRET || 'bhaav-saathi-dev-session-secret';

const DEMO_ADMIN_EMAIL = process.env.DEMO_ADMIN_EMAIL || 'admin@bhaavsaathi.in';
const DEMO_ADMIN_PASSWORD = process.env.DEMO_ADMIN_PASSWORD || 'BhaavAdmin@2026';

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true }));

// Simple HMAC-signed stateless token for Admin/Buyer sessions
interface AuthUser {
  id: string;
  phone_number: string;
  email?: string;
  name: string;
  role: 'ADMIN' | 'BUYER' | 'FARMER';
}

function signToken(user: AuthUser): string {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token?: string): AuthUser | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as AuthUser & { exp: number };
    if (parsed.exp < Date.now()) return null;
    return {
      id: parsed.id,
      phone_number: parsed.phone_number,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as Request & { user?: AuthUser }).user = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const user = verifyToken(token);
  if (!user || user.role !== 'ADMIN') {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  (req as Request & { user?: AuthUser }).user = user;
  next();
}

// ============================================================================
// HEALTH & CAPABILITIES
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Bhaav Saathi API',
    integrations: {
      supabase: isSupabaseConnected(),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      sarvamSpeech: isSarvamConfigured(),
      exotelTelephony: Boolean(process.env.EXOTEL_ACCOUNT_SID && process.env.EXOTEL_API_TOKEN),
    },
  });
});

// ============================================================================
// REALTIME SSE STREAM (for Live Admin Dashboard updates without refresh)
// ============================================================================
app.get('/api/realtime/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const onUpdate = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  realtimeBus.on('update', onUpdate);
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    realtimeBus.off('update', onUpdate);
  });
});

// ============================================================================
// AUTHENTICATION (PHONE + OTP + PASSWORD FOR FARMER/TRADER, DB PHONE+PASSWORD FOR ADMIN)
// ============================================================================
app.post('/api/auth/send-otp', async (req, res) => {
  const { phone_number, role } = req.body as { phone_number?: string; role?: 'FARMER' | 'BUYER' };
  if (!phone_number || phone_number.replace(/\D/g, '').length < 10) {
    res.status(400).json({ error: 'Valid 10-digit phone number is required.' });
    return;
  }
  if (role && !['FARMER', 'BUYER'].includes(role)) {
    res.status(400).json({ error: 'Role must be FARMER or BUYER.' });
    return;
  }

  const normalizedPhone = normalizeIndianPhone(phone_number);
  const state = store.getState();
  const existingUser = (state.users || []).find(
    (u) => u.phone_number === normalizedPhone && (!role || u.role === role)
  );
  if (existingUser) {
    res.status(409).json({ error: 'This phone number is already registered. Please log in with your password.' });
    return;
  }

  const existingOtp = state.phoneVerifications
    .filter((v) => v.phone_number === normalizedPhone)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  try {
    const { record, plainOtpForDelivery } = createOtpRecord(normalizedPhone, undefined, existingOtp);
    state.phoneVerifications.unshift(record);
    store.save();

    const smsResult = await sendOtpSms(normalizedPhone, plainOtpForDelivery);

    res.json({
      id: record.id,
      phone_number: normalizedPhone,
      expires_at: record.expires_at,
      resend_available_at: record.resend_available_at,
      smsProvider: smsResult.provider,
      smsSent: smsResult.sent,
      message: smsResult.sent
        ? 'OTP sent via SMS to your phone number.'
        : 'OTP generated (SMS gateway not configured yet — see preview below).',
      ...(smsResult.sent ? {} : { demoOtpPreview: plainOtpForDelivery }),
    });
  } catch (err) {
    res.status(429).json({ error: err instanceof Error ? err.message : 'Rate limited' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const {
    phone_number,
    otp,
    password,
    full_name,
    role,
    village,
    district,
    company_name,
    preferred_language,
  } = req.body as {
    phone_number?: string;
    otp?: string;
    password?: string;
    full_name?: string;
    role?: 'FARMER' | 'BUYER';
    village?: string;
    district?: string;
    company_name?: string;
    preferred_language?: LanguageCode;
  };

  if (!phone_number || !otp || !password || !full_name || !role) {
    res.status(400).json({ error: 'Phone number, OTP, full name, password, and role are required.' });
    return;
  }
  if (!['FARMER', 'BUYER'].includes(role)) {
    res.status(400).json({ error: 'Self-registration is only available for Farmers and Business Traders.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const normalizedPhone = normalizeIndianPhone(phone_number);
  const state = store.getState();
  if (!state.users) state.users = [];

  if (state.users.some((u) => u.phone_number === normalizedPhone && u.role === role)) {
    res.status(409).json({ error: 'Account already exists for this phone number. Please login.' });
    return;
  }

  const otpIdx = state.phoneVerifications.findIndex(
    (v) => v.phone_number === normalizedPhone && v.status === 'PENDING'
  );
  if (otpIdx === -1) {
    res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    return;
  }

  const otpCheck = verifyOtpRecord(state.phoneVerifications[otpIdx], otp);
  state.phoneVerifications[otpIdx] = otpCheck.updated;
  store.save();

  if (!otpCheck.valid) {
    res.status(400).json({ error: otpCheck.reason || 'Invalid OTP.' });
    return;
  }

  const now = new Date().toISOString();
  const userId = uuidv4();
  const newUser: AppUser = {
    id: userId,
    phone_number: normalizedPhone,
    email: null,
    full_name: full_name.trim(),
    role,
    password_hash: hashPassword(password),
    company_name: company_name?.trim() || null,
    village: village?.trim() || null,
    district: district?.trim() || null,
    preferred_language: preferred_language || 'kn',
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  state.users.unshift(newUser);
  await store.syncUserToSupabase(newUser);

  let farmerProfile: FarmerProfile | null = null;
  if (role === 'FARMER') {
    const existingFarmer = state.farmers.find((f) => normalizeIndianPhone(f.phone_number) === normalizedPhone);
    if (existingFarmer) {
      existingFarmer.user_id = userId;
      existingFarmer.phone_verification_status = 'PHONE_VERIFIED';
      existingFarmer.updated_at = now;
      farmerProfile = existingFarmer;
    } else {
      farmerProfile = {
        id: uuidv4(),
        user_id: userId,
        full_name: full_name.trim(),
        phone_number: normalizedPhone,
        village: village?.trim() || 'Not specified',
        district: district?.trim() || 'Karnataka',
        state: 'Karnataka',
        preferred_language: preferred_language || 'kn',
        farming_type: 'SMALLHOLDER',
        registration_source: 'WEB_REGISTRATION',
        phone_verification_status: 'PHONE_VERIFIED',
        farmer_verification_status: 'FARMER_VERIFICATION_PENDING',
        consent_given: true,
        consent_timestamp: now,
        is_demo: false,
        created_at: now,
        updated_at: now,
      };
      state.farmers.unshift(farmerProfile);
      const verif = {
        id: uuidv4(),
        farmer_id: farmerProfile.id,
        verification_method: 'MANUAL_ADMIN_REVIEW' as const,
        status: 'FARMER_VERIFICATION_PENDING' as const,
        created_at: now,
        updated_at: now,
      };
      state.verifications.unshift(verif);
      await store.syncVerificationToSupabase(verif);
    }
    await store.syncFarmerToSupabase(farmerProfile);
    store.emit('farmer_updated', farmerProfile);
  }

  store.save();
  const authUser: AuthUser = {
    id: newUser.id,
    phone_number: newUser.phone_number,
    name: newUser.full_name,
    role: newUser.role,
  };
  res.status(201).json({ token: signToken(authUser), user: authUser, farmerProfile });
});

app.post('/api/auth/login', async (req, res) => {
  const { phone_number, email, password, role } = req.body as {
    phone_number?: string;
    email?: string;
    password?: string;
    role?: 'ADMIN' | 'FARMER' | 'BUYER';
  };
  if ((!phone_number && !email) || !password) {
    res.status(400).json({ error: 'Phone number and password are required.' });
    return;
  }

  await store.ensureAdminInDatabase();
  const state = store.getState();
  const normalizedPhone = phone_number ? normalizeIndianPhone(phone_number) : null;

  const matchedUser = (state.users || []).find((u) => {
    if (role && u.role !== role) return false;
    if (normalizedPhone && normalizeIndianPhone(u.phone_number) === normalizedPhone) return true;
    if (email && u.email && u.email.toLowerCase() === email.trim().toLowerCase()) return true;
    return false;
  });

  if (!matchedUser || !verifyPassword(password, matchedUser.password_hash)) {
    res.status(401).json({ error: 'Invalid phone number or password.' });
    return;
  }

  const authUser: AuthUser = {
    id: matchedUser.id,
    phone_number: matchedUser.phone_number,
    email: matchedUser.email || undefined,
    name: matchedUser.full_name,
    role: matchedUser.role,
  };

  const farmerProfile =
    matchedUser.role === 'FARMER'
      ? state.farmers.find(
          (f) => f.user_id === matchedUser.id || normalizeIndianPhone(f.phone_number) === matchedUser.phone_number
        ) || null
      : null;

  res.json({ token: signToken(authUser), user: authUser, farmerProfile });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password/send-otp', async (req, res) => {
  const { phone_number } = req.body as { phone_number?: string };
  if (!phone_number || phone_number.replace(/\D/g, '').length < 10) {
    res.status(400).json({ error: 'Valid 10-digit phone number is required.' });
    return;
  }

  const normalizedPhone = normalizeIndianPhone(phone_number);
  const state = store.getState();
  const matchedUser = (state.users || []).find(
    (u) => normalizeIndianPhone(u.phone_number) === normalizedPhone && u.role !== 'ADMIN'
  );
  if (!matchedUser) {
    res.status(404).json({ error: 'No Farmer or Trader account found with this phone number.' });
    return;
  }

  const existingOtp = state.phoneVerifications
    .filter((v) => v.phone_number === normalizedPhone)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  try {
    const { record, plainOtpForDelivery } = createOtpRecord(normalizedPhone, undefined, existingOtp);
    state.phoneVerifications.unshift(record);
    store.save();

    const smsResult = await sendOtpSms(normalizedPhone, plainOtpForDelivery);
    res.json({
      phone_number: normalizedPhone,
      expires_at: record.expires_at,
      smsSent: smsResult.sent,
      message: smsResult.sent
        ? 'Password reset OTP sent via SMS.'
        : 'Password reset OTP generated.',
      ...(smsResult.sent ? {} : { demoOtpPreview: plainOtpForDelivery }),
    });
  } catch (err) {
    res.status(429).json({ error: err instanceof Error ? err.message : 'Rate limited' });
  }
});

app.post('/api/auth/forgot-password/reset', async (req, res) => {
  const { phone_number, otp, new_password } = req.body as {
    phone_number?: string;
    otp?: string;
    new_password?: string;
  };
  if (!phone_number || !otp || !new_password) {
    res.status(400).json({ error: 'Phone number, OTP, and new password are required.' });
    return;
  }
  if (new_password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const normalizedPhone = normalizeIndianPhone(phone_number);
  const state = store.getState();
  const otpIdx = state.phoneVerifications.findIndex(
    (v) => v.phone_number === normalizedPhone && v.status === 'PENDING'
  );
  if (otpIdx === -1) {
    res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    return;
  }

  const otpCheck = verifyOtpRecord(state.phoneVerifications[otpIdx], otp);
  state.phoneVerifications[otpIdx] = otpCheck.updated;
  if (!otpCheck.valid) {
    store.save();
    res.status(400).json({ error: otpCheck.reason || 'Invalid OTP.' });
    return;
  }

  const user = (state.users || []).find(
    (u) => normalizeIndianPhone(u.phone_number) === normalizedPhone && u.role !== 'ADMIN'
  );
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  user.password_hash = hashPassword(new_password);
  user.updated_at = new Date().toISOString();
  store.save();
  await store.syncUserToSupabase(user);

  res.json({ ok: true, message: 'Password updated successfully. You can now log in.' });
});

app.get('/api/auth/me', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  const farmerProfile =
    user.role === 'FARMER'
      ? store.getState().farmers.find(
          (f) => f.user_id === user.id || normalizeIndianPhone(f.phone_number) === user.phone_number
        ) || null
      : null;
  res.json({ user, farmerProfile });
});

app.get('/api/farmer/me/dashboard', requireAuth, (req, res) => {
  const authUser = (req as Request & { user?: AuthUser }).user!;
  if (authUser.role !== 'FARMER') {
    res.status(403).json({ error: 'Farmer access only.' });
    return;
  }
  const state = store.getState();
  const farmer = state.farmers.find(
    (f) => f.user_id === authUser.id || normalizeIndianPhone(f.phone_number) === authUser.phone_number
  );
  const listings = farmer ? state.listings.filter((l) => l.farmer_id === farmer.id) : [];
  const listingIds = new Set(listings.map((l) => l.id));
  const enquiries = state.enquiries.filter((e) => listingIds.has(e.listing_id));
  const myPurchases = state.enquiries.filter(
    (e) => normalizeIndianPhone(e.buyer_phone) === authUser.phone_number
  );
  const calls = state.callSessions.filter(
    (c) => (farmer && c.farmer_id === farmer.id) || (c.caller_phone && normalizeIndianPhone(c.caller_phone) === authUser.phone_number)
  );
  res.json({ user: authUser, farmer, listings, enquiries, myPurchases, calls });
});

app.post('/api/farmer/me/listings', requireAuth, async (req, res) => {
  const authUser = (req as Request & { user?: AuthUser }).user!;
  if (authUser.role !== 'FARMER') {
    res.status(403).json({ error: 'Farmer access only.' });
    return;
  }
  const {
    crop_name,
    crop_name_kn,
    category,
    photo_url,
    quantity,
    unit,
    expected_price,
    availability_date,
    quality_description,
  } = req.body as {
    crop_name?: string;
    crop_name_kn?: string;
    category?: string;
    photo_url?: string;
    quantity?: number;
    unit?: CropListing['unit'];
    expected_price?: number;
    availability_date?: string;
    quality_description?: string;
  };
  if (!crop_name || !quantity || Number(quantity) <= 0 || expected_price === undefined || Number(expected_price) < 0) {
    res.status(400).json({ error: 'Crop name, valid quantity, and expected price are required.' });
    return;
  }

  const state = store.getState();
  const farmer = state.farmers.find(
    (f) => f.user_id === authUser.id || normalizeIndianPhone(f.phone_number) === authUser.phone_number
  );
  if (!farmer) {
    res.status(404).json({ error: 'Farmer profile not found.' });
    return;
  }

  const now = new Date().toISOString();
  const qty = Number(quantity);
  const chosenUnit = unit || 'kg';
  const listing: CropListing = {
    id: uuidv4(),
    farmer_id: farmer.id,
    farmer_name: farmer.full_name,
    farmer_verification_status: farmer.farmer_verification_status,
    phone_verification_status: farmer.phone_verification_status,
    seller_user_id: authUser.id,
    seller_role: 'FARMER',
    category: category?.trim() || 'Vegetables',
    photo_url: photo_url || null,
    call_session_id: null,
    crop_name: crop_name.trim(),
    crop_name_kn: crop_name_kn?.trim() || null,
    quantity: qty,
    unit: chosenUnit,
    standard_quantity_kg: convertToStandardKg(qty, chosenUnit),
    expected_price: Number(expected_price),
    price_unit: 'INR/kg',
    district: farmer.district,
    village: farmer.village,
    quality_description: quality_description?.trim() || 'Self-declared by farmer',
    quality_is_self_declared: true,
    expected_harvest_date: availability_date?.trim() || 'Available now',
    availability_date: availability_date?.trim() || 'Available now',
    listing_status: 'PENDING_APPROVAL',
    farmer_confirmed: true,
    approved_at: null,
    is_demo: false,
    created_at: now,
    updated_at: now,
  };

  state.listings.unshift(listing);
  store.save();
  await store.syncListingToSupabase(listing);
  store.emit('listing_updated', listing);
  res.status(201).json(listing);
});

app.post('/api/trader/me/products', requireAuth, async (req, res) => {
  const authUser = (req as Request & { user?: AuthUser }).user!;
  if (authUser.role !== 'BUYER') {
    res.status(403).json({ error: 'Trader access only.' });
    return;
  }
  const {
    crop_name,
    category,
    photo_url,
    quantity,
    unit,
    expected_price,
    district,
    quality_description,
  } = req.body as {
    crop_name?: string;
    category?: string;
    photo_url?: string;
    quantity?: number;
    unit?: CropListing['unit'];
    expected_price?: number;
    district?: string;
    quality_description?: string;
  };
  if (!crop_name || !quantity || Number(quantity) <= 0 || expected_price === undefined || Number(expected_price) < 0) {
    res.status(400).json({ error: 'Product name, valid quantity, and price are required.' });
    return;
  }

  const state = store.getState();
  const userRecord = (state.users || []).find((u) => u.id === authUser.id);
  const now = new Date().toISOString();
  const qty = Number(quantity);
  const chosenUnit = unit || 'bag';

  const product: CropListing = {
    id: uuidv4(),
    farmer_id: '',
    farmer_name: userRecord?.company_name || authUser.name,
    farmer_verification_status: 'FARMER_APPROVED',
    phone_verification_status: 'PHONE_VERIFIED',
    seller_user_id: authUser.id,
    seller_role: 'BUYER',
    seller_company: userRecord?.company_name || authUser.name,
    category: category?.trim() || 'Pesticides',
    photo_url: photo_url || null,
    call_session_id: null,
    crop_name: crop_name.trim(),
    crop_name_kn: null,
    quantity: qty,
    unit: chosenUnit,
    standard_quantity_kg: convertToStandardKg(qty, chosenUnit),
    expected_price: Number(expected_price),
    price_unit: `INR/${chosenUnit}`,
    district: district?.trim() || userRecord?.district || 'Karnataka',
    village: userRecord?.company_name || 'Agro Store',
    quality_description: quality_description?.trim() || 'Supplied by registered Business Trader',
    quality_is_self_declared: true,
    expected_harvest_date: 'In Stock',
    availability_date: 'In Stock',
    listing_status: 'PUBLISHED',
    farmer_confirmed: true,
    approved_at: now,
    is_demo: false,
    created_at: now,
    updated_at: now,
  };

  state.listings.unshift(product);
  store.save();
  await store.syncListingToSupabase(product);
  store.emit('listing_updated', product);
  res.status(201).json(product);
});

// ============================================================================
// PHONE VERIFICATION (OTP HASHED)
// ============================================================================
app.post('/api/phone-verification/send-otp', (req, res) => {
  const { phone_number, farmer_id } = req.body as { phone_number?: string; farmer_id?: string };
  if (!phone_number || phone_number.replace(/\D/g, '').length < 10) {
    res.status(400).json({ error: 'Valid 10-digit phone number is required.' });
    return;
  }

  const state = store.getState();
  const existing = state.phoneVerifications
    .filter((v) => v.phone_number === phone_number.trim())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  try {
    const { record, plainOtpForDelivery } = createOtpRecord(phone_number, farmer_id, existing);
    state.phoneVerifications.unshift(record);
    store.save();

    // In production, deliver via SMS gateway. Never expose OTP in production responses.
    const isProd = process.env.NODE_ENV === 'production' && isSupabaseConnected();
    res.json({
      id: record.id,
      phone_number: record.phone_number,
      expires_at: record.expires_at,
      resend_available_at: record.resend_available_at,
      message: 'OTP sent. Valid for 5 minutes.',
      ...(isProd ? {} : { demoOtpPreview: plainOtpForDelivery }),
    });
  } catch (err) {
    res.status(429).json({ error: err instanceof Error ? err.message : 'Rate limited' });
  }
});

app.post('/api/phone-verification/verify-otp', async (req, res) => {
  const { phone_number, otp, farmer_id } = req.body as {
    phone_number?: string;
    otp?: string;
    farmer_id?: string;
  };
  if (!phone_number || !otp) {
    res.status(400).json({ error: 'Phone number and OTP are required.' });
    return;
  }

  const state = store.getState();
  const idx = state.phoneVerifications.findIndex(
    (v) => v.phone_number === phone_number.trim() && v.status === 'PENDING'
  );
  if (idx === -1) {
    res.status(404).json({ error: 'No active OTP found for this phone number.' });
    return;
  }

  const result = verifyOtpRecord(state.phoneVerifications[idx], otp);
  state.phoneVerifications[idx] = result.updated;

  if (result.valid) {
    const targetFarmerId = farmer_id || result.updated.farmer_id;
    const farmer = state.farmers.find(
      (f) => (targetFarmerId && f.id === targetFarmerId) || f.phone_number === phone_number.trim()
    );
    if (farmer) {
      farmer.phone_verification_status = 'PHONE_VERIFIED';
      farmer.updated_at = new Date().toISOString();
      state.auditLogs.unshift({
        id: uuidv4(),
        farmer_id: farmer.id,
        actor_name: 'OTP Verification Service',
        action: 'PHONE_VERIFIED',
        previous_status: 'PHONE_PENDING',
        new_status: 'PHONE_VERIFIED',
        notes: 'Phone ownership verified via hashed OTP check.',
        created_at: new Date().toISOString(),
      });
      await store.syncFarmerToSupabase(farmer);
      store.emit('farmer_updated', farmer);
    }
  }

  store.save();
  if (!result.valid) {
    res.status(400).json({ error: result.reason });
    return;
  }
  res.json({ verified: true, phone_number: phone_number.trim() });
});

app.get('/api/phone-verification/status/:phone', (req, res) => {
  const phone = decodeURIComponent(req.params.phone);
  const farmer = store.getState().farmers.find((f) => f.phone_number === phone);
  const latest = store
    .getState()
    .phoneVerifications.find((v) => v.phone_number === phone);
  res.json({
    phone_number: phone,
    phone_verification_status: farmer?.phone_verification_status || (latest?.status === 'VERIFIED' ? 'PHONE_VERIFIED' : 'PHONE_PENDING'),
    latest_attempt_status: latest?.status || null,
  });
});

// ============================================================================
// SPEECH (SARVAM AI MODULAR INTEGRATION)
// ============================================================================
app.post('/api/speech/tts', async (req, res) => {
  const { text, language } = req.body as { text?: string; language?: LanguageCode };
  if (!text) {
    res.status(400).json({ error: 'text is required' });
    return;
  }
  const result = await synthesizeSpeechSarvam(text, language || 'kn');
  res.json(result);
});

app.post('/api/speech/stt', async (req, res) => {
  const { audioBase64, language } = req.body as { audioBase64?: string; language?: LanguageCode };
  if (!audioBase64) {
    res.status(400).json({ error: 'audioBase64 is required' });
    return;
  }
  const result = await transcribeSpeechSarvam(audioBase64, language || 'kn');
  res.json(result);
});

// ============================================================================
// VOICE CALLS & AI CONVERSATION ENGINE
// ============================================================================
function createCallSession(
  callMode: 'EXOTEL_REAL' | 'DEMO_SIMULATOR',
  language: LanguageCode = 'kn',
  callerPhone?: string,
  externalCallSid?: string
): CallSession {
  const now = new Date().toISOString();
  const id = uuidv4();
  const greeting = getGreetingMessage(language);
  const session: CallSession = {
    id,
    external_call_sid: externalCallSid ?? null,
    call_mode: callMode,
    caller_phone: callerPhone ?? null,
    farmer_id: null,
    listing_id: null,
    language,
    call_status: 'IN_PROGRESS',
    conversation_stage: 'LANGUAGE_SELECTION',
    registration_status: 'IN_PROGRESS',
    captured_data: callerPhone ? { phone_number: callerPhone } : {},
    missing_fields: computeMissingFields(callerPhone ? { phone_number: callerPhone } : {}),
    confirmation_status: 'PENDING',
    call_outcome: null,
    recording_enabled: false, // Never record audio by default
    messages: [
      {
        id: uuidv4(),
        call_session_id: id,
        sender: 'AI',
        message_text: greeting,
        language,
        state_at_turn: 'LANGUAGE_SELECTION',
        created_at: now,
      },
    ],
    started_at: now,
    ended_at: null,
    updated_at: now,
  };
  return session;
}

app.post('/api/calls/start', async (req, res) => {
  const { language, caller_phone, mode } = req.body as {
    language?: LanguageCode;
    caller_phone?: string;
    mode?: 'DEMO_SIMULATOR' | 'EXOTEL_REAL';
  };
  const session = createCallSession(mode || 'DEMO_SIMULATOR', language || 'kn', caller_phone);
  store.getState().callSessions.unshift(session);
  store.save();
  await store.syncCallSessionToSupabase(session);
  store.emit('call_session_updated', session);
  res.status(201).json(session);
});

app.post('/api/calls/:id/turn', async (req, res) => {
  const { farmer_text, raw_transcript } = req.body as {
    farmer_text?: string;
    raw_transcript?: string;
  };
  const state = store.getState();
  const session = state.callSessions.find((c) => c.id === req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Call session not found.' });
    return;
  }
  if (session.call_status === 'COMPLETED') {
    res.status(400).json({ error: 'Call session has already completed.' });
    return;
  }

  const now = new Date().toISOString();
  const input = (farmer_text ?? '').trim();

  // Save farmer message
  session.messages.push({
    id: uuidv4(),
    call_session_id: session.id,
    sender: 'FARMER',
    message_text: input || '[Silence / Unclear]',
    raw_transcript,
    language: session.language,
    state_at_turn: session.conversation_stage,
    created_at: now,
  });

  const turn = await processConversationTurn(
    input,
    session.conversation_stage,
    session.language,
    session.captured_data
  );

  session.language = turn.language;
  session.conversation_stage = turn.nextState;
  session.captured_data = {
    ...session.captured_data,
    ...turn.extractedFields,
  };
  session.missing_fields = turn.missingFields;
  session.confirmation_status = turn.confirmationStatus;
  session.updated_at = new Date().toISOString();

  // Save AI response
  session.messages.push({
    id: uuidv4(),
    call_session_id: session.id,
    sender: 'AI',
    message_text: turn.aiMessage,
    language: turn.language,
    state_at_turn: turn.nextState,
    extracted_fields: turn.extractedFields,
    created_at: new Date().toISOString(),
  });

  let createdFarmer: FarmerProfile | null = null;
  let createdListing: CropListing | null = null;

  // Only create farmer & listing after explicit confirmation!
  if (turn.shouldCreateRegistration && !session.farmer_id) {
    const data = session.captured_data;
    const phone = data.phone_number || session.caller_phone || '+91 90000 00000';
    const existingFarmer = state.farmers.find(
      (f) => f.phone_number.replace(/\s/g, '') === phone.replace(/\s/g, '')
    );

    if (existingFarmer) {
      createdFarmer = existingFarmer;
      createdFarmer.full_name = data.full_name || createdFarmer.full_name;
      createdFarmer.village = data.village || createdFarmer.village;
      createdFarmer.district = data.district || createdFarmer.district;
      createdFarmer.preferred_language = turn.language;
      createdFarmer.updated_at = new Date().toISOString();
    } else {
      const farmerId = uuidv4();
      createdFarmer = {
        id: farmerId,
        full_name: data.full_name || 'Unnamed Farmer',
        phone_number: phone,
        village: data.village || 'Unknown Village',
        district: data.district || 'Unknown District',
        state: 'Karnataka',
        preferred_language: turn.language,
        farming_type: data.farming_type || 'SMALLHOLDER',
        registration_source: 'VOICE_CALL',
        phone_verification_status: 'PHONE_PENDING',
        farmer_verification_status: 'FARMER_VERIFICATION_PENDING',
        consent_given: Boolean(data.consent_given),
        consent_timestamp: new Date().toISOString(),
        is_demo: session.call_mode === 'DEMO_SIMULATOR',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.farmers.unshift(createdFarmer);
      state.verifications.unshift({
        id: uuidv4(),
        farmer_id: farmerId,
        verification_method: 'MANUAL_ADMIN_REVIEW',
        status: 'FARMER_VERIFICATION_PENDING',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      state.auditLogs.unshift({
        id: uuidv4(),
        farmer_id: farmerId,
        actor_name: 'Voice AI Assistant',
        action: 'VOICE_REGISTRATION_CREATED',
        new_status: 'FARMER_VERIFICATION_PENDING',
        notes: `Registered via ${session.call_mode} in language ${turn.language}.`,
        created_at: new Date().toISOString(),
      });
    }

    session.farmer_id = createdFarmer.id;

    // Duplicate listing check
    const duplicate = state.listings.find(
      (l) =>
        l.call_session_id === session.id ||
        (l.farmer_id === createdFarmer!.id &&
          l.crop_name.toLowerCase() === (data.crop_name || '').toLowerCase() &&
          l.availability_date === (data.availability_date || ''))
    );

    if (!duplicate && data.crop_name && data.quantity && data.expected_price) {
      const unit = data.unit || 'kg';
      createdListing = {
        id: uuidv4(),
        farmer_id: createdFarmer.id,
        farmer_name: createdFarmer.full_name,
        farmer_verification_status: createdFarmer.farmer_verification_status,
        phone_verification_status: createdFarmer.phone_verification_status,
        call_session_id: session.id,
        crop_name: data.crop_name,
        crop_name_kn: data.crop_name_kn || null,
        quantity: data.quantity,
        unit,
        standard_quantity_kg: data.standard_quantity_kg || convertToStandardKg(data.quantity, unit),
        expected_price: data.expected_price,
        price_unit: 'per kg',
        district: createdFarmer.district,
        village: createdFarmer.village,
        quality_description:
          data.quality_description ||
          'Self-declared farm produce (Not independently inspected)',
        quality_is_self_declared: true,
        expected_harvest_date: data.availability_date || 'Next week',
        availability_date: data.availability_date || 'Next week',
        listing_status: 'PENDING_APPROVAL',
        farmer_confirmed: true,
        is_demo: session.call_mode === 'DEMO_SIMULATOR',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.listings.unshift(createdListing);
      session.listing_id = createdListing.id;
    }

    session.registration_status = 'SAVED';
  }

  if (turn.shouldCompleteCall) {
    session.call_status = 'COMPLETED';
    session.ended_at = new Date().toISOString();
    session.call_outcome = 'Farmer registration and crop listing saved after explicit confirmation';
  }

  store.save();
  await store.syncCallSessionToSupabase(session);
  if (createdFarmer) {
    await store.syncFarmerToSupabase(createdFarmer);
    store.emit('farmer_updated', createdFarmer);
  }
  if (createdListing) {
    await store.syncListingToSupabase(createdListing);
    store.emit('listing_updated', createdListing);
  }
  store.emit('call_session_updated', session);

  res.json({
    session,
    aiProviderUsed: turn.aiProviderUsed,
    createdFarmer,
    createdListing,
  });
});

app.post('/api/calls/:id/complete', async (req, res) => {
  const session = store.getState().callSessions.find((c) => c.id === req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Call session not found.' });
    return;
  }
  if (session.call_status !== 'COMPLETED') {
    session.call_status = 'COMPLETED';
    session.ended_at = new Date().toISOString();
    session.call_outcome = session.farmer_id
      ? 'Completed with registration'
      : 'Call ended before confirmation';
    session.updated_at = new Date().toISOString();
    store.save();
    await store.syncCallSessionToSupabase(session);
    store.emit('call_session_updated', session);
  }
  res.json(session);
});

app.get('/api/calls', (_req, res) => {
  res.json(store.getState().callSessions);
});

app.get('/api/calls/:id', (req, res) => {
  const session = store.getState().callSessions.find((c) => c.id === req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Call session not found.' });
    return;
  }
  res.json(session);
});

// Exotel Webhooks
app.post('/api/calls/exotel/incoming', async (req, res) => {
  const { CallSid, From } = req.body as { CallSid?: string; From?: string };
  const session = createCallSession('EXOTEL_REAL', 'kn', From || undefined, CallSid || undefined);
  store.getState().callSessions.unshift(session);
  store.save();
  await store.syncCallSessionToSupabase(session);
  store.emit('call_session_updated', session);
  res.json({ ok: true, call_session_id: session.id, prompt: session.messages[0].message_text });
});

app.post('/api/calls/exotel/status', async (req, res) => {
  const { CallSid, Status } = req.body as { CallSid?: string; Status?: string };
  const session = store.getState().callSessions.find((c) => c.external_call_sid === CallSid);
  if (session && Status === 'completed') {
    session.call_status = 'COMPLETED';
    session.ended_at = new Date().toISOString();
    session.updated_at = new Date().toISOString();
    store.save();
    await store.syncCallSessionToSupabase(session);
    store.emit('call_session_updated', session);
  }
  res.json({ ok: true });
});

// ============================================================================
// FARMERS & VERIFICATION
// ============================================================================
app.get('/api/farmers', requireAdmin, (_req, res) => {
  res.json(store.getState().farmers);
});

app.get('/api/farmers/:id', (req, res) => {
  const state = store.getState();
  const farmer = state.farmers.find((f) => f.id === req.params.id);
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found.' });
    return;
  }
  const listings = state.listings.filter((l) => l.farmer_id === farmer.id);
  const enquiries = state.enquiries.filter((e) => e.farmer_id === farmer.id);
  const calls = state.callSessions.filter((c) => c.farmer_id === farmer.id);
  const auditLogs = state.auditLogs.filter((a) => a.farmer_id === farmer.id);
  res.json({ farmer, listings, enquiries, calls, auditLogs });
});

app.patch('/api/farmers/:id', requireAdmin, async (req, res) => {
  const state = store.getState();
  const farmer = state.farmers.find((f) => f.id === req.params.id);
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found.' });
    return;
  }
  const allowed = ['full_name', 'phone_number', 'village', 'district', 'preferred_language', 'farming_type'] as const;
  const changes: string[] = [];
  for (const key of allowed) {
    if (req.body[key] !== undefined && req.body[key] !== farmer[key]) {
      changes.push(`${key}: "${farmer[key]}" -> "${req.body[key]}"`);
      (farmer as unknown as Record<string, unknown>)[key] = req.body[key];
    }
  }
  farmer.updated_at = new Date().toISOString();

  if (changes.length > 0) {
    state.auditLogs.unshift({
      id: uuidv4(),
      farmer_id: farmer.id,
      actor_name: (req as Request & { user?: AuthUser }).user?.name || 'Admin',
      action: 'PROFILE_EDITED',
      notes: `Edited fields: ${changes.join(', ')}`,
      created_at: new Date().toISOString(),
    });
    store.save();
    await store.syncFarmerToSupabase(farmer);
    store.emit('farmer_updated', farmer);
  }
  res.json(farmer);
});

// ============================================================================
// ADMIN DASHBOARD & VERIFICATION WORKFLOW
// ============================================================================
app.get('/api/admin/summary', requireAdmin, (_req, res) => {
  const state = store.getState();
  res.json({
    totalFarmers: state.farmers.length,
    verifiedFarmers: state.farmers.filter((f) => f.farmer_verification_status === 'FARMER_APPROVED').length,
    pendingVerification: state.farmers.filter(
      (f) =>
        f.farmer_verification_status === 'FARMER_VERIFICATION_PENDING' ||
        f.farmer_verification_status === 'ADDITIONAL_INFORMATION_REQUIRED'
    ).length,
    activeVoiceCalls: state.callSessions.filter((c) => c.call_status === 'IN_PROGRESS' || c.call_status === 'RINGING').length,
    totalListings: state.listings.length,
    publishedListings: state.listings.filter((l) => l.listing_status === 'PUBLISHED').length,
    totalEnquiries: state.enquiries.length,
  });
});

app.get('/api/admin/audit-logs/:farmerId', requireAdmin, (req, res) => {
  const logs = store.getState().auditLogs.filter((a) => a.farmer_id === req.params.farmerId);
  res.json(logs);
});

app.post('/api/admin/verifications/:farmerId/approve', requireAdmin, async (req, res) => {
  const state = store.getState();
  const farmer = state.farmers.find((f) => f.id === req.params.farmerId);
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found.' });
    return;
  }
  const { notes, markPhoneVerified } = req.body as { notes?: string; markPhoneVerified?: boolean };
  const adminUser = (req as Request & { user?: AuthUser }).user;
  const prev = farmer.farmer_verification_status;

  if (markPhoneVerified && farmer.phone_verification_status !== 'PHONE_VERIFIED') {
    farmer.phone_verification_status = 'PHONE_VERIFIED';
  }
  farmer.farmer_verification_status = 'FARMER_APPROVED';
  farmer.updated_at = new Date().toISOString();

  // Sync verification status onto farmer's listings
  state.listings
    .filter((l) => l.farmer_id === farmer.id)
    .forEach((l) => {
      l.farmer_verification_status = 'FARMER_APPROVED';
      l.phone_verification_status = farmer.phone_verification_status;
    });

  state.auditLogs.unshift({
    id: uuidv4(),
    farmer_id: farmer.id,
    actor_name: adminUser?.name || 'Admin',
    action: 'FARMER_APPROVED',
    previous_status: prev,
    new_status: 'FARMER_APPROVED',
    notes: notes || 'Approved via Admin Verification Review.',
    created_at: new Date().toISOString(),
  });

  store.save();
  await store.syncFarmerToSupabase(farmer);
  store.emit('farmer_updated', farmer);
  res.json(farmer);
});

app.post('/api/admin/verifications/:farmerId/reject', requireAdmin, async (req, res) => {
  const state = store.getState();
  const farmer = state.farmers.find((f) => f.id === req.params.farmerId);
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found.' });
    return;
  }
  const { reason } = req.body as { reason?: string };
  if (!reason || !reason.trim()) {
    res.status(400).json({ error: 'A rejection reason is required.' });
    return;
  }
  const adminUser = (req as Request & { user?: AuthUser }).user;
  const prev = farmer.farmer_verification_status;

  farmer.farmer_verification_status = 'FARMER_REJECTED';
  farmer.updated_at = new Date().toISOString();

  state.auditLogs.unshift({
    id: uuidv4(),
    farmer_id: farmer.id,
    actor_name: adminUser?.name || 'Admin',
    action: 'FARMER_REJECTED',
    previous_status: prev,
    new_status: 'FARMER_REJECTED',
    notes: reason.trim(),
    created_at: new Date().toISOString(),
  });

  store.save();
  await store.syncFarmerToSupabase(farmer);
  store.emit('farmer_updated', farmer);
  res.json(farmer);
});

app.post('/api/admin/verifications/:farmerId/request-info', requireAdmin, async (req, res) => {
  const state = store.getState();
  const farmer = state.farmers.find((f) => f.id === req.params.farmerId);
  if (!farmer) {
    res.status(404).json({ error: 'Farmer not found.' });
    return;
  }
  const { requestedInfo } = req.body as { requestedInfo?: string };
  const adminUser = (req as Request & { user?: AuthUser }).user;
  const prev = farmer.farmer_verification_status;

  farmer.farmer_verification_status = 'ADDITIONAL_INFORMATION_REQUIRED';
  farmer.updated_at = new Date().toISOString();

  state.auditLogs.unshift({
    id: uuidv4(),
    farmer_id: farmer.id,
    actor_name: adminUser?.name || 'Admin',
    action: 'ADDITIONAL_INFO_REQUESTED',
    previous_status: prev,
    new_status: 'ADDITIONAL_INFORMATION_REQUIRED',
    notes: requestedInfo || 'Additional verification details requested.',
    created_at: new Date().toISOString(),
  });

  store.save();
  await store.syncFarmerToSupabase(farmer);
  store.emit('farmer_updated', farmer);
  res.json(farmer);
});

// ============================================================================
// CROP LISTINGS (PUBLIC MARKETPLACE + ADMIN MANAGEMENT)
// ============================================================================
app.get('/api/listings', (req, res) => {
  const { crop, district, minQty } = req.query as {
    crop?: string;
    district?: string;
    minQty?: string;
  };
  let items = store.getState().listings.filter((l) => l.listing_status === 'PUBLISHED');

  if (crop && crop.trim()) {
    const q = crop.trim().toLowerCase();
    items = items.filter(
      (l) =>
        l.crop_name.toLowerCase().includes(q) ||
        (l.crop_name_kn && l.crop_name_kn.includes(crop.trim()))
    );
  }
  if (district && district !== 'ALL') {
    items = items.filter((l) => l.district.toLowerCase() === district.toLowerCase());
  }
  if (minQty && !Number.isNaN(Number(minQty))) {
    items = items.filter((l) => l.standard_quantity_kg >= Number(minQty));
  }

  // Never expose private farmer phone numbers to public buyers
  res.json(items);
});

app.get('/api/admin/listings', requireAdmin, (_req, res) => {
  res.json(store.getState().listings);
});

app.post('/api/admin/listings/:id/publish', requireAdmin, async (req, res) => {
  const state = store.getState();
  const listing = state.listings.find((l) => l.id === req.params.id);
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  const farmer = state.farmers.find((f) => f.id === listing.farmer_id);
  if (!listing.farmer_confirmed) {
    res.status(400).json({ error: 'Listing cannot be published without farmer confirmation.' });
    return;
  }
  if (farmer && farmer.farmer_verification_status !== 'FARMER_APPROVED') {
    res.status(400).json({
      error: 'Farmer must be approved before publishing their produce listing.',
    });
    return;
  }

  const adminUser = (req as Request & { user?: AuthUser }).user;
  listing.listing_status = 'PUBLISHED';
  listing.approved_by = adminUser?.name || 'Admin';
  listing.approved_at = new Date().toISOString();
  listing.updated_at = new Date().toISOString();

  store.save();
  await store.syncListingToSupabase(listing);
  store.emit('listing_updated', listing);
  res.json(listing);
});

app.post('/api/admin/listings/:id/reject', requireAdmin, async (req, res) => {
  const listing = store.getState().listings.find((l) => l.id === req.params.id);
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  listing.listing_status = 'REJECTED';
  listing.updated_at = new Date().toISOString();
  store.save();
  await store.syncListingToSupabase(listing);
  store.emit('listing_updated', listing);
  res.json(listing);
});

// ============================================================================
// BUYER ENQUIRIES
// ============================================================================
app.post('/api/enquiries', async (req, res) => {
  const {
    listing_id,
    buyer_name,
    buyer_company,
    buyer_phone,
    requested_quantity,
    offered_price,
    message,
  } = req.body as Partial<PurchaseEnquiry>;

  if (!listing_id || !buyer_name || !buyer_phone || !requested_quantity || !offered_price) {
    res.status(400).json({ error: 'Missing required enquiry fields.' });
    return;
  }
  if (Number(requested_quantity) <= 0 || Number(offered_price) <= 0) {
    res.status(400).json({ error: 'Quantity and offered price must be positive numbers.' });
    return;
  }

  const state = store.getState();
  const listing = state.listings.find(
    (l) => l.id === listing_id && l.listing_status === 'PUBLISHED'
  );
  if (!listing) {
    res.status(404).json({ error: 'Published crop listing not found.' });
    return;
  }

  const enquiry: PurchaseEnquiry = {
    id: uuidv4(),
    listing_id: listing.id,
    crop_name: listing.crop_name,
    farmer_id: listing.farmer_id,
    farmer_name: listing.farmer_name,
    district: listing.district,
    buyer_name: buyer_name.trim(),
    buyer_company: buyer_company?.trim() || null,
    buyer_phone: buyer_phone.trim(),
    requested_quantity: Number(requested_quantity),
    offered_price: Number(offered_price),
    message: message?.trim() || null,
    status: 'PENDING',
    is_demo: listing.is_demo,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  state.enquiries.unshift(enquiry);
  store.save();
  await store.syncEnquiryToSupabase(enquiry);
  store.emit('enquiry_updated', enquiry);
  res.status(201).json(enquiry);
});

app.get('/api/enquiries', (req, res) => {
  const { buyer_phone } = req.query as { buyer_phone?: string };
  let list = store.getState().enquiries;
  if (buyer_phone) {
    list = list.filter((e) => e.buyer_phone.includes(buyer_phone));
  }
  res.json(list);
});

app.patch('/api/enquiries/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body as { status?: PurchaseEnquiry['status'] };
  const enquiry = store.getState().enquiries.find((e) => e.id === req.params.id);
  if (!enquiry) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (!status || !['PENDING', 'REVIEWED', 'ACCEPTED', 'REJECTED', 'COMPLETED'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  enquiry.status = status;
  enquiry.updated_at = new Date().toISOString();
  store.save();
  await store.syncEnquiryToSupabase(enquiry);
  store.emit('enquiry_updated', enquiry);
  res.json(enquiry);
});

app.listen(PORT, () => {
  console.log(`[Bhaav Saathi API] running on http://localhost:${PORT}`);
  void store.initFromSupabase();
});
