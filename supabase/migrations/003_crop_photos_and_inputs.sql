-- Bhaav Saathi — Migration 003: Crop Photos & Trader Farm Inputs (Pesticides, Seeds, Fertilizers)
-- Run this in Supabase SQL Editor -> New Query

ALTER TABLE public.crop_listings
  ALTER COLUMN farmer_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS seller_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS seller_role TEXT NOT NULL DEFAULT 'FARMER' CHECK (seller_role IN ('FARMER', 'BUYER')),
  ADD COLUMN IF NOT EXISTS seller_company TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Crops',
  ADD COLUMN IF NOT EXISTS photo_url TEXT;
