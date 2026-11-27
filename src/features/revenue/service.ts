import { createClient } from "@/lib/server";
import { AppError } from "@/lib/errors/app-error";
import type {
  CreateRevenueEntryInput,
  UpdateRevenueEntryInput,
} from "@/features/revenue/schemas";
import type { Database } from "@/types/database.types";

export type RevenueEntryRow =
  Database["public"]["Tables"]["revenue_entries"]["Row"];

export async function listRevenueEntries(): Promise<RevenueEntryRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("revenue_entries")
    .select("*")
    .is("voided_at", null)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppError("DB_ERROR", "Failed to load revenue entries.", 500);
  }
  return data ?? [];
}

export async function createRevenueEntry(
  input: CreateRevenueEntryInput,
  adminId: string,
): Promise<RevenueEntryRow> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("revenue_entries")
    .insert({
      entry_date: input.entryDate,
      amount: input.amount,
      category_id: input.categoryId ?? null,
      description: input.description ?? null,
      recorded_by: adminId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("DB_ERROR", "Failed to record revenue entry.", 500);
  }
  return data;
}

export async function updateRevenueEntry(
  id: string,
  input: UpdateRevenueEntryInput,
): Promise<RevenueEntryRow> {
  const supabase = await createClient();
  const patch: Database["public"]["Tables"]["revenue_entries"]["Update"] = {};
  if (input.entryDate !== undefined) patch.entry_date = input.entryDate;
  if (input.amount !== undefined) patch.amount = input.amount;
  if (input.description !== undefined) patch.description = input.description;

  const { data, error } = await supabase
    .from("revenue_entries")
    .update(patch)
    .eq("id", id)
    .is("voided_at", null)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new AppError("DB_ERROR", "Failed to update revenue entry.", 500);
  }
  if (!data) {
    throw new AppError("NOT_FOUND", "Revenue entry not found.", 404);
  }
  return data;
}

export async function voidRevenueEntry(
  id: string,
  adminId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("revenue_entries")
    .update({
      voided_at: new Date().toISOString(),
      voided_by: adminId,
    })
    .eq("id", id)
    .is("voided_at", null);

  if (error) {
    throw new AppError("DB_ERROR", "Failed to void revenue entry.", 500);
  }
}
