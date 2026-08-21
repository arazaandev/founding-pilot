import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase/server";

import { SupabaseOpportunityRepository } from "./supabase-repository";

export function getPersistentOpportunityRepository() {
  if (process.env.STAGE2_FORCE_FIXTURE_MODE === "true") return null;
  const db = getSupabaseAdmin();
  return db ? new SupabaseOpportunityRepository(db) : null;
}
