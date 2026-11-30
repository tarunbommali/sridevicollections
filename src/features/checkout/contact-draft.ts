import { z } from "zod";

export const CHECKOUT_CONTACT_KEY = "slc_checkout_contact_v1";

const draftSchema = z.object({
  fulfillment: z.enum(["pickup", "delivery"]),
  areaId: z.string(),
  phone: z.string().max(32),
  name: z.string().max(80),
  address: z.string().max(300),
  landmark: z.string().max(120),
  notes: z.string().max(300),
  giftPacks: z.record(z.uuid(), z.number().int().min(1).max(999)).optional(),
});

export type CheckoutDraft = z.infer<typeof draftSchema>;

export function readCheckoutDraft(): CheckoutDraft | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const parsed = draftSchema.safeParse(JSON.parse(window.sessionStorage.getItem(CHECKOUT_CONTACT_KEY) ?? "null"));
    return parsed.data;
  } catch {
    return undefined;
  }
}

export function saveCheckoutDraft(draft: CheckoutDraft) {
  try {
    window.sessionStorage.setItem(CHECKOUT_CONTACT_KEY, JSON.stringify(draft));
  } catch {
    // The form still works in browsers that deny storage.
  }
}
