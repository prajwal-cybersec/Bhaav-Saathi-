import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import {
  AppUser,
  CallSession,
  CropListing,
  FarmerProfile,
  FarmerVerificationRecord,
  PhoneVerificationRecord,
  PurchaseEnquiry,
  VerificationAuditLog,
} from './types.js';
import { hashPassword, normalizeIndianPhone } from './services/passwordService.js';

export interface StoreState {
  users: AppUser[];
  farmers: FarmerProfile[];
  verifications: FarmerVerificationRecord[];
  auditLogs: VerificationAuditLog[];
  phoneVerifications: PhoneVerificationRecord[];
  callSessions: CallSession[];
  listings: CropListing[];
  enquiries: PurchaseEnquiry[];
}

export const realtimeBus = new EventEmitter();

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key && url.startsWith('http')) {
    return createClient(url, key, { auth: { persistSession: false } });
  }
  return null;
}

export function isSupabaseConnected(): boolean {
  return getSupabaseAdmin() !== null;
}

function createEmptyState(): StoreState {
  return {
    users: [],
    farmers: [],
    verifications: [],
    auditLogs: [],
    phoneVerifications: [],
    callSessions: [],
    listings: [],
    enquiries: [],
  };
}

class AppStore {
  private state: StoreState;

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): StoreState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(raw) as StoreState;
      }
    } catch {
      // Fallback to empty state
    }
    const initial = createEmptyState();
    this.persistState(initial);
    return initial;
  }

  /**
   * Hydrate in-memory store from Supabase PostgreSQL on server startup
   * when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured.
   */
  async initFromSupabase(): Promise<void> {
    const sb = getSupabaseAdmin();
    if (!sb) return;

    try {
      const [usersRes, farmersRes, verifRes, auditRes, callsRes, msgsRes, listingsRes, enquiriesRes] =
        await Promise.all([
          sb.from('users').select('*').order('created_at', { ascending: false }),
          sb.from('farmer_profiles').select('*').order('created_at', { ascending: false }),
          sb.from('farmer_verifications').select('*').order('created_at', { ascending: false }),
          sb.from('verification_audit_logs').select('*').order('created_at', { ascending: false }),
          sb.from('call_sessions').select('*').order('started_at', { ascending: false }),
          sb.from('conversation_messages').select('*').order('created_at', { ascending: true }),
          sb.from('crop_listings').select('*').order('created_at', { ascending: false }),
          sb.from('purchase_enquiries').select('*').order('created_at', { ascending: false }),
        ]);

      if (usersRes.data) this.state.users = usersRes.data as AppUser[];
      if (farmersRes.data) this.state.farmers = farmersRes.data as FarmerProfile[];
      if (verifRes.data) this.state.verifications = verifRes.data as FarmerVerificationRecord[];
      if (auditRes.data) this.state.auditLogs = auditRes.data as VerificationAuditLog[];
      if (listingsRes.data) this.state.listings = listingsRes.data as CropListing[];
      if (enquiriesRes.data) this.state.enquiries = enquiriesRes.data as PurchaseEnquiry[];

      if (callsRes.data) {
        const allMsgs = (msgsRes.data || []) as CallSession['messages'];
        this.state.callSessions = (callsRes.data as Omit<CallSession, 'messages'>[]).map((c) => ({
          ...c,
          messages: allMsgs.filter((m) => m.call_session_id === c.id),
        }));
      }

      this.persistState(this.state);
      console.log(
        `[Supabase] Hydrated ${this.state.users.length} users, ${this.state.farmers.length} farmers, ${this.state.listings.length} listings, ${this.state.callSessions.length} call sessions.`
      );
    } catch (err) {
      console.warn('[Supabase] Startup hydration skipped or failed:', err instanceof Error ? err.message : err);
    } finally {
      await this.ensureAdminInDatabase();
    }
  }

  async ensureAdminInDatabase(): Promise<void> {
    if (!this.state.users) this.state.users = [];
    const existingAdmin = this.state.users.find((u) => u.role === 'ADMIN');
    if (existingAdmin && existingAdmin.password_hash) return;

    const adminPhone = normalizeIndianPhone(process.env.ADMIN_PHONE || '+91 99999 99999');
    const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'admin@bhaavsaathi.in';
    const adminPassword = process.env.DEMO_ADMIN_PASSWORD || 'BhaavAdmin@2026';
    const now = new Date().toISOString();

    const adminUser: AppUser = {
      id: existingAdmin?.id || uuidv4(),
      phone_number: adminPhone,
      email: adminEmail,
      full_name: 'Bhaav Saathi Admin',
      role: 'ADMIN',
      password_hash: hashPassword(adminPassword),
      preferred_language: 'kn',
      is_active: true,
      created_at: existingAdmin?.created_at || now,
      updated_at: now,
    };

    this.state.users = [adminUser, ...this.state.users.filter((u) => u.id !== adminUser.id)];
    this.save();
    await this.syncUserToSupabase(adminUser);
  }

  private persistState(nextState: StoreState) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(nextState, null, 2), 'utf-8');
    } catch {
      // Ignore write error in read-only environments
    }
  }

  getState(): StoreState {
    return this.state;
  }

  save() {
    this.persistState(this.state);
  }

  emit(event: string, payload: unknown) {
    realtimeBus.emit('update', { event, payload, timestamp: new Date().toISOString() });
  }

  async syncUserToSupabase(user: AppUser) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('users').upsert({
      id: user.id,
      phone_number: user.phone_number,
      email: user.email ?? null,
      full_name: user.full_name,
      role: user.role,
      password_hash: user.password_hash,
      company_name: user.company_name ?? null,
      village: user.village ?? null,
      district: user.district ?? null,
      preferred_language: user.preferred_language,
      is_active: user.is_active,
      created_at: user.created_at,
      updated_at: user.updated_at,
    });
  }

  async syncFarmerToSupabase(farmer: FarmerProfile) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('farmer_profiles').upsert({
      id: farmer.id,
      user_id: farmer.user_id ?? null,
      full_name: farmer.full_name,
      phone_number: farmer.phone_number,
      village: farmer.village,
      district: farmer.district,
      state: farmer.state,
      preferred_language: farmer.preferred_language,
      farming_type: farmer.farming_type,
      registration_source: farmer.registration_source,
      phone_verification_status: farmer.phone_verification_status,
      farmer_verification_status: farmer.farmer_verification_status,
      consent_given: farmer.consent_given,
      consent_timestamp: farmer.consent_timestamp,
      is_demo: farmer.is_demo,
      created_at: farmer.created_at,
      updated_at: farmer.updated_at,
    });
  }

  async syncVerificationToSupabase(verif: FarmerVerificationRecord) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('farmer_verifications').upsert({
      id: verif.id,
      farmer_id: verif.farmer_id,
      verification_method: verif.verification_method,
      status: verif.status,
      reviewer_name: verif.reviewer_name,
      review_notes: verif.review_notes,
      rejection_reason: verif.rejection_reason,
      requested_info: verif.requested_info,
      reviewed_at: verif.reviewed_at,
      created_at: verif.created_at,
      updated_at: verif.updated_at,
    });
  }

  async syncAuditLogToSupabase(log: VerificationAuditLog) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('verification_audit_logs').upsert({
      id: log.id,
      farmer_id: log.farmer_id,
      actor_name: log.actor_name,
      action: log.action,
      previous_status: log.previous_status,
      new_status: log.new_status,
      notes: log.notes,
      created_at: log.created_at,
    });
  }

  async syncCallSessionToSupabase(session: CallSession) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('call_sessions').upsert({
      id: session.id,
      external_call_sid: session.external_call_sid,
      call_mode: session.call_mode,
      caller_phone: session.caller_phone,
      farmer_id: session.farmer_id,
      listing_id: session.listing_id,
      language: session.language,
      call_status: session.call_status,
      conversation_stage: session.conversation_stage,
      registration_status: session.registration_status,
      captured_data: session.captured_data,
      missing_fields: session.missing_fields,
      confirmation_status: session.confirmation_status,
      call_outcome: session.call_outcome,
      recording_enabled: session.recording_enabled,
      started_at: session.started_at,
      ended_at: session.ended_at,
      updated_at: session.updated_at,
    });
    if (session.messages.length > 0) {
      await sb.from('conversation_messages').upsert(
        session.messages.map((m) => ({
          id: m.id,
          call_session_id: m.call_session_id,
          sender: m.sender,
          message_text: m.message_text,
          raw_transcript: m.raw_transcript ?? null,
          language: m.language,
          state_at_turn: m.state_at_turn,
          extracted_fields: m.extracted_fields ?? {},
          created_at: m.created_at,
        }))
      );
    }
  }

  async syncListingToSupabase(listing: CropListing) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('crop_listings').upsert({
      id: listing.id,
      farmer_id: listing.farmer_id || null,
      seller_user_id: listing.seller_user_id ?? null,
      seller_role: listing.seller_role || 'FARMER',
      seller_company: listing.seller_company ?? null,
      category: listing.category || 'Crops',
      photo_url: listing.photo_url ?? null,
      call_session_id: listing.call_session_id,
      crop_name: listing.crop_name,
      crop_name_kn: listing.crop_name_kn,
      quantity: listing.quantity,
      unit: listing.unit,
      standard_quantity_kg: listing.standard_quantity_kg,
      expected_price: listing.expected_price,
      price_unit: listing.price_unit,
      district: listing.district,
      village: listing.village,
      quality_description: listing.quality_description,
      quality_is_self_declared: listing.quality_is_self_declared,
      expected_harvest_date: listing.expected_harvest_date,
      availability_date: listing.availability_date,
      listing_status: listing.listing_status,
      farmer_confirmed: listing.farmer_confirmed,
      approved_at: listing.approved_at,
      is_demo: listing.is_demo,
      created_at: listing.created_at,
      updated_at: listing.updated_at,
    });
  }

  async syncEnquiryToSupabase(enquiry: PurchaseEnquiry) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from('purchase_enquiries').upsert({
      id: enquiry.id,
      listing_id: enquiry.listing_id,
      buyer_name: enquiry.buyer_name,
      buyer_company: enquiry.buyer_company,
      buyer_phone: enquiry.buyer_phone,
      requested_quantity: enquiry.requested_quantity,
      offered_price: enquiry.offered_price,
      message: enquiry.message,
      status: enquiry.status,
      is_demo: enquiry.is_demo,
      created_at: enquiry.created_at,
      updated_at: enquiry.updated_at,
    });
  }
}

export const store = new AppStore();
