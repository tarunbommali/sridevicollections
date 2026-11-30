import { getDisplayDiscount } from "@/features/pricing/engine";

interface WhatsAppOrderLine {
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  giftPackQuantity?: number;
  originalUnitPrice: number | null;
  sellingUnitPrice: number;
  effectiveUnitPrice: number;
  lineTotal: number;
}

interface BuildWhatsAppMessageInput {
  storeName: string;
  language: "en" | "te";
  fulfillment: "pickup" | "delivery";
  areaName: string | null;
  customerPhone: string;
  customerName?: string | null;
  deliveryAddress?: string | null;
  landmark?: string | null;
  notes?: string | null;
  lines: WhatsAppOrderLine[];
  subtotalAfterAutomaticDiscount: number;
  productDiscountTotal?: number;
  totalSavings?: number;
  couponCode: string | null;
  couponDiscountTotal: number;
  deliveryCharge: number;
  giftPacking?: { packCount: number; charge: number };
  grandTotal: number;
}

/**
 * Formats an order request message in English or Telugu (BR20 / T21 / T33).
 * Does not persist any customer or order records.
 */
export function buildWhatsAppOrderMessage(
  input: BuildWhatsAppMessageInput,
): string {
  const isTe = input.language === "te";
  const header = isTe
    ? `*${input.storeName} — ఆర్డర్ అభ్యర్థన*`
    : `*${input.storeName} — Order Request*`;

  const itemLines = input.lines.map((line, idx) => {
    const { referencePrice, savingsPerUnit } = getDisplayDiscount(
      line.sellingUnitPrice, line.effectiveUnitPrice, line.originalUnitPrice,
    );
    const each = isTe ? "ఒక్కొక్కటి" : "each";
    const price = savingsPerUnit > 0
      ? `${isTe ? "అసలు ధర" : "Original price"}: ~₹${referencePrice}~ · ${isTe ? "ఆఫర్ ధర" : "Offer price"}: *₹${line.effectiveUnitPrice}* ${each}`
      : `${isTe ? "ధర" : "Price"}: ₹${line.effectiveUnitPrice} ${each}`;

    const packing = line.giftPackQuantity
      ? `\n   ${isTe ? "బహుమతిగా ప్యాక్ చేయాల్సిన సంఖ్య" : "Quantity to gift-pack"}: ${line.giftPackQuantity}`
      : "";
    return `${idx + 1}. ${line.productName} (${line.variantName}) [${line.sku}] x ${line.quantity} = ₹${line.lineTotal}\n   ${price}${packing}`;
  });

  const fulfillmentLabel =
    input.fulfillment === "pickup"
      ? isTe
        ? "స్టోర్ పికప్"
        : "Store Pickup"
      : isTe
        ? `హోమ్ డెలివరీ (${input.areaName ?? ""})`
        : `Home Delivery (${input.areaName ?? ""})`;

  const lines: string[] = [
    header,
    "",
    ...itemLines,
    "",
    ...(input.productDiscountTotal ? [`${isTe ? "ఉత్పత్తి తగ్గింపు" : "Product discounts"}: -₹${input.productDiscountTotal}`] : []),
    `${isTe ? "సబ్‌టోటల్" : "Subtotal"}: ₹${input.subtotalAfterAutomaticDiscount}`,
  ];

  if (input.couponCode && input.couponDiscountTotal > 0) {
    lines.push(
      `${isTe ? "కూపన్" : "Coupon"} (${input.couponCode}): -₹${input.couponDiscountTotal}`,
    );
    lines.push(`${isTe ? "కూపన్ తర్వాత ఉపమొత్తం" : "Subtotal after coupon"}: ₹${input.subtotalAfterAutomaticDiscount - input.couponDiscountTotal}`);
  }

  lines.push(
    `${isTe ? "డెలివరీ" : "Delivery"}: ${input.deliveryCharge === 0 ? (isTe ? "ఉచితం / ₹0" : "₹0") : `₹${input.deliveryCharge}`}`,
  );
  if (input.giftPacking?.packCount) {
    const { packCount, charge } = input.giftPacking;
    const countLabel = isTe ? (packCount === 1 ? "ప్యాక్" : "ప్యాక్‌లు") : (packCount === 1 ? "pack" : "packs");
    const price = charge ? `₹${charge}` : isTe ? "ఉచితం" : "Free";
    lines.push(`${isTe ? "గిఫ్ట్ ప్యాకింగ్" : "Gift packing"} (${packCount} ${countLabel}): ${price}`);
  }
  lines.push(`${isTe ? "మొత్తం" : "Total"}: *₹${input.grandTotal}*`);
  if (input.totalSavings) lines.push(`${isTe ? "మొత్తం ఆదా" : "Total savings"}: ₹${input.totalSavings}`);
  lines.push("");
  lines.push(`${isTe ? "విధానం" : "Fulfillment"}: ${fulfillmentLabel}`);
  lines.push(`${isTe ? "ఫోన్" : "Phone"}: ${input.customerPhone}`);

  if (input.customerName?.trim()) {
    lines.push(`${isTe ? "పేరు" : "Name"}: ${input.customerName.trim()}`);
  }
  if (input.fulfillment === "delivery" && input.deliveryAddress?.trim()) {
    lines.push(
      `${isTe ? "చిరునామా" : "Address"}: ${input.deliveryAddress.trim()}`,
    );
  }
  if (input.landmark?.trim()) {
    lines.push(
      `${isTe ? "ల్యాండ్‌మార్క్" : "Landmark"}: ${input.landmark.trim()}`,
    );
  }
  if (input.notes?.trim()) {
    lines.push(`${isTe ? "గమనిక" : "Notes"}: ${input.notes.trim()}`);
  }

  lines.push("");
  lines.push(
    isTe
      ? "దయచేసి స్టాక్ మరియు మొత్తాన్ని నిర్ధారించండి."
      : "Please confirm availability and final total.",
  );

  return lines.join("\n");
}

/**
 * Builds a wa.me click-to-chat URL with normalized digits and URL-encoded text.
 */
export function buildWhatsAppUrl(
  whatsappNumber: string,
  message?: string,
): string {
  const digits = whatsappNumber.replace(/\D/g, "");
  const url = `https://wa.me/${digits}`;
  return message === undefined ? url : `${url}?text=${encodeURIComponent(message)}`;
}
