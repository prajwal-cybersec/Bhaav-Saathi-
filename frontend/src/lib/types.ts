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

export type FarmerVerificationStatus =
  | 'FARMER_VERIFICATION_PENDING'
  | 'ADDITIONAL_INFORMATION_REQUIRED'
  | 'FARMER_APPROVED'
  | 'FARMER_REJECTED';

export type PhoneVerificationStatus = 'PHONE_PENDING' | 'PHONE_VERIFIED';

export type ListingStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'SOLD'
  | 'EXPIRED'
  | 'REJECTED';

export interface FarmerProfile {
  id: string;
  full_name: string;
  phone_number: string;
  village: string;
  district: string;
  state: string;
  preferred_language: LanguageCode;
  farming_type: string;
  registration_source: 'VOICE_CALL' | 'ADMIN_ENTRY' | 'WEB_REGISTRATION';
  phone_verification_status: PhoneVerificationStatus;
  farmer_verification_status: FarmerVerificationStatus;
  consent_given: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CapturedVoiceData {
  preferred_language?: LanguageCode;
  full_name?: string;
  phone_number?: string;
  village?: string;
  district?: string;
  farming_type?: string;
  crop_name?: string;
  crop_name_kn?: string;
  quantity?: number;
  unit?: string;
  standard_quantity_kg?: number;
  expected_price?: number;
  availability_date?: string;
  consent_given?: boolean;
}

export interface ConversationMessage {
  id: string;
  call_session_id: string;
  sender: 'AI' | 'FARMER' | 'SYSTEM';
  message_text: string;
  language: LanguageCode;
  state_at_turn: ConversationState;
  created_at: string;
}

export interface CallSession {
  id: string;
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
  confirmation_status: string;
  call_outcome?: string | null;
  messages: ConversationMessage[];
  started_at: string;
  ended_at?: string | null;
}

export interface CropListing {
  id: string;
  farmer_id: string;
  farmer_name?: string;
  farmer_verification_status?: FarmerVerificationStatus;
  phone_verification_status?: PhoneVerificationStatus;
  seller_role?: 'FARMER' | 'BUYER';
  seller_company?: string | null;
  category?: string;
  photo_url?: string | null;
  crop_name: string;
  crop_name_kn?: string | null;
  quantity: number;
  unit: string;
  standard_quantity_kg: number;
  expected_price: number;
  price_unit: string;
  district: string;
  village: string;
  quality_description: string;
  quality_is_self_declared: boolean;
  availability_date: string;
  listing_status: ListingStatus;
  farmer_confirmed: boolean;
  is_demo: boolean;
  created_at: string;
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

export interface AdminSummary {
  totalFarmers: number;
  verifiedFarmers: number;
  pendingVerification: number;
  activeVoiceCalls: number;
  totalListings: number;
  publishedListings: number;
  totalEnquiries: number;
}
