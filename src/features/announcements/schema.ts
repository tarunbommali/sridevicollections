import { z } from "zod";

const optionalText = (max: number) => z.string().trim().min(1).max(max).nullable();
export const announcementSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: optionalText(240),
  title_te: optionalText(120),
  description_te: optionalText(240),
  starts_at: z.iso.datetime(),
  ends_at: z.iso.datetime().nullable(),
  show_countdown: z.boolean(),
  coupon_id: z.uuid().nullable(),
  cta_label: optionalText(40),
  cta_label_te: optionalText(40),
  cta_href: z.string().max(250).regex(/^\/(?:[a-zA-Z0-9_?#.-][^\s\\]*)?$/, "Enter a store path such as /shop.").nullable(),
  is_dismissible: z.boolean(),
  is_active: z.boolean(),
}).refine((row) => !row.ends_at || Date.parse(row.ends_at) > Date.parse(row.starts_at), "End time must be after the start time.")
  .refine((row) => !row.show_countdown || !!row.ends_at, "A countdown needs an end time.")
  .refine((row) => !!row.cta_label === !!row.cta_href, "Enter both a button label and a destination.");
