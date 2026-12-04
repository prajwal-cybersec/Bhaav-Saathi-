export type LanguageCode = 'kn' | 'hi' | 'en';

export type ConversationState =
  | 'LANGUAGE_SELECTION'
  | 'PHONE_VERIFICATION'
  | 'FARMER_INFORMATION'
  | 'FARMER_VERIFICATION'
  | 'CROP_INFORMATION'
  | 'ORDER_CONFIRMATION'
  | 'ORDER_CREATED'
  | 'COMPLETED';

export type RegistrationSource = 'VOICE_CALL' | 'ADMIN_ENTRY' | 'WEB_REGISTRATION';

export type PhoneVerificationStatus = 'PHONE_PENDING' | 'PHONE_VERIFIED';

export type FarmerVerificationStatus =
  | 'FARMER_VERIFICATION_PENDING'
  | 'ADDITIONAL_INFORMATION_REQUIRED'
  | 'FARMER_APPROVED'
  | 'FARMER_REJECTED';

export type ListingStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'SOLD'
  | 'EXPIRED'
  | 'REJECTED';

export type FarmingType = 'OWNER' | 'TENANT' | 'SHARECROPPER' | 'SMALLHOLDER' | 'COOPERATIVE';

export interface FarmerProfile {
  id: string;
  user_id?: string | null;
  full_name: string;
  phone_number: string;
  village: string;
  district: string;
  state: string;
  preferred_language: LanguageCode;
  farming_type: FarmingType;
  fpo_id?: string | null;
  registration_source: RegistrationSource;
  phone_verification_status: PhoneVerificationStatus;
  farmer_verification_status: FarmerVerificationStatus;
  consent_given: boolean;
  consent_timestamp?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface FarmerVerificationRecord {
  id: string;
  farmer_id: string;
  verification_method: 'MANUAL_ADMIN_REVIEW' | 'FPO_VERIFICATION' | 'GOV_REGISTRY_API' | 'DEMO_REVIEW';
  status: FarmerVerificationStatus;
  reviewer_name?: string | null;
  review_notes?: string | null;
  rejection_reason?: string | null;
  requested_info?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerificationAuditLog {
  id: string;
  farmer_id: string;
  actor_name: string;
  action: string;
  previous_status?: string | null;
  new_status?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface CapturedVoiceData {
  preferred_language?: LanguageCode;
  full_name?: string;
  phone_number?: string;
  village?: string;
  district?: string;
  farming_type?: FarmingType;
  crop_name?: string;
  crop_name_kn?: string;
  quantity?: number;
  unit?: 'kg' | 'quintal' | 'ton' | 'crate' | 'bag';
  standard_quantity_kg?: number;
  expected_price?: number;
  quality_description?: string;
  availability_date?: string;
  expected_harvest_date?: string;
  consent_given?: boolean;
  raw_responses?: Record<string, string>;
}

export interface ConversationMessage {
  id: string;
  call_session_id: string;
  sender: 'AI' | 'FARMER' | 'SYSTEM';
  message_text: string;
  raw_transcript?: string;
  language: LanguageCode;
  state_at_turn: ConversationState;
  extracted_fields?: Partial<CapturedVoiceData>;
  created_at: string;
}

export interface CallSession {
  id: string;
  external_call_sid?: string | null;
  call_mode: 'EXOTEL_REAL' | 'DEMO_SIMULATOR';
  caller_phone?: string | null;
  farmer_id?: string | null;
  listing_id?: string | null;
  language: LanguageCode;
  call_status: 'RINGING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'DROPPED';
  conversation_stage: ConversationState;
  registration_status: 'IN_PROGRESS' | 'CONFIRMED' | 'SAVED' | 'CANCELLED';
  captured_data: CapturedVoiceData;
  missing_fields: string[];
  confirmation_status: 'PENDING' | 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'CORRECTION_REQUESTED';
  call_outcome?: string | null;
  recording_enabled: boolean;
  messages: ConversationMessage[];
  started_at: string;
  ended_at?: string | null;
  updated_at: string;
}

export interface CropListing {
  id: string;
  farmer_id: string;
  farmer_name?: string;
  farmer_verification_status?: FarmerVerificationStatus;
  phone_verification_status?: PhoneVerificationStatus;
  seller_user_id?: string | null;
  seller_role?: 'FARMER' | 'BUYER';
  seller_company?: string | null;
  category?: string;
  photo_url?: string | null;
  call_session_id?: string | null;
  crop_name: string;
  crop_name_kn?: string | null;
  quantity: number;
  unit: 'kg' | 'quintal' | 'ton' | 'crate' | 'bag';
  standard_quantity_kg: number;
  expected_price: number;
  price_unit: string;
  district: string;
  village: string;
  quality_description: string;
  quality_is_self_declared: boolean;
  expected_harvest_date?: string | null;
  availability_date: string;
  listing_status: ListingStatus;
  farmer_confirmed: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseEnquiry {
  id: string;
  listing_id: string;
  crop_name?: string;
  farmer_id?: string;
  farmer_name?: string;
  district?: string;
  buyer_name: string;
  buyer_company?: string | null;
  buyer_phone: string;
  requested_quantity: number;
  offered_price: number;
  message?: string | null;
  status: 'PENDING' | 'REVIEWED' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED';
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PhoneVerificationRecord {
  id: string;
  farmer_id?: string | null;
  phone_number: string;
  otp_hash: string;
  attempts: number;
  max_attempts: number;
  status: 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'LOCKED';
  expires_at: string;
  resend_available_at: string;
  verified_at?: string | null;
  created_at: string;
}

export interface AppUser {
  id: string;
  phone_number: string;
  email?: string | null;
  full_name: string;
  role: 'ADMIN' | 'FARMER' | 'BUYER';
  password_hash: string;
  company_name?: string | null;
  village?: string | null;
  district?: string | null;
  preferred_language: LanguageCode;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
