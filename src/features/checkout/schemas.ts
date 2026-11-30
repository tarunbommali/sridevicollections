import { z } from "zod";

const MAX_CART_LINES = 50;
const MAX_ITEM_QUANTITY = 999;

const cartLineInputSchema = z.object({
  variantId: z.string().uuid("Invalid variant ID."),
  quantity: z.coerce
    .number()
    .int()
    .min(1, "Quantity must be at least 1.")
    .max(MAX_ITEM_QUANTITY, `Quantity cannot exceed ${MAX_ITEM_QUANTITY}.`),
  giftPackQuantity: z.number().int().min(0).max(MAX_ITEM_QUANTITY).optional(),
}).refine(({ quantity, giftPackQuantity }) => (giftPackQuantity ?? 0) <= quantity, {
  path: ["giftPackQuantity"],
  message: "Gift packs cannot exceed the quantity of the item in your cart.",
});

export const validateCartSchema = z.object({
  items: z
    .array(cartLineInputSchema)
    .min(1, "Cart cannot be empty.")
    .max(MAX_CART_LINES, `Cart cannot exceed ${MAX_CART_LINES} lines.`)
    .refine((items) => new Set(items.map(({ variantId }) => variantId.toLowerCase())).size === items.length,
      "Each variant can appear only once in the cart."),
  couponCode: z.string().trim().max(32).nullable().optional(),
  fulfillment: z.enum(["pickup", "delivery"]).default("pickup"),
  areaId: z.string().uuid().nullable().optional(),
});

export const checkoutWhatsappSchema = validateCartSchema
  .extend({
    phone: z
      .string()
      .trim()
      .max(32)
      .refine(
        (value) => value.replace(/\D/g, "").length >= 10,
        "Enter a valid 10-digit phone number.",
      ),
    name: z.string().trim().max(80).nullable().optional(),
    address: z.string().trim().max(300).nullable().optional(),
    landmark: z.string().trim().max(120).nullable().optional(),
    notes: z.string().trim().max(300).nullable().optional(),
    language: z.enum(["en", "te"]).default("en"),
    acknowledgedTotal: z.coerce.number().int().min(0).optional(),
    acknowledgedQuote: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  })
  .refine(
    (data) =>
      data.fulfillment !== "delivery" ||
      (typeof data.address === "string" && data.address.trim().length >= 5),
    {
      message: "Delivery address is required for home delivery.",
      path: ["address"],
    },
  );

export type ValidateCartInput = z.infer<typeof validateCartSchema>;
export type CheckoutWhatsappInput = z.infer<typeof checkoutWhatsappSchema>;
