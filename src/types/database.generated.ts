// Generated from the public schema with Supabase CLI 3.4.0.

export type Json = string | number | boolean | null | {
    [key: string]: Json | undefined;
} | Json[];

export type Database = {
    "public": {
        Tables: {
            "admin_audit_logs": {
                Row: {
                    "action": string;
                    "admin_id": string | null;
                    "created_at": string;
                    "entity_id": string | null;
                    "entity_type": string;
                    "id": string;
                    "new_values": Json | null;
                    "previous_values": Json | null;
                };
                ComputedFields: never;
                Insert: {
                    "action": string;
                    "admin_id"?: string | null;
                    "created_at"?: string;
                    "entity_id"?: string | null;
                    "entity_type": string;
                    "id"?: string;
                    "new_values"?: Json | null;
                    "previous_values"?: Json | null;
                };
                Update: {
                    "action"?: string;
                    "admin_id"?: string | null;
                    "created_at"?: string;
                    "entity_id"?: string | null;
                    "entity_type"?: string;
                    "id"?: string;
                    "new_values"?: Json | null;
                    "previous_values"?: Json | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "admin_audit_logs_admin_id_fkey";
                        columns: [
                            "admin_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "admin_profiles": {
                Row: {
                    "created_at": string;
                    "full_name": string;
                    "id": string;
                    "is_active": boolean;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "full_name": string;
                    "id": string;
                    "is_active"?: boolean;
                    "updated_at"?: string;
                };
                Update: {
                    "created_at"?: string;
                    "full_name"?: string;
                    "id"?: string;
                    "is_active"?: boolean;
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "announcements": {
                Row: {
                    "coupon_id": string | null;
                    "cta_href": string | null;
                    "cta_label": string | null;
                    "cta_label_te": string | null;
                    "description": string | null;
                    "description_te": string | null;
                    "ends_at": string | null;
                    "id": string;
                    "is_active": boolean;
                    "is_dismissible": boolean;
                    "show_countdown": boolean;
                    "starts_at": string;
                    "title": string;
                    "title_te": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "coupon_id"?: string | null;
                    "cta_href"?: string | null;
                    "cta_label"?: string | null;
                    "cta_label_te"?: string | null;
                    "description"?: string | null;
                    "description_te"?: string | null;
                    "ends_at"?: string | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "is_dismissible"?: boolean;
                    "show_countdown"?: boolean;
                    "starts_at": string;
                    "title": string;
                    "title_te"?: string | null;
                };
                Update: {
                    "coupon_id"?: string | null;
                    "cta_href"?: string | null;
                    "cta_label"?: string | null;
                    "cta_label_te"?: string | null;
                    "description"?: string | null;
                    "description_te"?: string | null;
                    "ends_at"?: string | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "is_dismissible"?: boolean;
                    "show_countdown"?: boolean;
                    "starts_at"?: string;
                    "title"?: string;
                    "title_te"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "announcements_coupon_id_fkey";
                        columns: [
                            "coupon_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "coupons";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "categories": {
                Row: {
                    "created_at": string;
                    "description": string | null;
                    "display_order": number;
                    "id": string;
                    "image_public_id": string | null;
                    "image_url": string | null;
                    "is_active": boolean;
                    "name": string;
                    "slug": string;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "description"?: string | null;
                    "display_order"?: number;
                    "id"?: string;
                    "image_public_id"?: string | null;
                    "image_url"?: string | null;
                    "is_active"?: boolean;
                    "name": string;
                    "slug": string;
                    "updated_at"?: string;
                };
                Update: {
                    "created_at"?: string;
                    "description"?: string | null;
                    "display_order"?: number;
                    "id"?: string;
                    "image_public_id"?: string | null;
                    "image_url"?: string | null;
                    "is_active"?: boolean;
                    "name"?: string;
                    "slug"?: string;
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "combo_components": {
                Row: {
                    "combo_variant_id": string;
                    "component_variant_id": string;
                    "created_at": string;
                    "id": string;
                    "quantity_required": number;
                };
                ComputedFields: never;
                Insert: {
                    "combo_variant_id": string;
                    "component_variant_id": string;
                    "created_at"?: string;
                    "id"?: string;
                    "quantity_required": number;
                };
                Update: {
                    "combo_variant_id"?: string;
                    "component_variant_id"?: string;
                    "created_at"?: string;
                    "id"?: string;
                    "quantity_required"?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "combo_components_combo_variant_id_fkey";
                        columns: [
                            "combo_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "combo_components_combo_variant_id_fkey";
                        columns: [
                            "combo_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "combo_components_component_variant_id_fkey";
                        columns: [
                            "component_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "combo_components_component_variant_id_fkey";
                        columns: [
                            "component_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "coupon_targets": {
                Row: {
                    "category_id": string | null;
                    "coupon_id": string;
                    "id": string;
                    "product_id": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "category_id"?: string | null;
                    "coupon_id": string;
                    "id"?: string;
                    "product_id"?: string | null;
                };
                Update: {
                    "category_id"?: string | null;
                    "coupon_id"?: string;
                    "id"?: string;
                    "product_id"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "coupon_targets_category_id_fkey";
                        columns: [
                            "category_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "categories";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "coupon_targets_coupon_id_fkey";
                        columns: [
                            "coupon_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "coupons";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "coupon_targets_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "coupons": {
                Row: {
                    "applies_to_all": boolean;
                    "code": string;
                    "created_at": string;
                    "created_by": string | null;
                    "description": string | null;
                    "ends_at": string;
                    "id": string;
                    "is_active": boolean;
                    "is_public": boolean;
                    "maximum_discount": number | null;
                    "minimum_cart_value": number;
                    "name": string;
                    "starts_at": string;
                    "type": Database["public"]['Enums']["discount_type"];
                    "updated_at": string;
                    "value": number;
                };
                ComputedFields: never;
                Insert: {
                    "applies_to_all"?: boolean;
                    "code": string;
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "ends_at": string;
                    "id"?: string;
                    "is_active"?: boolean;
                    "is_public"?: boolean;
                    "maximum_discount"?: number | null;
                    "minimum_cart_value"?: number;
                    "name": string;
                    "starts_at": string;
                    "type": Database["public"]['Enums']["discount_type"];
                    "updated_at"?: string;
                    "value": number;
                };
                Update: {
                    "applies_to_all"?: boolean;
                    "code"?: string;
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "ends_at"?: string;
                    "id"?: string;
                    "is_active"?: boolean;
                    "is_public"?: boolean;
                    "maximum_discount"?: number | null;
                    "minimum_cart_value"?: number;
                    "name"?: string;
                    "starts_at"?: string;
                    "type"?: Database["public"]['Enums']["discount_type"];
                    "updated_at"?: string;
                    "value"?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "coupons_created_by_fkey";
                        columns: [
                            "created_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "delivery_zones": {
                Row: {
                    "created_at": string;
                    "delivery_charge": number;
                    "display_order": number;
                    "free_delivery_threshold": number | null;
                    "id": string;
                    "is_active": boolean;
                    "minimum_order_amount": number;
                    "name": string;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "delivery_charge"?: number;
                    "display_order"?: number;
                    "free_delivery_threshold"?: number | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "minimum_order_amount"?: number;
                    "name": string;
                    "updated_at"?: string;
                };
                Update: {
                    "created_at"?: string;
                    "delivery_charge"?: number;
                    "display_order"?: number;
                    "free_delivery_threshold"?: number | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "minimum_order_amount"?: number;
                    "name"?: string;
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "discount_campaigns": {
                Row: {
                    "created_at": string;
                    "created_by": string | null;
                    "description": string | null;
                    "ends_at": string;
                    "id": string;
                    "is_active": boolean;
                    "name": string;
                    "scope": Database["public"]['Enums']["discount_scope"];
                    "starts_at": string;
                    "type": Database["public"]['Enums']["discount_type"];
                    "updated_at": string;
                    "value": number;
                };
                ComputedFields: never;
                Insert: {
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "ends_at": string;
                    "id"?: string;
                    "is_active"?: boolean;
                    "name": string;
                    "scope": Database["public"]['Enums']["discount_scope"];
                    "starts_at": string;
                    "type": Database["public"]['Enums']["discount_type"];
                    "updated_at"?: string;
                    "value": number;
                };
                Update: {
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "ends_at"?: string;
                    "id"?: string;
                    "is_active"?: boolean;
                    "name"?: string;
                    "scope"?: Database["public"]['Enums']["discount_scope"];
                    "starts_at"?: string;
                    "type"?: Database["public"]['Enums']["discount_type"];
                    "updated_at"?: string;
                    "value"?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "discount_campaigns_created_by_fkey";
                        columns: [
                            "created_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "discount_targets": {
                Row: {
                    "category_id": string | null;
                    "discount_id": string;
                    "id": string;
                    "product_id": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "category_id"?: string | null;
                    "discount_id": string;
                    "id"?: string;
                    "product_id"?: string | null;
                };
                Update: {
                    "category_id"?: string | null;
                    "discount_id"?: string;
                    "id"?: string;
                    "product_id"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "discount_targets_category_id_fkey";
                        columns: [
                            "category_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "categories";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "discount_targets_discount_id_fkey";
                        columns: [
                            "discount_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "discount_campaigns";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "discount_targets_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "image_cleanup_jobs": {
                Row: {
                    "asset_id": string | null;
                    "attempts": number;
                    "created_at": string;
                    "delivery_type": string;
                    "id": string;
                    "last_error": string | null;
                    "next_retry_at": string;
                    "public_id": string;
                    "status": Database["public"]['Enums']["cleanup_job_status"];
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "asset_id"?: string | null;
                    "attempts"?: number;
                    "created_at"?: string;
                    "delivery_type"?: string;
                    "id"?: string;
                    "last_error"?: string | null;
                    "next_retry_at"?: string;
                    "public_id": string;
                    "status"?: Database["public"]['Enums']["cleanup_job_status"];
                    "updated_at"?: string;
                };
                Update: {
                    "asset_id"?: string | null;
                    "attempts"?: number;
                    "created_at"?: string;
                    "delivery_type"?: string;
                    "id"?: string;
                    "last_error"?: string | null;
                    "next_retry_at"?: string;
                    "public_id"?: string;
                    "status"?: Database["public"]['Enums']["cleanup_job_status"];
                    "updated_at"?: string;
                };
                Relationships: [
                ];
            };
            "image_upload_sessions": {
                Row: {
                    "admin_id": string;
                    "created_at": string;
                    "expected_public_id": string;
                    "expires_at": string;
                    "id": string;
                    "product_id": string | null;
                    "purpose": string;
                    "status": Database["public"]['Enums']["upload_session_status"];
                };
                ComputedFields: never;
                Insert: {
                    "admin_id": string;
                    "created_at"?: string;
                    "expected_public_id": string;
                    "expires_at": string;
                    "id"?: string;
                    "product_id"?: string | null;
                    "purpose"?: string;
                    "status"?: Database["public"]['Enums']["upload_session_status"];
                };
                Update: {
                    "admin_id"?: string;
                    "created_at"?: string;
                    "expected_public_id"?: string;
                    "expires_at"?: string;
                    "id"?: string;
                    "product_id"?: string | null;
                    "purpose"?: string;
                    "status"?: Database["public"]['Enums']["upload_session_status"];
                };
                Relationships: [
                    {
                        foreignKeyName: "image_upload_sessions_admin_id_fkey";
                        columns: [
                            "admin_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "image_upload_sessions_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "product_images": {
                Row: {
                    "alt_text": string | null;
                    "asset_id": string | null;
                    "cloudinary_public_id": string;
                    "created_at": string;
                    "display_order": number;
                    "file_size_bytes": number | null;
                    "format": string | null;
                    "height": number | null;
                    "id": string;
                    "is_primary": boolean;
                    "product_id": string;
                    "secure_url": string;
                    "updated_at": string;
                    "variant_id": string | null;
                    "width": number | null;
                };
                ComputedFields: never;
                Insert: {
                    "alt_text"?: string | null;
                    "asset_id"?: string | null;
                    "cloudinary_public_id": string;
                    "created_at"?: string;
                    "display_order"?: number;
                    "file_size_bytes"?: number | null;
                    "format"?: string | null;
                    "height"?: number | null;
                    "id"?: string;
                    "is_primary"?: boolean;
                    "product_id": string;
                    "secure_url": string;
                    "updated_at"?: string;
                    "variant_id"?: string | null;
                    "width"?: number | null;
                };
                Update: {
                    "alt_text"?: string | null;
                    "asset_id"?: string | null;
                    "cloudinary_public_id"?: string;
                    "created_at"?: string;
                    "display_order"?: number;
                    "file_size_bytes"?: number | null;
                    "format"?: string | null;
                    "height"?: number | null;
                    "id"?: string;
                    "is_primary"?: boolean;
                    "product_id"?: string;
                    "secure_url"?: string;
                    "updated_at"?: string;
                    "variant_id"?: string | null;
                    "width"?: number | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "product_images_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "product_images_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "product_images_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "product_price_comparisons": {
                Row: {
                    "comparison_type": Database["public"]['Enums']["comparison_type"];
                    "competitor_price": number;
                    "competitor_product_name": string;
                    "created_at": string;
                    "delivery_charge": number | null;
                    "id": string;
                    "is_active": boolean;
                    "last_verified_at": string;
                    "platform_name": string;
                    "product_id": string;
                    "product_url": string | null;
                    "updated_at": string;
                    "variant_id": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "comparison_type": Database["public"]['Enums']["comparison_type"];
                    "competitor_price": number;
                    "competitor_product_name": string;
                    "created_at"?: string;
                    "delivery_charge"?: number | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "last_verified_at": string;
                    "platform_name": string;
                    "product_id": string;
                    "product_url"?: string | null;
                    "updated_at"?: string;
                    "variant_id"?: string | null;
                };
                Update: {
                    "comparison_type"?: Database["public"]['Enums']["comparison_type"];
                    "competitor_price"?: number;
                    "competitor_product_name"?: string;
                    "created_at"?: string;
                    "delivery_charge"?: number | null;
                    "id"?: string;
                    "is_active"?: boolean;
                    "last_verified_at"?: string;
                    "platform_name"?: string;
                    "product_id"?: string;
                    "product_url"?: string | null;
                    "updated_at"?: string;
                    "variant_id"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "product_price_comparisons_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "product_price_comparisons_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "product_price_comparisons_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "product_variants": {
                Row: {
                    "attributes": NonNullable<Json>;
                    "created_at": string;
                    "expiry_date": string | null;
                    "id": string;
                    "import_image_filename": string | null;
                    "is_active": boolean;
                    "is_default": boolean;
                    "low_stock_threshold": number;
                    "name": string;
                    "original_price": number | null;
                    "product_id": string;
                    "purchase_cost": number | null;
                    "selling_price": number | null;
                    "selling_unit": Database["public"]['Enums']["selling_unit"];
                    "sku": string;
                    "stock_quantity": number | null;
                    "units_per_pack": number;
                    "updated_at": string;
                };
                ComputedFields: never;
                Insert: {
                    "attributes"?: NonNullable<Json>;
                    "created_at"?: string;
                    "expiry_date"?: string | null;
                    "id"?: string;
                    "import_image_filename"?: string | null;
                    "is_active"?: boolean;
                    "is_default"?: boolean;
                    "low_stock_threshold"?: number;
                    "name": string;
                    "original_price"?: number | null;
                    "product_id": string;
                    "purchase_cost"?: number | null;
                    "selling_price"?: number | null;
                    "selling_unit"?: Database["public"]['Enums']["selling_unit"];
                    "sku": string;
                    "stock_quantity"?: number | null;
                    "units_per_pack"?: number;
                    "updated_at"?: string;
                };
                Update: {
                    "attributes"?: NonNullable<Json>;
                    "created_at"?: string;
                    "expiry_date"?: string | null;
                    "id"?: string;
                    "import_image_filename"?: string | null;
                    "is_active"?: boolean;
                    "is_default"?: boolean;
                    "low_stock_threshold"?: number;
                    "name"?: string;
                    "original_price"?: number | null;
                    "product_id"?: string;
                    "purchase_cost"?: number | null;
                    "selling_price"?: number | null;
                    "selling_unit"?: Database["public"]['Enums']["selling_unit"];
                    "sku"?: string;
                    "stock_quantity"?: number | null;
                    "units_per_pack"?: number;
                    "updated_at"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "product_variants_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "products": {
                Row: {
                    "archived_at": string | null;
                    "brand": string | null;
                    "category_id": string | null;
                    "created_at": string;
                    "created_by": string | null;
                    "description": string | null;
                    "id": string;
                    "is_best_deal": boolean;
                    "gift_packing_eligible": boolean;
                    "is_clearance": boolean;
                    "is_featured": boolean;
                    "name": string;
                    "published_at": string | null;
                    "requires_expiry": boolean;
                    "sku": string;
                    "slug": string;
                    "status": Database["public"]['Enums']["product_status"];
                    "type": Database["public"]['Enums']["product_type"];
                    "updated_at": string;
                    "updated_by": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "archived_at"?: string | null;
                    "brand"?: string | null;
                    "category_id"?: string | null;
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "id"?: string;
                    "is_best_deal"?: boolean;
                    "gift_packing_eligible"?: boolean;
                    "is_clearance"?: boolean;
                    "is_featured"?: boolean;
                    "name": string;
                    "published_at"?: string | null;
                    "requires_expiry"?: boolean;
                    "sku": string;
                    "slug": string;
                    "status"?: Database["public"]['Enums']["product_status"];
                    "type"?: Database["public"]['Enums']["product_type"];
                    "updated_at"?: string;
                    "updated_by"?: string | null;
                };
                Update: {
                    "archived_at"?: string | null;
                    "brand"?: string | null;
                    "category_id"?: string | null;
                    "created_at"?: string;
                    "created_by"?: string | null;
                    "description"?: string | null;
                    "id"?: string;
                    "is_best_deal"?: boolean;
                    "gift_packing_eligible"?: boolean;
                    "is_clearance"?: boolean;
                    "is_featured"?: boolean;
                    "name"?: string;
                    "published_at"?: string | null;
                    "requires_expiry"?: boolean;
                    "sku"?: string;
                    "slug"?: string;
                    "status"?: Database["public"]['Enums']["product_status"];
                    "type"?: Database["public"]['Enums']["product_type"];
                    "updated_at"?: string;
                    "updated_by"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "products_category_id_fkey";
                        columns: [
                            "category_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "categories";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "products_created_by_fkey";
                        columns: [
                            "created_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "products_updated_by_fkey";
                        columns: [
                            "updated_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "revenue_entries": {
                Row: {
                    "amount": number;
                    "category_id": string | null;
                    "created_at": string;
                    "description": string | null;
                    "entry_date": string;
                    "id": string;
                    "recorded_by": string | null;
                    "voided_at": string | null;
                    "voided_by": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "amount": number;
                    "category_id"?: string | null;
                    "created_at"?: string;
                    "description"?: string | null;
                    "entry_date": string;
                    "id"?: string;
                    "recorded_by"?: string | null;
                    "voided_at"?: string | null;
                    "voided_by"?: string | null;
                };
                Update: {
                    "amount"?: number;
                    "category_id"?: string | null;
                    "created_at"?: string;
                    "description"?: string | null;
                    "entry_date"?: string;
                    "id"?: string;
                    "recorded_by"?: string | null;
                    "voided_at"?: string | null;
                    "voided_by"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "revenue_entries_category_id_fkey";
                        columns: [
                            "category_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "categories";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "revenue_entries_recorded_by_fkey";
                        columns: [
                            "recorded_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "revenue_entries_voided_by_fkey";
                        columns: [
                            "voided_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "stock_movements": {
                Row: {
                    "category_id_snapshot": string | null;
                    "combo_variant_id": string | null;
                    "created_at": string;
                    "id": string;
                    "new_quantity": number;
                    "notes": string | null;
                    "operation_id": string;
                    "performed_by": string | null;
                    "previous_quantity": number | null;
                    "quantity_change": number;
                    "reason": Database["public"]['Enums']["stock_reason"];
                    "sale_amount": number | null;
                    "unit_purchase_cost": number | null;
                    "unit_sale_price": number | null;
                    "variant_id": string;
                };
                ComputedFields: never;
                Insert: {
                    "category_id_snapshot"?: string | null;
                    "combo_variant_id"?: string | null;
                    "created_at"?: string;
                    "id"?: string;
                    "new_quantity": number;
                    "notes"?: string | null;
                    "operation_id": string;
                    "performed_by"?: string | null;
                    "previous_quantity"?: number | null;
                    "quantity_change": number;
                    "reason": Database["public"]['Enums']["stock_reason"];
                    "sale_amount"?: number | null;
                    "unit_purchase_cost"?: number | null;
                    "unit_sale_price"?: number | null;
                    "variant_id": string;
                };
                Update: {
                    "category_id_snapshot"?: string | null;
                    "combo_variant_id"?: string | null;
                    "created_at"?: string;
                    "id"?: string;
                    "new_quantity"?: number;
                    "notes"?: string | null;
                    "operation_id"?: string;
                    "performed_by"?: string | null;
                    "previous_quantity"?: number | null;
                    "quantity_change"?: number;
                    "reason"?: Database["public"]['Enums']["stock_reason"];
                    "sale_amount"?: number | null;
                    "unit_purchase_cost"?: number | null;
                    "unit_sale_price"?: number | null;
                    "variant_id"?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "stock_movements_category_id_snapshot_fkey";
                        columns: [
                            "category_id_snapshot"
                        ];
                        isOneToOne: false;
                        referencedRelation: "categories";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "stock_movements_combo_variant_id_fkey";
                        columns: [
                            "combo_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "stock_movements_combo_variant_id_fkey";
                        columns: [
                            "combo_variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "stock_movements_performed_by_fkey";
                        columns: [
                            "performed_by"
                        ];
                        isOneToOne: false;
                        referencedRelation: "admin_profiles";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "stock_movements_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    },
                    {
                        foreignKeyName: "stock_movements_variant_id_fkey";
                        columns: [
                            "variant_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "public_product_variants";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "store_settings": {
                Row: {
                    "address": string;
                    "contact_number": string | null;
                    "default_language": string;
                    "default_low_stock_threshold": number;
                    "google_sheets_import_url": string | null;
                    "google_sheets_last_fetched_at": string | null;
                    "gift_packing_fee": number;
                    "gift_packing_free": boolean;
                    "home_delivery_enabled": boolean;
                    "id": number;
                    "opening_hours": string | null;
                    "ordering_enabled": boolean;
                    "payment_qr_asset_id": string | null;
                    "payment_qr_public_id": string | null;
                    "pickup_enabled": boolean;
                    "store_name": string;
                    "updated_at": string;
                    "website_share_coupon_id": string | null;
                    "website_share_message_en": string | null;
                    "website_share_message_te": string | null;
                    "whatsapp_number": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "address": string;
                    "contact_number"?: string | null;
                    "default_language"?: string;
                    "default_low_stock_threshold"?: number;
                    "google_sheets_import_url"?: string | null;
                    "google_sheets_last_fetched_at"?: string | null;
                    "gift_packing_fee"?: number;
                    "gift_packing_free"?: boolean;
                    "home_delivery_enabled"?: boolean;
                    "id"?: number;
                    "opening_hours"?: string | null;
                    "ordering_enabled"?: boolean;
                    "payment_qr_asset_id"?: string | null;
                    "payment_qr_public_id"?: string | null;
                    "pickup_enabled"?: boolean;
                    "store_name": string;
                    "updated_at"?: string;
                    "website_share_coupon_id"?: string | null;
                    "website_share_message_en"?: string | null;
                    "website_share_message_te"?: string | null;
                    "whatsapp_number"?: string | null;
                };
                Update: {
                    "address"?: string;
                    "contact_number"?: string | null;
                    "default_language"?: string;
                    "default_low_stock_threshold"?: number;
                    "google_sheets_import_url"?: string | null;
                    "google_sheets_last_fetched_at"?: string | null;
                    "gift_packing_fee"?: number;
                    "gift_packing_free"?: boolean;
                    "home_delivery_enabled"?: boolean;
                    "id"?: number;
                    "opening_hours"?: string | null;
                    "ordering_enabled"?: boolean;
                    "payment_qr_asset_id"?: string | null;
                    "payment_qr_public_id"?: string | null;
                    "pickup_enabled"?: boolean;
                    "store_name"?: string;
                    "updated_at"?: string;
                    "website_share_coupon_id"?: string | null;
                    "website_share_message_en"?: string | null;
                    "website_share_message_te"?: string | null;
                    "whatsapp_number"?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "store_settings_website_share_coupon_id_fkey";
                        columns: [
                            "website_share_coupon_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "coupons";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
        };
        Views: {
            "public_product_variants": {
                Row: {
                    "attributes": NonNullable<Json>;
                    "expiry_date": string | null;
                    "id": string;
                    "is_active": boolean;
                    "is_default": boolean;
                    "low_stock_threshold": number;
                    "name": string;
                    "original_price": number | null;
                    "product_id": string;
                    "selling_price": number | null;
                    "selling_unit": Database["public"]['Enums']["selling_unit"];
                    "sku": string;
                    "stock_quantity": number | null;
                    "units_per_pack": number;
                };
                ComputedFields: never;
                Relationships: [
                    {
                        foreignKeyName: "product_variants_product_id_fkey";
                        columns: [
                            "product_id"
                        ];
                        isOneToOne: false;
                        referencedRelation: "products";
                        referencedColumns: [
                            "id"
                        ];
                    }
                ];
            };
            "public_store_settings": {
                Row: {
                    "address": string;
                    "contact_number": string | null;
                    "default_language": string;
                    "gift_packing_fee": number;
                    "gift_packing_free": boolean;
                    "home_delivery_enabled": boolean;
                    "opening_hours": string | null;
                    "ordering_enabled": boolean;
                    "pickup_enabled": boolean;
                    "store_name": string;
                    "whatsapp_number": string | null;
                };
                ComputedFields: never;
                Insert: {
                    "address"?: string | null;
                    "contact_number"?: string | null;
                    "default_language"?: string | null;
                    "gift_packing_fee"?: number | null;
                    "gift_packing_free"?: boolean | null;
                    "home_delivery_enabled"?: boolean | null;
                    "opening_hours"?: string | null;
                    "ordering_enabled"?: boolean | null;
                    "pickup_enabled"?: boolean | null;
                    "store_name"?: string | null;
                    "whatsapp_number"?: string | null;
                };
                Update: {
                    "address"?: string | null;
                    "contact_number"?: string | null;
                    "default_language"?: string | null;
                    "gift_packing_fee"?: number | null;
                    "gift_packing_free"?: boolean | null;
                    "home_delivery_enabled"?: boolean | null;
                    "opening_hours"?: string | null;
                    "ordering_enabled"?: boolean | null;
                    "pickup_enabled"?: boolean | null;
                    "store_name"?: string | null;
                    "whatsapp_number"?: string | null;
                };
                Relationships: [
                ];
            };
            "public_website_share_offer": {
                Row: {
                    "applies_to_all": boolean;
                    "code": string;
                    "ends_at": string;
                    "maximum_discount": number | null;
                    "message_en": string | null;
                    "message_te": string | null;
                    "minimum_cart_value": number;
                    "type": Database["public"]['Enums']["discount_type"];
                    "value": number;
                };
                ComputedFields: never;
                Relationships: [
                ];
            };
        };
        Functions: {
            "import_json_products": {
                Args: {
                    "p_items": Json;
                    "p_operation_id": string;
                };
                Returns: Json;
            };
            "merge_draft_product": {
                Args: {
                    "p_source_id": string;
                    "p_target_id": string;
                    "p_target_variant_id": string;
                    "p_fields": Json;
                    "p_include_source_images"?: boolean;
                };
                Returns: Json;
            };
            "convert_draft_to_variant": {
                Args: {
                    "p_source_id": string;
                    "p_parent_id": string;
                    "p_variant_name": string;
                    "p_attributes"?: Json;
                };
                Returns: Json;
            };
            "adjust_stock": {
                Args: {
                    "p_notes"?: string;
                    "p_operation_id": string;
                    "p_quantity_change": number;
                    "p_reason": Database["public"]['Enums']["stock_reason"];
                    "p_variant_id": string;
                };
                Returns: {
                    "category_id_snapshot": string | null;
                    "combo_variant_id": string | null;
                    "created_at": string;
                    "id": string;
                    "new_quantity": number;
                    "notes": string | null;
                    "operation_id": string;
                    "performed_by": string | null;
                    "previous_quantity": number | null;
                    "quantity_change": number;
                    "reason": Database["public"]['Enums']["stock_reason"];
                    "sale_amount": number | null;
                    "unit_purchase_cost": number | null;
                    "unit_sale_price": number | null;
                    "variant_id": string;
                };
                SetofOptions: {
                    from: "*";
                    to: "stock_movements";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "create_admin_variant": {
                Args: {
                    "p_product_id": string;
                    "p_variant": Json;
                };
                Returns: {
                    "attributes": NonNullable<Json>;
                    "created_at": string;
                    "expiry_date": string | null;
                    "id": string;
                    "import_image_filename": string | null;
                    "is_active": boolean;
                    "is_default": boolean;
                    "low_stock_threshold": number;
                    "name": string;
                    "original_price": number | null;
                    "product_id": string;
                    "purchase_cost": number | null;
                    "selling_price": number | null;
                    "selling_unit": Database["public"]['Enums']["selling_unit"];
                    "sku": string;
                    "stock_quantity": number | null;
                    "units_per_pack": number;
                    "updated_at": string;
                };
                SetofOptions: {
                    from: "*";
                    to: "product_variants";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "generate_product_sku": {
                Args: {
                    "p_prefix"?: string;
                };
                Returns: string;
            };
            "get_combo_stock": {
                Args: {
                    "p_combo_variant_id": string;
                };
                Returns: number;
            };
            "import_products": {
                Args: {
                    "p_commit": boolean;
                    "p_operation_id": string;
                    "p_rows": Json;
                };
                Returns: Json;
            };
            "is_active_admin": {
                Args: { "": string };
                Returns: boolean;
            };
            "is_admin": {
                Args: Record<PropertyKey, never>;
                Returns: boolean;
            };
            "register_product_image": {
                Args: {
                    "p_alt_text": string;
                    "p_asset_id": string;
                    "p_cloudinary_public_id": string;
                    "p_file_size_bytes": number;
                    "p_format": string;
                    "p_height": number;
                    "p_product_id": string;
                    "p_replace_image_id"?: string;
                    "p_secure_url": string;
                    "p_session_id": string;
                    "p_variant_id": string;
                    "p_width": number;
                };
                Returns: {
                    "alt_text": string | null;
                    "asset_id": string | null;
                    "cloudinary_public_id": string;
                    "created_at": string;
                    "display_order": number;
                    "file_size_bytes": number | null;
                    "format": string | null;
                    "height": number | null;
                    "id": string;
                    "is_primary": boolean;
                    "product_id": string;
                    "secure_url": string;
                    "updated_at": string;
                    "variant_id": string | null;
                    "width": number | null;
                };
                SetofOptions: {
                    from: "*";
                    to: "product_images";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "replace_combo_components": {
                Args: {
                    "p_combo_variant_id": string;
                    "p_components": Json;
                };
                Returns: {
                    "combo_variant_id": string;
                    "component_variant_id": string;
                    "created_at": string;
                    "id": string;
                    "quantity_required": number;
                }[];
                SetofOptions: {
                    from: "*";
                    to: "combo_components";
                    isOneToOne: false;
                    isSetofReturn: true;
                };
            };
            "save_admin_coupon": {
                Args: {
                    "p_categories"?: (string)[];
                    "p_id": string;
                    "p_patch": Json;
                    "p_products"?: (string)[];
                };
                Returns: {
                    "applies_to_all": boolean;
                    "code": string;
                    "created_at": string;
                    "created_by": string | null;
                    "description": string | null;
                    "ends_at": string;
                    "id": string;
                    "is_active": boolean;
                    "is_public": boolean;
                    "maximum_discount": number | null;
                    "minimum_cart_value": number;
                    "name": string;
                    "starts_at": string;
                    "type": Database["public"]['Enums']["discount_type"];
                    "updated_at": string;
                    "value": number;
                };
                SetofOptions: {
                    from: "*";
                    to: "coupons";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "sell_combo": {
                Args: {
                    "p_combo_variant_id": string;
                    "p_notes"?: string;
                    "p_operation_id": string;
                    "p_quantity": number;
                };
                Returns: {
                    "category_id_snapshot": string | null;
                    "combo_variant_id": string | null;
                    "created_at": string;
                    "id": string;
                    "new_quantity": number;
                    "notes": string | null;
                    "operation_id": string;
                    "performed_by": string | null;
                    "previous_quantity": number | null;
                    "quantity_change": number;
                    "reason": Database["public"]['Enums']["stock_reason"];
                    "sale_amount": number | null;
                    "unit_purchase_cost": number | null;
                    "unit_sale_price": number | null;
                    "variant_id": string;
                }[];
                SetofOptions: {
                    from: "*";
                    to: "stock_movements";
                    isOneToOne: false;
                    isSetofReturn: true;
                };
            };
            "set_admin_payment_qr": {
                Args: {
                    "p_asset_id": string;
                    "p_public_id": string;
                    "p_session_id": string;
                };
                Returns: {
                    "address": string;
                    "contact_number": string | null;
                    "default_language": string;
                    "default_low_stock_threshold": number;
                    "google_sheets_import_url": string | null;
                    "google_sheets_last_fetched_at": string | null;
                    "gift_packing_fee": number;
                    "gift_packing_free": boolean;
                    "home_delivery_enabled": boolean;
                    "id": number;
                    "opening_hours": string | null;
                    "ordering_enabled": boolean;
                    "payment_qr_asset_id": string | null;
                    "payment_qr_public_id": string | null;
                    "pickup_enabled": boolean;
                    "store_name": string;
                    "updated_at": string;
                    "website_share_coupon_id": string | null;
                    "website_share_message_en": string | null;
                    "website_share_message_te": string | null;
                    "whatsapp_number": string | null;
                };
                SetofOptions: {
                    from: "*";
                    to: "store_settings";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "set_counted_stock": {
                Args: {
                    "p_expected_quantity": number;
                    "p_notes"?: string;
                    "p_operation_id": string;
                    "p_quantity": number;
                    "p_variant_id": string;
                };
                Returns: {
                    "category_id_snapshot": string | null;
                    "combo_variant_id": string | null;
                    "created_at": string;
                    "id": string;
                    "new_quantity": number;
                    "notes": string | null;
                    "operation_id": string;
                    "performed_by": string | null;
                    "previous_quantity": number | null;
                    "quantity_change": number;
                    "reason": Database["public"]['Enums']["stock_reason"];
                    "sale_amount": number | null;
                    "unit_purchase_cost": number | null;
                    "unit_sale_price": number | null;
                    "variant_id": string;
                };
                SetofOptions: {
                    from: "*";
                    to: "stock_movements";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "update_admin_variant": {
                Args: {
                    "p_patch": Json;
                    "p_variant_id": string;
                };
                Returns: {
                    "attributes": NonNullable<Json>;
                    "created_at": string;
                    "expiry_date": string | null;
                    "id": string;
                    "import_image_filename": string | null;
                    "is_active": boolean;
                    "is_default": boolean;
                    "low_stock_threshold": number;
                    "name": string;
                    "original_price": number | null;
                    "product_id": string;
                    "purchase_cost": number | null;
                    "selling_price": number | null;
                    "selling_unit": Database["public"]['Enums']["selling_unit"];
                    "sku": string;
                    "stock_quantity": number | null;
                    "units_per_pack": number;
                    "updated_at": string;
                };
                SetofOptions: {
                    from: "*";
                    to: "product_variants";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
            "update_product_image": {
                Args: {
                    "p_image_id": string;
                    "p_patch": Json;
                };
                Returns: {
                    "alt_text": string | null;
                    "asset_id": string | null;
                    "cloudinary_public_id": string;
                    "created_at": string;
                    "display_order": number;
                    "file_size_bytes": number | null;
                    "format": string | null;
                    "height": number | null;
                    "id": string;
                    "is_primary": boolean;
                    "product_id": string;
                    "secure_url": string;
                    "updated_at": string;
                    "variant_id": string | null;
                    "width": number | null;
                };
                SetofOptions: {
                    from: "*";
                    to: "product_images";
                    isOneToOne: true;
                    isSetofReturn: false;
                };
            };
        };
        Enums: {
            "cleanup_job_status": "pending" | "processing" | "completed" | "failed";
            "comparison_type": "identical" | "similar";
            "discount_scope": "product" | "category" | "store";
            "discount_type": "percentage" | "fixed_amount" | "fixed_price";
            "product_status": "draft" | "published" | "unpublished" | "archived";
            "product_type": "standard" | "combo";
            "selling_unit": "piece" | "pair" | "pack" | "dozen" | "set" | "combo";
            "stock_reason": "initial_stock" | "new_stock" | "sold" | "damaged" | "lost" | "expired" | "correction";
            "upload_session_status": "pending" | "completed" | "expired" | "cancelled";
        };
        CompositeTypes: {
            [_ in never]: never;
        };
    };
};
