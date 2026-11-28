import type { Database as GeneratedDatabase } from "./database.generated";
export type { Json } from "./database.generated";

// PostgreSQL permits null arguments where these RPCs explicitly handle them.
// Keep this contract separate from the generated schema types.
type NullableRpcArgs = {
  adjust_stock: "p_notes";
  register_product_image: "p_variant_id" | "p_alt_text" | "p_replace_image_id";
  save_admin_coupon: "p_id";
  sell_combo: "p_notes";
  set_admin_payment_qr: "p_session_id" | "p_public_id" | "p_asset_id";
  set_counted_stock: "p_expected_quantity" | "p_notes";
};

type Functions = GeneratedDatabase["public"]["Functions"];
type WithNullableArgs<Args, Keys> = { [Key in keyof Args]: Key extends Keys ? Args[Key] | null : Args[Key] };

export type Database = {
  public: Omit<GeneratedDatabase["public"], "Functions"> & {
    Functions: {
      [Name in keyof Functions]: Name extends keyof NullableRpcArgs
        ? Omit<Functions[Name], "Args"> & { Args: WithNullableArgs<Functions[Name]["Args"], NullableRpcArgs[Name]> }
        : Functions[Name];
    };
  };
};

export type ProductStatus = Database["public"]["Enums"]["product_status"];
export type ProductType = Database["public"]["Enums"]["product_type"];
export type SellingUnit = Database["public"]["Enums"]["selling_unit"];
export type StockReason = Database["public"]["Enums"]["stock_reason"];
export type DiscountType = Database["public"]["Enums"]["discount_type"];
export type DiscountScope = Database["public"]["Enums"]["discount_scope"];
export type ComparisonType = Database["public"]["Enums"]["comparison_type"];
export type UploadSessionStatus = Database["public"]["Enums"]["upload_session_status"];
export type CleanupJobStatus = Database["public"]["Enums"]["cleanup_job_status"];
