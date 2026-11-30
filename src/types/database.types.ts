import type { Database as GeneratedDatabase, Json } from "./database.generated";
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
type Tables = GeneratedDatabase["public"]["Tables"];
type GalleryAsset = {
  id: string;
  original_filename: string;
  display_name: string;
  cloudinary_public_id: string;
  asset_id: string | null;
  secure_url: string;
  width: number | null;
  height: number | null;
  file_size_bytes: number | null;
  format: string | null;
  source_sha256: string | null;
  asset_folder?: string | null;
  asset_type?: "product";
  cloudinary_display_name?: string | null;
  folder_sync_attempted_at?: string | null;
  folder_sync_error?: string | null;
  created_at: string;
  updated_at: string;
};

type GalleryFunctions = {
  list_media_gallery: {
    Args: { p_search: string; p_status: string; p_category_id: string | null; p_product_id: string | null; p_page: number; p_page_size: number };
    Returns: Json;
  };
  rename_media_gallery: { Args: { p_names: { id: string; name: string }[] }; Returns: number };
  change_media_gallery_links: {
    Args: { p_ids: string[]; p_action: string; p_source: string | null; p_target: string | null };
    Returns: number;
  };
  register_gallery_asset: {
    Args: { p_session_id: string; p_asset: { publicId: string; assetId: string; secureUrl: string; format: string; width: number; height: number; bytes: number } };
    Returns: string;
  };
};
type WithNullableArgs<Args, Keys> = { [Key in keyof Args]: Key extends Keys ? Args[Key] | null : Args[Key] };

export type Database = {
  public: Omit<GeneratedDatabase["public"], "Functions" | "Tables" | "Views"> & {
    Views: GeneratedDatabase["public"]["Views"] & {
      media_folder_plan: { Row: MediaFolderPlan; Relationships: [] };
      pending_media_folder_sync: { Row: MediaFolderPlan; Relationships: [] };
    };
    Tables: Omit<Tables, "image_upload_sessions" | "product_images"> & {
      image_upload_sessions: Tables["image_upload_sessions"] & {
        Row: { original_filename?: string | null; source_sha256?: string | null; expected_asset_folder?: string | null };
        Insert: { original_filename?: string | null; source_sha256?: string | null; expected_asset_folder?: string | null };
        Update: { original_filename?: string | null; source_sha256?: string | null };
      };
      product_images: Tables["product_images"] & {
        Row: { media_asset_id?: string };
        Insert: { media_asset_id?: string };
      };
      media_assets: {
        Row: GalleryAsset;
        Insert: Partial<GalleryAsset>;
        Update: Pick<GalleryAsset, "asset_folder" | "cloudinary_display_name" | "folder_sync_attempted_at" | "folder_sync_error"> & { display_name?: string };
        Relationships: [];
      };
    };
    Functions: GalleryFunctions & {
      [Name in keyof Functions]: Name extends keyof NullableRpcArgs
        ? Omit<Functions[Name], "Args"> & { Args: WithNullableArgs<Functions[Name]["Args"], NullableRpcArgs[Name]> }
        : Functions[Name];
    };
  };
};

type MediaFolderPlan = Pick<GalleryAsset, "id" | "asset_id" | "cloudinary_public_id" | "secure_url" | "display_name"> & {
  asset_folder: string | null;
  desired_folder: string | null;
  cloudinary_display_name: string | null;
  category_key: string;
  folder_sync_attempted_at: string | null;
  folder_sync_error: string | null;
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
