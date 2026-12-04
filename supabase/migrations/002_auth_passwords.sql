-- Bhaav Saathi — Migration 002: Phone + Password Authentication for Farmer, Trader (Buyer), and Admin
-- Run this in Supabase SQL Editor -> New Query

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS company_name TEXT,
  ADD COLUMN IF NOT EXISTS village TEXT,
  ADD COLUMN IF NOT EXISTS district TEXT;

CREATE INDEX IF NOT EXISTS idx_users_phone_role ON public.users(phone_number, role);
