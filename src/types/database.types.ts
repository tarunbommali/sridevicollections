export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ProductStatus = "draft" | "published" | "unpublished" | "archived";
export type ProductType = "standard" | "combo";
export type SellingUnit =
  | "piece"
  | "pair"
  | "pack"
  | "dozen"
  | "set"
  | "combo";
export type StockReason =
  | "initial_stock"
  | "new_stock"
  | "sold"
  | "damaged"
  | "lost"
  | "expired"
  | "correction";
export type DiscountType = "percentage" | "fixed_amount" | "fixed_price";
export type DiscountScope = "product" | "category" | "store";
export type ComparisonType = "identical" | "similar";
export type UploadSessionStatus =
  | "pending"
  | "completed"
  | "expired"
  | "cancelled";
export type CleanupJobStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export interface Database {
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          id: string;
          full_name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          image_public_id: string | null;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          image_public_id?: string | null;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_url?: string | null;
          image_public_id?: string | null;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          sku: string;
          name: string;
          slug: string;
          category_id: string;
          description: string | null;
          brand: string | null;
          type: ProductType;
          status: ProductStatus;
          is_featured: boolean;
          is_best_deal: boolean;
          is_clearance: boolean;
          requires_expiry: boolean;
          published_at: string | null;
          archived_at: string | null;
          created_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku: string;
          name: string;
          slug: string;
          category_id: string;
          description?: string | null;
          brand?: string | null;
          type?: ProductType;
          status?: ProductStatus;
          is_featured?: boolean;
          is_best_deal?: boolean;
          is_clearance?: boolean;
          requires_expiry?: boolean;
          published_at?: string | null;
          archived_at?: string | null;
          created_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sku?: string;
          name?: string;
          slug?: string;
          category_id?: string;
          description?: string | null;
          brand?: string | null;
          type?: ProductType;
          status?: ProductStatus;
          is_featured?: boolean;
          is_best_deal?: boolean;
          is_clearance?: boolean;
          requires_expiry?: boolean;
          published_at?: string | null;
          archived_at?: string | null;
          created_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          name: string;
          attributes: Json;
          selling_price: number | null;
          import_image_filename: string | null;
          purchase_cost: number | null;
          original_price: number | null;
          stock_quantity: number | null;
          selling_unit: SellingUnit;
          units_per_pack: number;
          low_stock_threshold: number;
          expiry_date: string | null;
          is_default: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          sku: string;
          name: string;
          attributes?: Json;
          selling_price?: number | null;
          import_image_filename?: string | null;
          purchase_cost?: number | null;
          original_price?: number | null;
          stock_quantity?: number | null;
          selling_unit?: SellingUnit;
          units_per_pack?: number;
          low_stock_threshold?: number;
          expiry_date?: string | null;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          sku?: string;
          name?: string;
          attributes?: Json;
          selling_price?: number | null;
          import_image_filename?: string | null;
          purchase_cost?: number | null;
          original_price?: number | null;
          stock_quantity?: number | null;
          selling_unit?: SellingUnit;
          units_per_pack?: number;
          low_stock_threshold?: number;
          expiry_date?: string | null;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          variant_id: string | null;
          cloudinary_public_id: string;
          asset_id: string | null;
          secure_url: string;
          alt_text: string | null;
          width: number | null;
          height: number | null;
          file_size_bytes: number | null;
          format: string | null;
          display_order: number;
          is_primary: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          variant_id?: string | null;
          cloudinary_public_id: string;
          asset_id?: string | null;
          secure_url: string;
          alt_text?: string | null;
          width?: number | null;
          height?: number | null;
          file_size_bytes?: number | null;
          format?: string | null;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          variant_id?: string | null;
          cloudinary_public_id?: string;
          asset_id?: string | null;
          secure_url?: string;
          alt_text?: string | null;
          width?: number | null;
          height?: number | null;
          file_size_bytes?: number | null;
          format?: string | null;
          display_order?: number;
          is_primary?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      image_upload_sessions: {
        Row: {
          id: string;
          product_id: string | null;
          admin_id: string;
          expected_public_id: string;
          purpose: string;
          status: UploadSessionStatus;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          admin_id: string;
          expected_public_id: string;
          purpose?: string;
          status?: UploadSessionStatus;
          expires_at: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          admin_id?: string;
          expected_public_id?: string;
          purpose?: string;
          status?: UploadSessionStatus;
          expires_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      image_cleanup_jobs: {
        Row: {
          id: string;
          public_id: string;
          asset_id: string | null;
          delivery_type: string;
          status: CleanupJobStatus;
          attempts: number;
          next_retry_at: string;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          public_id: string;
          asset_id?: string | null;
          delivery_type?: string;
          status?: CleanupJobStatus;
          attempts?: number;
          next_retry_at?: string;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          public_id?: string;
          asset_id?: string | null;
          delivery_type?: string;
          status?: CleanupJobStatus;
          attempts?: number;
          next_retry_at?: string;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      stock_movements: {
        Row: {
          id: string;
          variant_id: string;
          operation_id: string;
          previous_quantity: number | null;
          quantity_change: number;
          new_quantity: number;
          reason: StockReason;
          unit_sale_price: number | null;
          sale_amount: number | null;
          unit_purchase_cost: number | null;
          category_id_snapshot: string | null;
          combo_variant_id: string | null;
          notes: string | null;
          performed_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          variant_id: string;
          operation_id: string;
          previous_quantity?: number | null;
          quantity_change: number;
          new_quantity: number;
          reason: StockReason;
          unit_sale_price?: number | null;
          sale_amount?: number | null;
          unit_purchase_cost?: number | null;
          category_id_snapshot?: string | null;
          combo_variant_id?: string | null;
          notes?: string | null;
          performed_by?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      combo_components: {
        Row: {
          id: string;
          combo_variant_id: string;
          component_variant_id: string;
          quantity_required: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          combo_variant_id: string;
          component_variant_id: string;
          quantity_required: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          combo_variant_id?: string;
          component_variant_id?: string;
          quantity_required?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      discount_campaigns: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          scope: DiscountScope;
          type: DiscountType;
          value: number;
          starts_at: string;
          ends_at: string;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          scope: DiscountScope;
          type: DiscountType;
          value: number;
          starts_at: string;
          ends_at: string;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          scope?: DiscountScope;
          type?: DiscountType;
          value?: number;
          starts_at?: string;
          ends_at?: string;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      discount_targets: {
        Row: {
          id: string;
          discount_id: string;
          product_id: string | null;
          category_id: string | null;
        };
        Insert: {
          id?: string;
          discount_id: string;
          product_id?: string | null;
          category_id?: string | null;
        };
        Update: {
          id?: string;
          discount_id?: string;
          product_id?: string | null;
          category_id?: string | null;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          title_te: string | null;
          description_te: string | null;
          starts_at: string;
          ends_at: string | null;
          show_countdown: boolean;
          coupon_id: string | null;
          cta_label: string | null;
          cta_label_te: string | null;
          cta_href: string | null;
          is_dismissible: boolean;
          is_active: boolean;
        };
        Insert: Partial<Database["public"]["Tables"]["announcements"]["Row"]> & { title: string; starts_at: string };
        Update: Partial<Database["public"]["Tables"]["announcements"]["Row"]>;
        Relationships: [];
      };
      coupons: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          type: DiscountType;
          value: number;
          minimum_cart_value: number;
          maximum_discount: number | null;
          applies_to_all: boolean;
          starts_at: string;
          ends_at: string;
          is_active: boolean;
          is_public: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          type: DiscountType;
          value: number;
          minimum_cart_value?: number;
          maximum_discount?: number | null;
          applies_to_all?: boolean;
          starts_at: string;
          ends_at: string;
          is_active?: boolean;
          is_public?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          type?: DiscountType;
          value?: number;
          minimum_cart_value?: number;
          maximum_discount?: number | null;
          applies_to_all?: boolean;
          starts_at?: string;
          ends_at?: string;
          is_active?: boolean;
          is_public?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coupon_targets: {
        Row: {
          id: string;
          coupon_id: string;
          product_id: string | null;
          category_id: string | null;
        };
        Insert: {
          id?: string;
          coupon_id: string;
          product_id?: string | null;
          category_id?: string | null;
        };
        Update: {
          id?: string;
          coupon_id?: string;
          product_id?: string | null;
          category_id?: string | null;
        };
        Relationships: [];
      };
      product_price_comparisons: {
        Row: {
          id: string;
          product_id: string;
          variant_id: string | null;
          platform_name: string;
          competitor_product_name: string;
          competitor_price: number;
          delivery_charge: number | null;
          comparison_type: ComparisonType;
          product_url: string | null;
          last_verified_at: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          variant_id?: string | null;
          platform_name: string;
          competitor_product_name: string;
          competitor_price: number;
          delivery_charge?: number | null;
          comparison_type: ComparisonType;
          product_url?: string | null;
          last_verified_at: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          variant_id?: string | null;
          platform_name?: string;
          competitor_product_name?: string;
          competitor_price?: number;
          delivery_charge?: number | null;
          comparison_type?: ComparisonType;
          product_url?: string | null;
          last_verified_at?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      delivery_zones: {
        Row: {
          id: string;
          name: string;
          minimum_order_amount: number;
          delivery_charge: number;
          free_delivery_threshold: number | null;
          is_active: boolean;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          minimum_order_amount?: number;
          delivery_charge?: number;
          free_delivery_threshold?: number | null;
          is_active?: boolean;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          minimum_order_amount?: number;
          delivery_charge?: number;
          free_delivery_threshold?: number | null;
          is_active?: boolean;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      revenue_entries: {
        Row: {
          id: string;
          entry_date: string;
          amount: number;
          category_id: string | null;
          description: string | null;
          recorded_by: string | null;
          voided_at: string | null;
          voided_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          entry_date: string;
          amount: number;
          category_id?: string | null;
          description?: string | null;
          recorded_by?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          entry_date?: string;
          amount?: number;
          category_id?: string | null;
          description?: string | null;
          recorded_by?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          previous_values: Json | null;
          new_values: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          previous_values?: Json | null;
          new_values?: Json | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      store_settings: {
        Row: {
          id: number;
          store_name: string;
          address: string;
          contact_number: string | null;
          whatsapp_number: string | null;
          opening_hours: string | null;
          ordering_enabled: boolean;
          home_delivery_enabled: boolean;
          pickup_enabled: boolean;
          default_language: string;
          default_low_stock_threshold: number;
          payment_qr_public_id: string | null;
          payment_qr_asset_id: string | null;
          google_sheets_import_url: string | null;
          google_sheets_last_fetched_at: string | null;
          website_share_coupon_id: string | null;
          website_share_message_en: string | null;
          website_share_message_te: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          store_name: string;
          address: string;
          contact_number?: string | null;
          whatsapp_number?: string | null;
          opening_hours?: string | null;
          ordering_enabled?: boolean;
          home_delivery_enabled?: boolean;
          pickup_enabled?: boolean;
          default_language?: string;
          default_low_stock_threshold?: number;
          payment_qr_public_id?: string | null;
          payment_qr_asset_id?: string | null;
          google_sheets_import_url?: string | null;
          google_sheets_last_fetched_at?: string | null;
          website_share_coupon_id?: string | null;
          website_share_message_en?: string | null;
          website_share_message_te?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          store_name?: string;
          address?: string;
          contact_number?: string | null;
          whatsapp_number?: string | null;
          opening_hours?: string | null;
          ordering_enabled?: boolean;
          home_delivery_enabled?: boolean;
          pickup_enabled?: boolean;
          default_language?: string;
          default_low_stock_threshold?: number;
          payment_qr_public_id?: string | null;
          payment_qr_asset_id?: string | null;
          google_sheets_import_url?: string | null;
          google_sheets_last_fetched_at?: string | null;
          website_share_coupon_id?: string | null;
          website_share_message_en?: string | null;
          website_share_message_te?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_website_share_offer: {
        Row: Pick<Database["public"]["Tables"]["coupons"]["Row"],
          "code" | "type" | "value" | "minimum_cart_value" | "maximum_discount" | "applies_to_all" | "ends_at"> & {
          message_en: string | null;
          message_te: string | null;
        };
        Relationships: [];
      };
      public_store_settings: {
        Row: {
          store_name: string;
          address: string;
          contact_number: string | null;
          whatsapp_number: string | null;
          opening_hours: string | null;
          ordering_enabled: boolean;
          home_delivery_enabled: boolean;
          pickup_enabled: boolean;
          default_language: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      set_admin_payment_qr: {
        Args: { p_session_id: string | null; p_public_id: string | null; p_asset_id: string | null };
        Returns: Database["public"]["Tables"]["store_settings"]["Row"];
      };
      replace_combo_components: {
        Args: { p_combo_variant_id: string; p_components: Json };
        Returns: Database["public"]["Tables"]["combo_components"]["Row"][];
      };
      create_admin_variant: {
        Args: { p_product_id: string; p_variant: Json };
        Returns: Database["public"]["Tables"]["product_variants"]["Row"];
      };
      update_product_image: {
        Args: { p_image_id: string; p_patch: Json };
        Returns: Database["public"]["Tables"]["product_images"]["Row"];
      };
      save_admin_coupon: {
        Args: { p_id: string | null; p_patch: Json; p_products?: string[] | null; p_categories?: string[] | null };
        Returns: Database["public"]["Tables"]["coupons"]["Row"];
      };
      update_admin_variant: {
        Args: { p_variant_id: string; p_patch: Json };
        Returns: Database["public"]["Tables"]["product_variants"]["Row"];
      };
      import_products: {
        Args: { p_rows: Json; p_operation_id: string; p_commit: boolean };
        Returns: Json;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      generate_product_sku: {
        Args: { p_prefix?: string };
        Returns: string;
      };
      get_combo_stock: {
        Args: { p_combo_variant_id: string };
        Returns: number;
      };
      register_product_image: {
        Args: {
          p_product_id: string;
          p_session_id: string;
          p_variant_id: string | null;
          p_cloudinary_public_id: string;
          p_asset_id: string | null;
          p_secure_url: string;
          p_alt_text: string | null;
          p_width: number | null;
          p_height: number | null;
          p_file_size_bytes: number | null;
          p_format: string | null;
          p_replace_image_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["product_images"]["Row"];
      };
      adjust_stock: {
        Args: {
          p_operation_id: string;
          p_variant_id: string;
          p_reason: StockReason;
          p_quantity_change: number;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["stock_movements"]["Row"];
      };
      set_counted_stock: {
        Args: {
          p_operation_id: string;
          p_variant_id: string;
          p_expected_quantity: number | null;
          p_quantity: number;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["stock_movements"]["Row"];
      };
      sell_combo: {
        Args: {
          p_operation_id: string;
          p_combo_variant_id: string;
          p_quantity: number;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["stock_movements"]["Row"][];
      };
    };
    Enums: {
      product_status: ProductStatus;
      product_type: ProductType;
      selling_unit: SellingUnit;
      stock_reason: StockReason;
      discount_type: DiscountType;
      discount_scope: DiscountScope;
      comparison_type: ComparisonType;
      upload_session_status: UploadSessionStatus;
      cleanup_job_status: CleanupJobStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
