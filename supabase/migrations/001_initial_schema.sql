-- Bhaav Saathi — Complete Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- Tagline: "Your Farm. Your Language. Your Digital Marketplace."

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. USERS & FPO ORGANISATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  email TEXT UNIQUE,
  phone_number TEXT,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'FARMER', 'BUYER')),
  preferred_language TEXT NOT NULL DEFAULT 'kn' CHECK (preferred_language IN ('kn', 'hi', 'en')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fpo_organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  registration_number TEXT UNIQUE,
  district TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Karnataka',
  contact_phone TEXT,
  is_authorised BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. FARMER PROFILES & VERIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.farmer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  village TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Karnataka',
  preferred_language TEXT NOT NULL DEFAULT 'kn' CHECK (preferred_language IN ('kn', 'hi', 'en')),
  farming_type TEXT NOT NULL DEFAULT 'SMALLHOLDER'
    CHECK (farming_type IN ('OWNER', 'TENANT', 'SHARECROPPER', 'SMALLHOLDER', 'COOPERATIVE')),
  fpo_id UUID REFERENCES public.fpo_organisations(id) ON DELETE SET NULL,
  registration_source TEXT NOT NULL DEFAULT 'VOICE_CALL'
    CHECK (registration_source IN ('VOICE_CALL', 'ADMIN_ENTRY', 'WEB_REGISTRATION')),
  phone_verification_status TEXT NOT NULL DEFAULT 'PHONE_PENDING'
    CHECK (phone_verification_status IN ('PHONE_PENDING', 'PHONE_VERIFIED')),
  farmer_verification_status TEXT NOT NULL DEFAULT 'FARMER_VERIFICATION_PENDING'
    CHECK (farmer_verification_status IN (
      'FARMER_VERIFICATION_PENDING',
      'ADDITIONAL_INFORMATION_REQUIRED',
      'FARMER_APPROVED',
      'FARMER_REJECTED'
    )),
  consent_given BOOLEAN NOT NULL DEFAULT false,
  consent_timestamp TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_farmer_profiles_phone ON public.farmer_profiles(phone_number);
CREATE INDEX IF NOT EXISTS idx_farmer_profiles_district ON public.farmer_profiles(district);
CREATE INDEX IF NOT EXISTS idx_farmer_profiles_status ON public.farmer_profiles(farmer_verification_status);

CREATE TABLE IF NOT EXISTS public.phone_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'EXPIRED', 'LOCKED')),
  expires_at TIMESTAMPTZ NOT NULL,
  resend_available_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_phone_verifications_phone ON public.phone_verifications(phone_number);

CREATE TABLE IF NOT EXISTS public.farmer_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  verification_method TEXT NOT NULL DEFAULT 'MANUAL_ADMIN_REVIEW'
    CHECK (verification_method IN ('MANUAL_ADMIN_REVIEW', 'FPO_VERIFICATION', 'GOV_REGISTRY_API', 'DEMO_REVIEW')),
  status TEXT NOT NULL DEFAULT 'FARMER_VERIFICATION_PENDING'
    CHECK (status IN (
      'FARMER_VERIFICATION_PENDING',
      'ADDITIONAL_INFORMATION_REQUIRED',
      'FARMER_APPROVED',
      'FARMER_REJECTED'
    )),
  reviewer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewer_name TEXT,
  review_notes TEXT,
  rejection_reason TEXT,
  requested_info TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_farmer_verifications_farmer ON public.farmer_verifications(farmer_id);

CREATE TABLE IF NOT EXISTS public.verification_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  verification_id UUID REFERENCES public.farmer_verifications(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  notes TEXT,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.verification_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_farmer ON public.verification_audit_logs(farmer_id);

-- ============================================================================
-- 3. VOICE CALL SESSIONS & AI CONVERSATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.call_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_call_sid TEXT,
  call_mode TEXT NOT NULL DEFAULT 'DEMO_SIMULATOR'
    CHECK (call_mode IN ('EXOTEL_REAL', 'DEMO_SIMULATOR')),
  caller_phone TEXT,
  farmer_id UUID REFERENCES public.farmer_profiles(id) ON DELETE SET NULL,
  listing_id UUID,
  language TEXT NOT NULL DEFAULT 'kn' CHECK (language IN ('kn', 'hi', 'en')),
  call_status TEXT NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (call_status IN ('RINGING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'DROPPED')),
  conversation_stage TEXT NOT NULL DEFAULT 'LANGUAGE_SELECTION'
    CHECK (conversation_stage IN (
      'LANGUAGE_SELECTION',
      'PHONE_VERIFICATION',
      'FARMER_INFORMATION',
      'FARMER_VERIFICATION',
      'CROP_INFORMATION',
      'ORDER_CONFIRMATION',
      'ORDER_CREATED',
      'COMPLETED'
    )),
  registration_status TEXT NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (registration_status IN ('IN_PROGRESS', 'CONFIRMED', 'SAVED', 'CANCELLED')),
  captured_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  missing_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  confirmation_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (confirmation_status IN ('PENDING', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CORRECTION_REQUESTED')),
  call_outcome TEXT,
  recording_enabled BOOLEAN NOT NULL DEFAULT false,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_call_sessions_status ON public.call_sessions(call_status);
CREATE INDEX IF NOT EXISTS idx_call_sessions_farmer ON public.call_sessions(farmer_id);

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_session_id UUID NOT NULL REFERENCES public.call_sessions(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'kn' CHECK (language IN ('kn', 'hi', 'en')),
  current_state TEXT NOT NULL DEFAULT 'LANGUAGE_SELECTION',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  call_session_id UUID NOT NULL REFERENCES public.call_sessions(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('AI', 'FARMER', 'SYSTEM')),
  message_text TEXT NOT NULL,
  raw_transcript TEXT,
  language TEXT NOT NULL DEFAULT 'kn' CHECK (language IN ('kn', 'hi', 'en')),
  state_at_turn TEXT NOT NULL,
  extracted_fields JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conv_messages_session ON public.conversation_messages(call_session_id);

-- ============================================================================
-- 4. CROP LISTINGS, BUYERS, ENQUIRIES, OFFERS & ORDERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.crop_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  call_session_id UUID REFERENCES public.call_sessions(id) ON DELETE SET NULL,
  crop_name TEXT NOT NULL,
  crop_name_kn TEXT,
  quantity NUMERIC NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg' CHECK (unit IN ('kg', 'quintal', 'ton', 'crate', 'bag')),
  standard_quantity_kg NUMERIC NOT NULL CHECK (standard_quantity_kg > 0),
  expected_price NUMERIC NOT NULL CHECK (expected_price >= 0),
  price_unit TEXT NOT NULL DEFAULT 'INR/kg',
  district TEXT NOT NULL,
  village TEXT NOT NULL,
  quality_description TEXT NOT NULL DEFAULT 'Self-declared by farmer during voice registration',
  quality_is_self_declared BOOLEAN NOT NULL DEFAULT true,
  expected_harvest_date TEXT,
  availability_date TEXT NOT NULL,
  listing_status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (listing_status IN ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'SOLD', 'EXPIRED', 'REJECTED')),
  farmer_confirmed BOOLEAN NOT NULL DEFAULT false,
  approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crop_listings_status ON public.crop_listings(listing_status);
CREATE INDEX IF NOT EXISTS idx_crop_listings_crop ON public.crop_listings(crop_name);
CREATE INDEX IF NOT EXISTS idx_crop_listings_district ON public.crop_listings(district);

CREATE TABLE IF NOT EXISTS public.buyers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  company_name TEXT,
  phone_number TEXT NOT NULL,
  email TEXT,
  district TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchase_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.crop_listings(id) ON DELETE CASCADE,
  buyer_id UUID REFERENCES public.buyers(id) ON DELETE SET NULL,
  buyer_name TEXT NOT NULL,
  buyer_company TEXT,
  buyer_phone TEXT NOT NULL,
  requested_quantity NUMERIC NOT NULL CHECK (requested_quantity > 0),
  offered_price NUMERIC NOT NULL CHECK (offered_price >= 0),
  message TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'REVIEWED', 'ACCEPTED', 'REJECTED', 'COMPLETED')),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_purchase_enquiries_listing ON public.purchase_enquiries(listing_id);
CREATE INDEX IF NOT EXISTS idx_purchase_enquiries_status ON public.purchase_enquiries(status);

CREATE TABLE IF NOT EXISTS public.offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.purchase_enquiries(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.crop_listings(id) ON DELETE CASCADE,
  buyer_id UUID REFERENCES public.buyers(id) ON DELETE SET NULL,
  offered_price NUMERIC NOT NULL CHECK (offered_price >= 0),
  quantity NUMERIC NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'COUNTERED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID REFERENCES public.purchase_enquiries(id) ON DELETE SET NULL,
  offer_id UUID REFERENCES public.offers(id) ON DELETE SET NULL,
  listing_id UUID NOT NULL REFERENCES public.crop_listings(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE CASCADE,
  buyer_id UUID REFERENCES public.buyers(id) ON DELETE SET NULL,
  final_quantity NUMERIC NOT NULL CHECK (final_quantity > 0),
  final_price NUMERIC NOT NULL CHECK (final_price >= 0),
  order_status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (order_status IN ('CONFIRMED', 'DISPATCHED', 'DELIVERED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fpo_organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Public buyers can ONLY read PUBLISHED crop listings (never private farmer phones)
DROP POLICY IF EXISTS "Public read published listings" ON public.crop_listings;
CREATE POLICY "Public read published listings"
  ON public.crop_listings FOR SELECT
  USING (listing_status = 'PUBLISHED');

-- Public safe view for marketplace without exposing farmer phone_number
CREATE OR REPLACE VIEW public.public_marketplace_listings AS
SELECT
  l.id,
  l.farmer_id,
  f.full_name AS farmer_name,
  f.farmer_verification_status,
  f.phone_verification_status,
  l.crop_name,
  l.crop_name_kn,
  l.quantity,
  l.unit,
  l.standard_quantity_kg,
  l.expected_price,
  l.price_unit,
  l.district,
  l.village,
  l.quality_description,
  l.quality_is_self_declared,
  l.expected_harvest_date,
  l.availability_date,
  l.listing_status,
  l.created_at
FROM public.crop_listings l
JOIN public.farmer_profiles f ON f.id = l.farmer_id
WHERE l.listing_status = 'PUBLISHED';

-- ============================================================================
-- 6. PRIVATE STORAGE BUCKET FOR VERIFICATION EVIDENCE
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('verification-evidence', 'verification-evidence', false)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 7. ENABLE REALTIME FOR LIVE ADMIN DASHBOARD
-- ============================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.call_sessions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.farmer_profiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crop_listings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.purchase_enquiries;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 8. SCHEMA & TABLE GRANTS FOR POSTGREST / SERVICE_ROLE
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON public.crop_listings TO anon, authenticated;
GRANT SELECT ON public.public_marketplace_listings TO anon, authenticated;
