import type { CouponRow } from "./service";

export function isActivePublicCoupon(
  coupon: Pick<CouponRow, "is_active" | "is_public" | "starts_at" | "ends_at">,
  now = Date.now(),
) {
  return coupon.is_active && coupon.is_public &&
    Date.parse(coupon.starts_at) <= now && now < Date.parse(coupon.ends_at);
}
