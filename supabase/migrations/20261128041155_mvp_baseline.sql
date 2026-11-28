-- Sridevi Collections MVP baseline. Apply only to a fresh Supabase database.
-- Supabase supplies the auth schema, users table and API roles.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TYPE "public"."cleanup_job_status" AS ENUM (
  'pending',
  'processing',
  'completed',
  'failed'
);

CREATE TYPE "public"."comparison_type" AS ENUM (
  'identical',
  'similar'
);

CREATE TYPE "public"."discount_scope" AS ENUM (
  'product',
  'category',
  'store'
);

CREATE TYPE "public"."discount_type" AS ENUM (
  'percentage',
  'fixed_amount',
  'fixed_price'
);

CREATE TYPE "public"."product_status" AS ENUM (
  'draft',
  'published',
  'unpublished',
  'archived'
);

CREATE TYPE "public"."product_type" AS ENUM (
  'standard',
  'combo'
);

CREATE TYPE "public"."selling_unit" AS ENUM (
  'piece',
  'pair',
  'pack',
  'dozen',
  'set',
  'combo'
);

CREATE TYPE "public"."stock_reason" AS ENUM (
  'initial_stock',
  'new_stock',
  'sold',
  'damaged',
  'lost',
  'expired',
  'correction'
);

CREATE TYPE "public"."upload_session_status" AS ENUM (
  'pending',
  'completed',
  'expired',
  'cancelled'
);

CREATE TABLE "public"."admin_audit_logs" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "admin_id"        uuid,
  "action"          text                     NOT NULL,
  "entity_type"     text                     NOT NULL,
  "entity_id"       text,
  "previous_values" jsonb,
  "new_values"      jsonb,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."admin_audit_logs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."admin_profiles" (
  "id"         uuid                     NOT NULL,
  "full_name"  text                     NOT NULL,
  "is_active"  boolean                  NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "admin_profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."admin_profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."announcements" (
  "id"             uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "title"          text                     NOT NULL,
  "description"    text,
  "title_te"       text,
  "description_te" text,
  "starts_at"      timestamp with time zone NOT NULL,
  "ends_at"        timestamp with time zone,
  "show_countdown" boolean                  NOT NULL DEFAULT false,
  "coupon_id"      uuid,
  "cta_label"      text,
  "cta_label_te"   text,
  "cta_href"       text,
  "is_dismissible" boolean                  NOT NULL DEFAULT true,
  "is_active"      boolean                  NOT NULL DEFAULT false,
  CONSTRAINT "announcements_check1" CHECK (((NOT show_countdown) OR (ends_at IS NOT NULL))),
  CONSTRAINT "announcements_check2" CHECK (((cta_label IS NULL) = (cta_href IS NULL))),
  CONSTRAINT "announcements_check" CHECK (((ends_at IS NULL) OR (ends_at > starts_at))),
  CONSTRAINT "announcements_cta_href_check" CHECK (((length(cta_href) <= 250) AND (cta_href ~ '^/([a-zA-Z0-9_?#.-]|$)'::text) AND (cta_href !~ '[[:space:]\\]'::text))),
  CONSTRAINT "announcements_cta_label_check" CHECK ((length(cta_label) <= 40)),
  CONSTRAINT "announcements_cta_label_te_check" CHECK ((length(cta_label_te) <= 40)),
  CONSTRAINT "announcements_description_check" CHECK ((length(description) <= 240)),
  CONSTRAINT "announcements_description_te_check" CHECK ((length(description_te) <= 240)),
  CONSTRAINT "announcements_pkey" PRIMARY KEY (id),
  CONSTRAINT "announcements_title_check" CHECK (((length(btrim(title)) >= 1) AND (length(btrim(title)) <= 120))),
  CONSTRAINT "announcements_title_te_check" CHECK ((length(title_te) <= 120))
);

ALTER TABLE "public"."announcements"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."categories" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"            text                     NOT NULL,
  "slug"            text                     NOT NULL,
  "description"     text,
  "image_url"       text,
  "image_public_id" text,
  "display_order"   integer                  NOT NULL DEFAULT 0,
  "is_active"       boolean                  NOT NULL DEFAULT true,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "categories_pkey" PRIMARY KEY (id),
  CONSTRAINT "categories_slug_key" UNIQUE (slug)
);

ALTER TABLE "public"."categories"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."combo_components" (
  "id"                   uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "combo_variant_id"     uuid                     NOT NULL,
  "component_variant_id" uuid                     NOT NULL,
  "quantity_required"    integer                  NOT NULL,
  "created_at"           timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "chk_combo_components_not_self" CHECK ((combo_variant_id <> component_variant_id)),
  CONSTRAINT "combo_components_pkey" PRIMARY KEY (id),
  CONSTRAINT "combo_components_quantity_required_check" CHECK ((quantity_required > 0)),
  CONSTRAINT "uq_combo_components_pair" UNIQUE (combo_variant_id, component_variant_id)
);

ALTER TABLE "public"."combo_components"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."coupon_targets" (
  "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
  "coupon_id"   uuid NOT NULL,
  "product_id"  uuid,
  "category_id" uuid,
  CONSTRAINT "chk_coupon_targets_xor" CHECK (((((product_id IS NOT NULL))::integer + ((category_id IS NOT NULL))::integer) = 1)),
  CONSTRAINT "coupon_targets_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."coupon_targets"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."coupons" (
  "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
  "code"        text NOT NULL,
  "name"        text NOT NULL,
  "description" text,
  "type" public.discount_type NOT NULL,
  "value" integer NOT NULL,
  "minimum_cart_value" integer NOT NULL DEFAULT 0,
  "applies_to_all" boolean NOT NULL DEFAULT true,
  "starts_at" timestamp WITH time zone NOT NULL,
  "ends_at" timestamp WITH time zone NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "is_public" boolean NOT NULL DEFAULT false,
  "created_by" uuid,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "maximum_discount" integer,
  CONSTRAINT "chk_coupons_code_uppercase" CHECK (((code = upper(code)) AND (length(TRIM(BOTH FROM code)) > 0))),
  CONSTRAINT "coupons_code_key" UNIQUE (code),
  CONSTRAINT "coupons_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."coupons"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."delivery_zones" (
  "id"                      uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"                    text                     NOT NULL,
  "minimum_order_amount"    integer                  NOT NULL DEFAULT 0,
  "delivery_charge"         integer                  NOT NULL DEFAULT 0,
  "free_delivery_threshold" integer,
  "is_active"               boolean                  NOT NULL DEFAULT true,
  "display_order"           integer                  NOT NULL DEFAULT 0,
  "created_at"              timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"              timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "delivery_zones_delivery_charge_check" CHECK ((delivery_charge >= 0)),
  CONSTRAINT "delivery_zones_free_delivery_threshold_check" CHECK (((free_delivery_threshold IS NULL) OR (free_delivery_threshold >= 0))),
  CONSTRAINT "delivery_zones_minimum_order_amount_check" CHECK ((minimum_order_amount >= 0)),
  CONSTRAINT "delivery_zones_name_key" UNIQUE (name),
  CONSTRAINT "delivery_zones_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."delivery_zones"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."discount_campaigns" (
  "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
  "name"        text NOT NULL,
  "description" text,
  "scope" public.discount_scope NOT NULL,
  "type" public.discount_type NOT NULL,
  "value" integer NOT NULL,
  "starts_at" timestamp WITH time zone NOT NULL,
  "ends_at" timestamp WITH time zone NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_by" uuid,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "discount_campaigns_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."discount_campaigns"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."discount_targets" (
  "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
  "discount_id" uuid NOT NULL,
  "product_id"  uuid,
  "category_id" uuid,
  CONSTRAINT "chk_discount_targets_xor" CHECK (((((product_id IS NOT NULL))::integer + ((category_id IS NOT NULL))::integer) = 1)),
  CONSTRAINT "discount_targets_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."discount_targets"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."image_cleanup_jobs" (
  "id"            uuid NOT NULL DEFAULT gen_random_uuid(),
  "public_id"     text NOT NULL,
  "asset_id"      text,
  "delivery_type" text NOT NULL DEFAULT 'upload'::text,
  "status" public.cleanup_job_status NOT NULL DEFAULT 'pending'::public.cleanup_job_status,
  "attempts" integer NOT NULL DEFAULT 0,
  "next_retry_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "last_error" text,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "image_cleanup_jobs_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."image_cleanup_jobs"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."image_upload_sessions" (
  "id"                 uuid NOT NULL DEFAULT gen_random_uuid(),
  "product_id"         uuid,
  "admin_id"           uuid NOT NULL,
  "expected_public_id" text NOT NULL,
  "purpose"            text NOT NULL DEFAULT 'product_image'::text,
  "status" public.upload_session_status NOT NULL DEFAULT 'pending'::public.upload_session_status,
  "expires_at" timestamp WITH time zone NOT NULL,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "image_upload_sessions_expected_public_id_key" UNIQUE (expected_public_id),
  CONSTRAINT "image_upload_sessions_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."image_upload_sessions"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."product_images" (
  "id"                   uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "product_id"           uuid                     NOT NULL,
  "variant_id"           uuid,
  "cloudinary_public_id" text                     NOT NULL,
  "asset_id"             text,
  "secure_url"           text                     NOT NULL,
  "alt_text"             text,
  "width"                integer,
  "height"               integer,
  "file_size_bytes"      integer,
  "format"               text,
  "display_order"        integer                  NOT NULL DEFAULT 0,
  "is_primary"           boolean                  NOT NULL DEFAULT false,
  "created_at"           timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"           timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "product_images_display_order_check" CHECK ((display_order >= 0)),
  CONSTRAINT "product_images_file_size_bytes_check" CHECK (((file_size_bytes IS NULL) OR (file_size_bytes > 0))),
  CONSTRAINT "product_images_height_check" CHECK (((height IS NULL) OR (height > 0))),
  CONSTRAINT "product_images_pkey" PRIMARY KEY (id),
  CONSTRAINT "product_images_width_check" CHECK (((width IS NULL) OR (width > 0)))
);

ALTER TABLE "public"."product_images"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."product_price_comparisons" (
  "id"                      uuid    NOT NULL DEFAULT gen_random_uuid(),
  "product_id"              uuid    NOT NULL,
  "variant_id"              uuid,
  "platform_name"           text    NOT NULL,
  "competitor_product_name" text    NOT NULL,
  "competitor_price"        integer NOT NULL,
  "delivery_charge"         integer,
  "comparison_type" public.comparison_type NOT NULL,
  "product_url" text,
  "last_verified_at" timestamp WITH time zone NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "product_price_comparisons_competitor_price_check" CHECK ((competitor_price >= 0)),
  CONSTRAINT "product_price_comparisons_delivery_charge_check" CHECK (((delivery_charge IS NULL) OR (delivery_charge >= 0))),
  CONSTRAINT "product_price_comparisons_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."product_price_comparisons"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."product_variants" (
  "id"             uuid    NOT NULL DEFAULT gen_random_uuid(),
  "product_id"     uuid    NOT NULL,
  "sku"            text    NOT NULL,
  "name"           text    NOT NULL,
  "attributes"     jsonb   NOT NULL DEFAULT '{}'::jsonb,
  "selling_price"  integer,
  "purchase_cost"  integer,
  "original_price" integer,
  "stock_quantity" integer,
  "selling_unit" public.selling_unit NOT NULL DEFAULT 'piece'::public.selling_unit,
  "units_per_pack" integer NOT NULL DEFAULT 1,
  "low_stock_threshold" integer NOT NULL DEFAULT 3,
  "expiry_date" date,
  "is_default" boolean NOT NULL DEFAULT false,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "import_image_filename" text,
  CONSTRAINT "product_variants_original_price_check" CHECK (((original_price IS NULL) OR (original_price >= 0))),
  CONSTRAINT "product_variants_pkey" PRIMARY KEY (id),
  CONSTRAINT "product_variants_purchase_cost_check" CHECK (((purchase_cost IS NULL) OR (purchase_cost >= 0))),
  CONSTRAINT "product_variants_selling_price_check" CHECK ((selling_price >= 0)),
  CONSTRAINT "product_variants_sku_key" UNIQUE (sku),
  CONSTRAINT "product_variants_stock_quantity_check" CHECK (((stock_quantity IS NULL) OR (stock_quantity >= 0)))
);

ALTER TABLE "public"."product_variants"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."products" (
  "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
  "sku"         text NOT NULL,
  "name"        text NOT NULL,
  "slug"        text NOT NULL,
  "category_id" uuid NOT NULL,
  "description" text,
  "brand"       text,
  "type" public.product_type NOT NULL DEFAULT 'standard'::public.product_type,
  "status" public.product_status NOT NULL DEFAULT 'draft'::public.product_status,
  "is_featured" boolean NOT NULL DEFAULT false,
  "is_best_deal" boolean NOT NULL DEFAULT false,
  "is_clearance" boolean NOT NULL DEFAULT false,
  "requires_expiry" boolean NOT NULL DEFAULT false,
  "published_at" timestamp WITH time zone,
  "archived_at" timestamp WITH time zone,
  "created_by" uuid,
  "updated_by" uuid,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "products_pkey" PRIMARY KEY (id),
  CONSTRAINT "products_sku_key" UNIQUE (sku),
  CONSTRAINT "products_slug_key" UNIQUE (slug)
);

ALTER TABLE "public"."products"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."revenue_entries" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "entry_date"  date                     NOT NULL,
  "amount"      bigint                   NOT NULL,
  "category_id" uuid,
  "description" text,
  "recorded_by" uuid,
  "voided_at"   timestamp with time zone,
  "voided_by"   uuid,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "revenue_entries_amount_check" CHECK ((amount >= 0)),
  CONSTRAINT "revenue_entries_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."revenue_entries"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."stock_movements" (
  "id"                uuid    NOT NULL DEFAULT gen_random_uuid(),
  "variant_id"        uuid    NOT NULL,
  "operation_id"      uuid    NOT NULL,
  "previous_quantity" integer,
  "quantity_change"   integer NOT NULL,
  "new_quantity"      integer NOT NULL,
  "reason" public.stock_reason NOT NULL,
  "unit_sale_price" integer,
  "sale_amount" bigint,
  "unit_purchase_cost" integer,
  "category_id_snapshot" uuid,
  "combo_variant_id" uuid,
  "notes" text,
  "performed_by" uuid,
  "created_at" timestamp WITH time zone NOT NULL DEFAULT now(),
  CONSTRAINT "stock_movements_new_quantity_check" CHECK ((new_quantity >= 0)),
  CONSTRAINT "stock_movements_pkey" PRIMARY KEY (id),
  CONSTRAINT "stock_movements_previous_quantity_check" CHECK (((previous_quantity IS NULL) OR (previous_quantity >= 0))),
  CONSTRAINT "uq_stock_movements_operation_variant" UNIQUE (operation_id, variant_id)
);

ALTER TABLE "public"."stock_movements"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."store_settings" (
  "id"                            integer                  NOT NULL DEFAULT 1,
  "store_name"                    text                     NOT NULL,
  "address"                       text                     NOT NULL,
  "contact_number"                text,
  "whatsapp_number"               text,
  "opening_hours"                 text,
  "ordering_enabled"              boolean                  NOT NULL DEFAULT false,
  "home_delivery_enabled"         boolean                  NOT NULL DEFAULT false,
  "pickup_enabled"                boolean                  NOT NULL DEFAULT true,
  "default_language"              text                     NOT NULL DEFAULT 'en'::text,
  "default_low_stock_threshold"   integer                  NOT NULL DEFAULT 3,
  "payment_qr_public_id"          text,
  "payment_qr_asset_id"           text,
  "updated_at"                    timestamp with time zone NOT NULL DEFAULT now(),
  "google_sheets_import_url"      text,
  "google_sheets_last_fetched_at" timestamp with time zone,
  "website_share_coupon_id"       uuid,
  "website_share_message_en"      text,
  "website_share_message_te"      text,
  CONSTRAINT "store_settings_default_language_check" CHECK ((default_language = ANY (ARRAY['en'::text, 'te'::text]))),
  CONSTRAINT "store_settings_default_low_stock_threshold_check" CHECK ((default_low_stock_threshold >= 0)),
  CONSTRAINT "store_settings_id_check" CHECK ((id = 1)),
  CONSTRAINT "store_settings_pkey" PRIMARY KEY (id),
  CONSTRAINT "store_settings_website_share_message_en_check" CHECK ((char_length(website_share_message_en) <= 240)),
  CONSTRAINT "store_settings_website_share_message_te_check" CHECK ((char_length(website_share_message_te) <= 240))
);

ALTER TABLE "public"."store_settings"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.adjust_stock (
  p_operation_id    uuid,
  p_variant_id      uuid,
  p_reason          public.stock_reason,
  p_quantity_change integer,
  p_notes           text                DEFAULT NULL::text
)
  RETURNS public.stock_movements
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_admin_id uuid;
  v_existing public.stock_movements;
  v_variant public.product_variants;
  v_product public.products;
  v_prev_qty integer;
  v_new_qty integer;
  v_movement public.stock_movements;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  v_admin_id := (select auth.uid());

  -- Lock variant row first in deterministic manner
  select *
  into v_variant
  from public.product_variants
  where id = p_variant_id
  for update;

  if not found then
    raise exception 'Variant not found' using errcode = 'P0002';
  end if;

  select *
  into v_product
  from public.products
  where id = v_variant.product_id;

  if v_product.type = 'combo' then
    raise exception 'Combo stock is derived from component variants; use sell_combo for combo sales' using errcode = '22000';
  end if;

  -- Idempotency check
  select *
  into v_existing
  from public.stock_movements
  where operation_id = p_operation_id
    and variant_id = p_variant_id;

  if found then
    if v_existing.reason <> p_reason or v_existing.quantity_change <> p_quantity_change then
      raise exception 'Idempotency conflict: operation_id already used with different payload' using errcode = '23505';
    end if;
    return v_existing;
  end if;

  if p_quantity_change = 0 then
    raise exception 'quantity_change cannot be zero' using errcode = '22000';
  end if;

  v_prev_qty := v_variant.stock_quantity;
  if v_prev_qty is null then
    if p_reason <> 'initial_stock' or p_quantity_change < 0 then
      raise exception 'Unknown stock must be initialized with initial_stock before deductions' using errcode = '22000';
    end if;
    v_new_qty := p_quantity_change;
  else
    v_new_qty := v_prev_qty + p_quantity_change;
  end if;

  if v_new_qty < 0 then
    raise exception 'Insufficient stock: available %, requested change %', coalesce(v_prev_qty, 0), p_quantity_change using errcode = '22000';
  end if;

  update public.product_variants
  set stock_quantity = v_new_qty
  where id = p_variant_id;

  insert into public.stock_movements (
    variant_id,
    operation_id,
    previous_quantity,
    quantity_change,
    new_quantity,
    reason,
    unit_sale_price,
    sale_amount,
    unit_purchase_cost,
    category_id_snapshot,
    notes,
    performed_by
  )
  values (
    p_variant_id,
    p_operation_id,
    v_prev_qty,
    p_quantity_change,
    v_new_qty,
    p_reason,
    case when p_reason = 'sold' then v_variant.selling_price else null end,
    case when p_reason = 'sold' then (abs(p_quantity_change)::bigint * v_variant.selling_price::bigint) else null end,
    v_variant.purchase_cost,
    v_product.category_id,
    p_notes,
    v_admin_id
  )
  returning * into v_movement;

  return v_movement;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."adjust_stock"(uuid, uuid, public.stock_reason, integer, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.check_product_publish()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if old.status = 'archived' then
    raise exception 'Restore the product to draft before publishing.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.product_variants where product_id = new.id and is_active) or exists (
    select 1 from public.product_variants where product_id = new.id and is_active
      and (selling_price is null or (new.type <> 'combo' and stock_quantity is null)
        or (new.requires_expiry and expiry_date is null))
  ) then
    raise exception 'Every active variant needs a price, verified stock and any required expiry date.' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.product_variants where product_id = new.id and is_active
    group by lower(btrim(name)) having count(*) > 1
  ) then
    raise exception 'Rename or remove duplicate variant names before publishing.' using errcode = '23514';
  end if;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."check_product_publish"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.check_variant_changes()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_product public.products%rowtype;
  v_check_name boolean := true;
begin
  select * into v_product from public.products where id = new.product_id for update;
  if tg_op = 'UPDATE' then
    v_check_name := not old.is_active or old.product_id <> new.product_id
      or lower(btrim(old.name)) <> lower(btrim(new.name));
    if old.is_active and not new.is_active then
      if exists (select 1 from public.combo_components where component_variant_id = old.id) then
        raise exception 'Remove this variant from its combos before removing it.' using errcode = '23514';
      end if;
      if v_product.status = 'published' and not exists (
        select 1 from public.product_variants
        where product_id = new.product_id and is_active and id <> new.id
      ) then
        raise exception 'Unpublish the product before removing its last active variant.' using errcode = '23514';
      end if;
    end if;
  end if;
  if new.is_active and v_check_name and exists (
    select 1 from public.product_variants
    where product_id = new.product_id and is_active and id <> new.id
      and lower(btrim(name)) = lower(btrim(new.name))
  ) then
    raise exception 'An active variant with this name already exists for this product.' using errcode = '23514';
  end if;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."check_variant_changes"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.create_admin_variant (
  p_product_id uuid,
  p_variant    jsonb
)
  RETURNS public.product_variants
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_product public.products%rowtype;
  v_is_default boolean := coalesce((p_variant->>'is_default')::boolean, false);
  v_is_active boolean := coalesce((p_variant->>'is_active')::boolean, true);
  v_stock_quantity integer := case
    when p_variant ? 'stock_quantity' and p_variant->>'stock_quantity' is not null
      then (p_variant->>'stock_quantity')::integer
    else null
  end;
  v_selling_price integer := case
    when p_variant ? 'selling_price' and p_variant->>'selling_price' is not null
      then (p_variant->>'selling_price')::integer
    else null
  end;
  v_expiry_date date := case
    when p_variant ? 'expiry_date' and nullif(btrim(p_variant->>'expiry_date'), '') is not null
      then (p_variant->>'expiry_date')::date
    else null
  end;
  v_inserted public.product_variants%rowtype;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;

  if v_product.status = 'published' and v_is_active and (
    v_selling_price is null
    or (v_product.type <> 'combo' and v_stock_quantity is null)
    or (v_product.requires_expiry and v_expiry_date is null)
  ) then
    raise exception 'Published variants need verified stock and any required expiry date.' using errcode = '23514';
  end if;

  if v_is_default and v_is_active then
    update public.product_variants
    set is_default = false
    where product_id = p_product_id
      and is_default = true;
  end if;

  insert into public.product_variants (
    product_id,
    sku,
    name,
    attributes,
    selling_price,
    purchase_cost,
    original_price,
    stock_quantity,
    selling_unit,
    units_per_pack,
    low_stock_threshold,
    expiry_date,
    is_default,
    is_active
  )
  values (
    p_product_id,
    p_variant->>'sku',
    p_variant->>'name',
    coalesce(p_variant->'attributes', '{}'::jsonb),
    v_selling_price,
    case when p_variant ? 'purchase_cost' and p_variant->>'purchase_cost' is not null
      then (p_variant->>'purchase_cost')::integer else null end,
    case when p_variant ? 'original_price' and p_variant->>'original_price' is not null
      then (p_variant->>'original_price')::integer else null end,
    v_stock_quantity,
    coalesce((p_variant->>'selling_unit')::public.selling_unit, 'piece'::public.selling_unit),
    coalesce((p_variant->>'units_per_pack')::integer, 1),
    coalesce((p_variant->>'low_stock_threshold')::integer, 5),
    v_expiry_date,
    v_is_default and v_is_active,
    v_is_active
  )
  returning * into v_inserted;

  return v_inserted;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."create_admin_variant"(uuid, jsonb) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.enforce_combo_component_types()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_combo_type public.product_type;
  v_component_type public.product_type;
begin
  select p.type into v_combo_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = new.combo_variant_id;

  if v_combo_type is distinct from 'combo' then
    raise exception 'Parent variant must belong to a combo product' using errcode = '22000';
  end if;

  select p.type into v_component_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = new.component_variant_id;

  if v_component_type is distinct from 'standard' then
    raise exception 'Nested combos are not allowed; component must be a standard product' using errcode = '22000';
  end if;

  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."enforce_combo_component_types"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.generate_product_sku (
  p_prefix text DEFAULT 'SLC'::text
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_clean_prefix text;
  v_candidate text;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  v_clean_prefix := upper(regexp_replace(coalesce(p_prefix, 'SLC'), '[^A-Za-z0-9]', '', 'g'));
  if length(v_clean_prefix) = 0 then
    v_clean_prefix := 'SLC';
  end if;

  v_candidate := left(v_clean_prefix, 6) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  return v_candidate;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."generate_product_sku"(text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.get_combo_stock (
  p_combo_variant_id uuid
)
  RETURNS integer
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select case
    when count(*) = 0 then 0
    when bool_or(
      pv.stock_quantity is null
      or pv.is_active = false
      or (p.requires_expiry and (pv.expiry_date is null or pv.expiry_date <= (now() at time zone 'Asia/Kolkata')::date))
    ) then 0
    else coalesce(min(floor(pv.stock_quantity::numeric / cc.quantity_required)::integer), 0)
  end
  from public.combo_components cc
  join public.product_variants pv on pv.id = cc.component_variant_id
  join public.products p on p.id = pv.product_id
  where cc.combo_variant_id = p_combo_variant_id;
$function$;

REVOKE ALL ON FUNCTION "public"."get_combo_stock"(uuid) FROM PUBLIC, "service_role";

CREATE OR REPLACE FUNCTION public.import_products (
  p_rows         jsonb,
  p_operation_id uuid,
  p_commit       boolean
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_admin uuid := auth.uid();
  v_row jsonb;
  v_product public.products%rowtype;
  v_product_next public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_variant_next public.product_variants%rowtype;
  v_category uuid;
  v_category_count integer;
  v_new_product boolean;
  v_changed boolean;
  v_new_stock integer;
  v_action text;
  v_message text;
  v_results jsonb := '[]'::jsonb;
  v_errors boolean := false;
  v_movements integer := 0;
  v_replay jsonb;
  v_hash text;
  v_published jsonb := '{}'::jsonb;
  v_check record;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;
  if p_operation_id is null or p_commit is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Invalid import request' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'Import must contain 1–500 rows' using errcode = '22023';
  end if;

  v_hash := encode(sha256(convert_to(p_rows::text, 'UTF8')), 'hex');
  if p_commit then
    perform pg_advisory_xact_lock(hashtextextended('public.import_products', 0));
    select new_values into v_replay
    from public.admin_audit_logs
    where admin_id = v_admin and id = p_operation_id and action = 'product_import';
    if found then
      if v_replay->>'hash' is distinct from v_hash then
        raise exception 'Operation ID already used for a different import' using errcode = '23505';
      end if;
      return v_replay->'result';
    end if;
  end if;

  -- Run the same constraints and matching logic for preview and commit.
  -- The outer subtransaction rolls back every write for preview or any invalid row.
  begin
    for v_row in
      select value from jsonb_array_elements(p_rows) with ordinality
      order by value->>'sku', ordinality
    loop
      if jsonb_array_length(coalesce(v_row->'errors', '[]'::jsonb)) > 0 then
        v_errors := true;
        v_results := v_results || jsonb_build_object(
          'rowNumber', (v_row->>'rowNumber')::integer, 'action', 'error', 'errors', v_row->'errors'
        );
        continue;
      end if;

      begin
        if coalesce(v_row->>'sku', '') !~ '^[A-Z0-9-]{2,40}$'
          or (v_row ? 'variant_sku' and v_row->>'variant_sku' !~ '^[A-Z0-9-]{2,40}$') then
          raise exception 'Invalid product or variant SKU.' using errcode = 'P0001';
        end if;
        select * into strict v_product from public.products
        where upper(sku) = v_row->>'sku' for update;
        v_new_product := false;
      exception
        when no_data_found then
          v_product := null;
          v_new_product := true;
        when too_many_rows then
          v_product := null;
          v_new_product := false;
      end;

      begin
        if v_product.id is null and not v_new_product then
          raise exception 'Product SKU matches more than one existing product.' using errcode = 'P0001';
        end if;
        v_category := v_product.category_id;
        if v_row ? 'category' then
          select count(*), (array_agg(id))[1] into v_category_count, v_category
          from public.categories where lower(btrim(name)) = lower(v_row->>'category');
          if v_category_count <> 1 then
            raise exception 'Category must match exactly one existing category name.' using errcode = 'P0001';
          end if;
        end if;

        v_product_next := jsonb_populate_record(v_product, v_row - 'sku' - 'status' - 'slug');
        v_product_next.category_id := v_category;
        v_changed := false;
        if v_new_product then
          if coalesce(length(v_product_next.name), 0) < 2 or v_category is null then
            raise exception 'New products require a name and category.' using errcode = 'P0001';
          end if;
          insert into public.products (
            sku, name, slug, category_id, brand, description, requires_expiry,
            is_featured, is_clearance, is_best_deal, status, created_by, updated_by
          ) values (
            v_row->>'sku', v_product_next.name, v_row->>'slug', v_category,
            v_product_next.brand, v_product_next.description,
            coalesce(v_product_next.requires_expiry, false), coalesce(v_product_next.is_featured, false),
            coalesce(v_product_next.is_clearance, false), coalesce(v_product_next.is_best_deal, false),
            'draft', v_admin, v_admin
          ) returning * into v_product;
        elsif v_product_next is distinct from v_product then
          update public.products set
            name = v_product_next.name, category_id = v_category,
            brand = v_product_next.brand, description = v_product_next.description,
            requires_expiry = v_product_next.requires_expiry, is_featured = v_product_next.is_featured,
            is_clearance = v_product_next.is_clearance, is_best_deal = v_product_next.is_best_deal,
            updated_by = v_admin
          where id = v_product.id returning * into v_product;
          v_changed := true;
        end if;

        if v_product.status = 'published' then
          v_published := v_published || jsonb_build_object(v_product.id::text, (v_row->>'rowNumber')::integer);
        end if;
        if not (v_row ? 'variant_sku') then
          v_results := v_results || jsonb_build_object(
            'rowNumber', (v_row->>'rowNumber')::integer,
            'action', case when v_new_product then 'create_draft' when v_changed then 'update' else 'skipped' end,
            'errors', '[]'::jsonb
          );
          continue;
        end if;

        v_variant := null;
        begin
          select * into strict v_variant from public.product_variants
          where upper(sku) = v_row->>'variant_sku' for update;
        exception
          when no_data_found then v_variant := null;
          when too_many_rows then
            raise exception 'Variant SKU matches more than one existing variant.' using errcode = 'P0001';
        end;

        if v_variant.id is not null and v_variant.product_id <> v_product.id then
          raise exception 'Variant SKU belongs to a different product.' using errcode = 'P0001';
        end if;
        if v_product.type = 'combo' and (v_row ? 'stock_quantity' or v_variant.id is null) then
          raise exception 'Combo variants and their stock must be managed on the product editor.' using errcode = 'P0001';
        end if;
        if v_row->>'selling_unit' = 'combo' and v_product.type <> 'combo' then
          raise exception 'A standard product cannot use the combo selling unit.' using errcode = 'P0001';
        end if;

        v_variant_next := jsonb_populate_record(v_variant, v_row - 'sku' - 'name' - 'import_image_filename');
        v_variant_next.name := coalesce(v_row->>'variant_name', v_variant.name, 'Standard');
        v_variant_next.import_image_filename := coalesce(v_row->>'image_filename', v_variant.import_image_filename);
        v_new_stock := v_variant_next.stock_quantity;
        v_variant_next.stock_quantity := v_variant.stock_quantity;

        if v_variant.id is null then
          insert into public.product_variants (
            product_id, sku, name, selling_unit, units_per_pack, purchase_cost,
            original_price, selling_price, low_stock_threshold, expiry_date, import_image_filename, is_default
          ) values (
            v_product.id, v_row->>'variant_sku', v_variant_next.name,
            coalesce(v_variant_next.selling_unit, 'piece'), coalesce(v_variant_next.units_per_pack, 1),
            v_variant_next.purchase_cost, v_variant_next.original_price, v_variant_next.selling_price,
            coalesce(v_variant_next.low_stock_threshold, 3), v_variant_next.expiry_date, v_variant_next.import_image_filename,
            not exists (select 1 from public.product_variants where product_id = v_product.id)
          ) returning * into v_variant;
          v_changed := true;
        elsif v_variant_next is distinct from v_variant then
          update public.product_variants set
            name = v_variant_next.name, selling_unit = v_variant_next.selling_unit,
            units_per_pack = v_variant_next.units_per_pack, purchase_cost = v_variant_next.purchase_cost,
            original_price = v_variant_next.original_price, selling_price = v_variant_next.selling_price,
            low_stock_threshold = v_variant_next.low_stock_threshold, expiry_date = v_variant_next.expiry_date,
            import_image_filename = v_variant_next.import_image_filename
          where id = v_variant.id returning * into v_variant;
          v_changed := true;
        end if;

        if v_new_stock is distinct from v_variant.stock_quantity then
          update public.product_variants set stock_quantity = v_new_stock where id = v_variant.id;
          insert into public.stock_movements (
            variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
            reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
          ) values (
            v_variant.id, p_operation_id, v_variant.stock_quantity,
            v_new_stock - coalesce(v_variant.stock_quantity, 0), v_new_stock,
            case when v_variant.stock_quantity is null then 'initial_stock'::public.stock_reason
                 else 'correction'::public.stock_reason end,
            v_variant.purchase_cost, v_product.category_id, 'Bulk product import', v_admin
          );
          v_movements := v_movements + 1;
          v_changed := true;
        end if;

        v_action := case when v_new_product then 'create_draft'
                         when v_changed then 'update' else 'skipped' end;
        v_results := v_results || jsonb_build_object(
          'rowNumber', (v_row->>'rowNumber')::integer, 'action', v_action, 'errors', '[]'::jsonb
        );
      exception
        when raise_exception or data_exception or integrity_constraint_violation then
          v_errors := true;
          v_message := case
            when sqlstate = 'P0001' then sqlerrm
            when sqlstate = '23505' then 'Conflicting SKU, slug or stock operation.'
            else 'This row violates a product, variant or stock constraint.'
          end;
          v_results := v_results || jsonb_build_object(
            'rowNumber', (v_row->>'rowNumber')::integer, 'action', 'error',
            'errors', jsonb_build_array(v_message)
          );
      end;
    end loop;

    for v_check in
      select p.id, touched.value::integer as row_number
      from jsonb_each_text(v_published) touched
      join public.products p on p.id = touched.key::uuid
      where exists (
        select 1 from public.product_variants v
        where v.product_id = p.id and v.is_active and (
          v.selling_price is null or (p.type <> 'combo' and v.stock_quantity is null)
          or (p.requires_expiry and v.expiry_date is null)
        )
      )
    loop
      v_errors := true;
      v_results := v_results || jsonb_build_object(
        'rowNumber', v_check.row_number, 'action', 'error',
        'errors', jsonb_build_array('Published products require verified price, stock and applicable expiry for every active variant.')
      );
    end loop;

    if not p_commit or v_errors then
      raise exception 'Rollback preview or invalid import' using errcode = 'P9001';
    end if;
    v_replay := jsonb_build_object('committed', true, 'stockMovementsRecorded', v_movements, 'rows', v_results);
    insert into public.admin_audit_logs (id, admin_id, action, entity_type, entity_id, new_values)
    values (p_operation_id, v_admin, 'product_import', 'products', p_operation_id::text,
      jsonb_build_object('hash', v_hash, 'result', v_replay));
    return v_replay;
  exception
    when sqlstate 'P9001' then
      return jsonb_build_object(
        'committed', false, 'stockMovementsRecorded', case when v_errors then 0 else v_movements end,
        'rows', v_results
      );
  end;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."import_products"(jsonb, uuid, boolean) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.id = (select auth.uid())
      and ap.is_active = true
  );
$function$;

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.register_product_image (
  p_product_id           uuid,
  p_session_id           uuid,
  p_variant_id           uuid,
  p_cloudinary_public_id text,
  p_asset_id             text,
  p_secure_url           text,
  p_alt_text             text,
  p_width                integer,
  p_height               integer,
  p_file_size_bytes      integer,
  p_format               text,
  p_replace_image_id     uuid    DEFAULT NULL::uuid
)
  RETURNS public.product_images
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_existing public.product_images;
  v_old_image public.product_images;
  v_count integer;
  v_next_order integer;
  v_has_primary boolean;
  v_inserted public.product_images;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  -- Lock parent product row to serialize concurrent image attachments
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  -- Idempotent finalize retry: return existing image if same product + public_id
  select *
  into v_existing
  from public.product_images
  where cloudinary_public_id = p_cloudinary_public_id
  limit 1;

  if found then
    if v_existing.product_id <> p_product_id then
      raise exception 'Image public_id already belongs to another product' using errcode = '23505';
    end if;
    return v_existing;
  end if;

  if p_replace_image_id is not null then
    select *
    into v_old_image
    from public.product_images
    where id = p_replace_image_id
      and product_id = p_product_id
    for update;

    if not found then
      raise exception 'Image to replace not found' using errcode = 'P0002';
    end if;

    delete from public.product_images where id = v_old_image.id;

    insert into public.image_cleanup_jobs (public_id, asset_id, delivery_type, status)
    values (v_old_image.cloudinary_public_id, v_old_image.asset_id, 'upload', 'pending');

    insert into public.product_images (
      product_id, variant_id, cloudinary_public_id, asset_id, secure_url,
      alt_text, width, height, file_size_bytes, format, display_order, is_primary
    )
    values (
      p_product_id, coalesce(p_variant_id, v_old_image.variant_id),
      p_cloudinary_public_id, p_asset_id, p_secure_url,
      coalesce(p_alt_text, v_old_image.alt_text), p_width, p_height,
      p_file_size_bytes, p_format, v_old_image.display_order, v_old_image.is_primary
    )
    returning * into v_inserted;
  else
    select count(*), coalesce(max(display_order) + 1, 0), coalesce(bool_or(is_primary), false)
    into v_count, v_next_order, v_has_primary
    from public.product_images
    where product_id = p_product_id;

    if v_count >= 4 then
      raise exception 'Maximum of 4 images allowed per product' using errcode = '22000';
    end if;

    insert into public.product_images (
      product_id, variant_id, cloudinary_public_id, asset_id, secure_url,
      alt_text, width, height, file_size_bytes, format, display_order, is_primary
    )
    values (
      p_product_id, p_variant_id, p_cloudinary_public_id, p_asset_id, p_secure_url,
      p_alt_text, p_width, p_height, p_file_size_bytes, p_format,
      v_next_order, (not v_has_primary)
    )
    returning * into v_inserted;
  end if;

  update public.image_upload_sessions
  set status = 'completed'
  where id = p_session_id;

  return v_inserted;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."register_product_image"(uuid, uuid, uuid, text, text, text, text, integer, integer, integer, text, uuid) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.replace_combo_components (
  p_combo_variant_id uuid,
  p_components       jsonb
)
  RETURNS SETOF public.combo_components
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_combo_type public.product_type;
  v_item jsonb;
  v_component_id uuid;
  v_quantity integer;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_components) <> 'array' or jsonb_array_length(p_components) = 0 then
    raise exception 'Combo must contain at least one component.' using errcode = '22023';
  end if;

  select p.type
  into v_combo_type
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.id = p_combo_variant_id
  for update of pv;

  if not found then
    raise exception 'Combo variant not found.' using errcode = 'P0002';
  end if;

  if v_combo_type <> 'combo' then
    raise exception 'Variant is not a combo product.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_components)
  loop
    v_component_id := (v_item->>'component_variant_id')::uuid;
    v_quantity := (v_item->>'quantity_required')::integer;
    if v_component_id = p_combo_variant_id then
      raise exception 'A combo cannot reference itself.' using errcode = '22023';
    end if;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Component quantity_required must be positive.' using errcode = '22023';
    end if;
  end loop;

  delete from public.combo_components
  where combo_variant_id = p_combo_variant_id;

  return query
  insert into public.combo_components (combo_variant_id, component_variant_id, quantity_required)
  select
    p_combo_variant_id,
    (elem->>'component_variant_id')::uuid,
    (elem->>'quantity_required')::integer
  from jsonb_array_elements(p_components) as elem
  returning *;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."replace_combo_components"(uuid, jsonb) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.save_admin_coupon (
  p_id         uuid,
  p_patch      jsonb,
  p_products   uuid[] DEFAULT NULL::uuid[],
  p_categories uuid[] DEFAULT NULL::uuid[]
)
  RETURNS public.coupons
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  previous public.coupons;
  v_coupon public.coupons;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_id is not null then
    select * into previous from public.coupons where id = p_id for update;
    if not found then raise exception 'Coupon not found' using errcode = 'P0002'; end if;
  end if;
  v_coupon := pg_catalog.jsonb_populate_record(previous, p_patch);
  if p_id is null then
    insert into public.coupons (code, name, description, type, value, minimum_cart_value,
      maximum_discount, applies_to_all, starts_at, ends_at, is_active, is_public, created_by)
    values (v_coupon.code, v_coupon.name, v_coupon.description, v_coupon.type, v_coupon.value, v_coupon.minimum_cart_value,
      v_coupon.maximum_discount, v_coupon.applies_to_all, v_coupon.starts_at, v_coupon.ends_at, v_coupon.is_active,
      v_coupon.is_public, auth.uid()) returning * into v_coupon;
  else
    update public.coupons set code = v_coupon.code, name = v_coupon.name, description = v_coupon.description,
      type = v_coupon.type, value = v_coupon.value, minimum_cart_value = v_coupon.minimum_cart_value,
      maximum_discount = v_coupon.maximum_discount, applies_to_all = v_coupon.applies_to_all,
      starts_at = v_coupon.starts_at, ends_at = v_coupon.ends_at, is_active = v_coupon.is_active, is_public = v_coupon.is_public
    where id = p_id returning * into v_coupon;
  end if;
  if p_products is not null or p_categories is not null or v_coupon.applies_to_all then
    delete from public.coupon_targets where coupon_id = v_coupon.id;
    if not v_coupon.applies_to_all then
      insert into public.coupon_targets (coupon_id, product_id)
        select distinct v_coupon.id, target from pg_catalog.unnest(p_products) as target;
      insert into public.coupon_targets (coupon_id, category_id)
        select distinct v_coupon.id, target from pg_catalog.unnest(p_categories) as target;
    end if;
  end if;
  if not v_coupon.applies_to_all and not exists (select 1 from public.coupon_targets where coupon_id = v_coupon.id) then
    raise exception 'Select at least one eligible product or category' using errcode = '23514';
  end if;
  return v_coupon;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."save_admin_coupon"(uuid, jsonb, uuid[], uuid[]) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.sell_combo (
  p_operation_id     uuid,
  p_combo_variant_id uuid,
  p_quantity         integer,
  p_notes            text    DEFAULT NULL::text
)
  RETURNS SETOF public.stock_movements
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_admin_id uuid;
  v_combo_variant public.product_variants;
  v_combo_product public.products;
  v_component record;
  v_existing public.stock_movements;
  v_deduct integer;
  v_new_qty integer;
  v_movement public.stock_movements;
  v_has_components boolean := false;
  v_today_ist date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: active admin required' using errcode = '42501';
  end if;

  if p_quantity <= 0 then
    raise exception 'Combo sale quantity must be positive' using errcode = '22000';
  end if;

  v_admin_id := (select auth.uid());

  select * into v_combo_variant
  from public.product_variants
  where id = p_combo_variant_id;

  if not found then
    raise exception 'Combo variant not found' using errcode = 'P0002';
  end if;

  select * into v_combo_product
  from public.products
  where id = v_combo_variant.product_id;

  if v_combo_product.type <> 'combo' then
    raise exception 'Variant is not a combo product' using errcode = '22000';
  end if;

  -- Lock all component variant rows in deterministic UUID order to prevent deadlocks
  for v_component in
    select
      cc.component_variant_id,
      cc.quantity_required,
      pv.stock_quantity,
      pv.purchase_cost,
      pv.is_active,
      pv.expiry_date,
      pv.name as variant_name,
      p.category_id,
      p.requires_expiry
    from public.combo_components cc
    join public.product_variants pv on pv.id = cc.component_variant_id
    join public.products p on p.id = pv.product_id
    where cc.combo_variant_id = p_combo_variant_id
    order by cc.component_variant_id asc
    for update of pv
  loop
    v_has_components := true;
    v_deduct := v_component.quantity_required * p_quantity;

    -- Check idempotency
    select * into v_existing
    from public.stock_movements
    where operation_id = p_operation_id
      and variant_id = v_component.component_variant_id;

    if found then
      if v_existing.reason <> 'sold'
        or v_existing.quantity_change <> (-v_deduct)
        or v_existing.combo_variant_id is distinct from p_combo_variant_id then
        raise exception 'Idempotency conflict on combo sale' using errcode = '23505';
      end if;
      return next v_existing;
      continue;
    end if;

    if not v_component.is_active then
      raise exception 'Component "%" is inactive', v_component.variant_name using errcode = '22000';
    end if;

    if v_component.requires_expiry and (v_component.expiry_date is null or v_component.expiry_date <= v_today_ist) then
      raise exception 'Component "%" has expired', v_component.variant_name using errcode = '22000';
    end if;

    if v_component.stock_quantity is null or v_component.stock_quantity < v_deduct then
      raise exception 'Insufficient component stock for "%" (available: %, required: %)',
        v_component.variant_name, coalesce(v_component.stock_quantity, 0), v_deduct
        using errcode = '22000';
    end if;

    v_new_qty := v_component.stock_quantity - v_deduct;

    update public.product_variants
    set stock_quantity = v_new_qty
    where id = v_component.component_variant_id;

    insert into public.stock_movements (
      variant_id,
      operation_id,
      previous_quantity,
      quantity_change,
      new_quantity,
      reason,
      unit_sale_price,
      sale_amount,
      unit_purchase_cost,
      category_id_snapshot,
      combo_variant_id,
      notes,
      performed_by
    )
    values (
      v_component.component_variant_id,
      p_operation_id,
      v_component.stock_quantity,
      -v_deduct,
      v_new_qty,
      'sold',
      null,
      null,
      v_component.purchase_cost,
      v_component.category_id,
      p_combo_variant_id,
      p_notes,
      v_admin_id
    )
    returning * into v_movement;

    return next v_movement;
  end loop;

  if not v_has_components then
    raise exception 'Combo has no components configured' using errcode = '22000';
  end if;

  return;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."sell_combo"(uuid, uuid, integer, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.set_admin_payment_qr (
  p_session_id uuid,
  p_public_id  text,
  p_asset_id   text
)
  RETURNS public.store_settings
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_admin uuid := (select auth.uid());
  v_old public.store_settings;
  v_saved public.store_settings;
  v_session public.image_upload_sessions;
begin
  if v_admin is null or not (select public.is_admin()) then
    raise exception 'Active admin access required' using errcode = '42501';
  end if;

  select * into strict v_old from public.store_settings where id = 1 for update;

  if p_session_id is not null then
    select * into v_session
    from public.image_upload_sessions
    where id = p_session_id and admin_id = v_admin and purpose = 'payment_qr'
    for update;
    if not found or p_public_id is distinct from v_session.expected_public_id
      or nullif(btrim(p_asset_id), '') is null then
      raise exception 'Invalid QR upload session' using errcode = '22023';
    end if;
    if v_session.status = 'completed' and v_old.payment_qr_public_id = p_public_id
      and v_old.payment_qr_asset_id = p_asset_id then
      return v_old;
    end if;
    if v_session.status <> 'pending' or v_session.expires_at <= now() then
      raise exception 'QR upload session expired or already used' using errcode = '22023';
    end if;
  elsif p_public_id is not null or p_asset_id is not null then
    raise exception 'QR replacement requires an upload session' using errcode = '22023';
  elsif v_old.payment_qr_public_id is null and v_old.payment_qr_asset_id is null then
    return v_old;
  end if;

  update public.store_settings
  set payment_qr_public_id = p_public_id, payment_qr_asset_id = p_asset_id
  where id = 1 returning * into v_saved;

  if p_session_id is not null then
    update public.image_upload_sessions set status = 'completed' where id = p_session_id;
  end if;

  if v_old.payment_qr_public_id is not null
    and v_old.payment_qr_public_id is distinct from p_public_id then
    insert into public.image_cleanup_jobs (public_id, asset_id, delivery_type)
    values (v_old.payment_qr_public_id, v_old.payment_qr_asset_id, 'authenticated');
  end if;

  insert into public.admin_audit_logs (admin_id, action, entity_type, entity_id, previous_values, new_values)
  values (v_admin, case when p_session_id is null then 'remove_payment_qr' else 'replace_payment_qr' end,
    'store_settings', '1', jsonb_build_object('payment_qr_public_id', v_old.payment_qr_public_id),
    jsonb_build_object('payment_qr_public_id', p_public_id));

  return v_saved;
end
$function$;

REVOKE ALL ON FUNCTION "public"."set_admin_payment_qr"(uuid, text, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.set_counted_stock (
  p_operation_id      uuid,
  p_variant_id        uuid,
  p_expected_quantity integer,
  p_quantity          integer,
  p_notes             text    DEFAULT NULL::text
)
  RETURNS public.stock_movements
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_variant public.product_variants;
  v_product public.products;
  v_movement public.stock_movements;
  v_admin uuid := auth.uid();
  v_reason public.stock_reason := case when p_expected_quantity is null
    then 'initial_stock'::public.stock_reason else 'correction'::public.stock_reason end;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Active administrator required.' using errcode = '42501';
  end if;
  if p_operation_id is null or p_quantity is null or p_quantity < 0
     or p_expected_quantity < 0 or length(p_notes) > 500 then
    raise exception 'Enter a valid counted quantity and notes.' using errcode = '22000';
  end if;

  select * into v_variant from public.product_variants
  where id = p_variant_id for update;
  if not found then
    raise exception 'Variant not found.' using errcode = 'P0002';
  end if;
  select * into v_movement from public.stock_movements
  where operation_id = p_operation_id and variant_id = p_variant_id;
  if found then
    if v_movement.reason <> v_reason or v_movement.new_quantity <> p_quantity
       or v_movement.previous_quantity is distinct from p_expected_quantity
       or v_movement.notes is distinct from p_notes or v_movement.performed_by is distinct from v_admin then
      raise exception 'This operation was already used for a different adjustment.' using errcode = '23505';
    end if;
    return v_movement;
  end if;

  select * into v_product from public.products where id = v_variant.product_id;
  if not v_variant.is_active or v_product.status = 'archived' then
    raise exception 'This variant is no longer available.' using errcode = 'P0002';
  end if;
  if v_product.type = 'combo' then
    raise exception 'Adjust stock on the individual products in this combo.' using errcode = '22000';
  end if;
  if v_variant.stock_quantity is distinct from p_expected_quantity then
    raise exception 'Stock changed since you opened this item. Reopen it to review the current quantity.' using errcode = '40001';
  end if;
  if p_quantity = p_expected_quantity then
    raise exception 'Enter a quantity different from the current stock.' using errcode = '22000';
  end if;

  update public.product_variants set stock_quantity = p_quantity where id = p_variant_id;
  insert into public.stock_movements (
    variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
    reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
  ) values (
    p_variant_id, p_operation_id, p_expected_quantity, p_quantity - coalesce(p_expected_quantity, 0),
    p_quantity, v_reason, v_variant.purchase_cost, v_product.category_id, p_notes, v_admin
  ) returning * into v_movement;
  return v_movement;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."set_counted_stock"(uuid, uuid, integer, integer, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.set_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.update_admin_variant (
  p_variant_id uuid,
  p_patch      jsonb
)
  RETURNS public.product_variants
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_current public.product_variants%rowtype;
  v_next public.product_variants%rowtype;
  v_product public.products%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;
  select p.* into v_product from public.products p join public.product_variants v on v.product_id = p.id
  where v.id = p_variant_id for update of p;
  select * into v_current from public.product_variants where id = p_variant_id for update;
  if not found then
    raise exception 'Variant not found.' using errcode = 'P0002';
  end if;
  v_next := jsonb_populate_record(v_current, p_patch);
  if v_next.stock_quantity is distinct from v_current.stock_quantity and
     (v_next.stock_quantity is null or v_product.type = 'combo') then
    raise exception 'Enter a verified stock quantity for a standard variant.' using errcode = '23514';
  end if;
  if v_next.is_active and v_product.status = 'published' and (
    v_next.selling_price is null or (v_product.type <> 'combo' and v_next.stock_quantity is null)
    or (v_product.requires_expiry and v_next.expiry_date is null)
  ) then
    raise exception 'Published variants need a price, verified stock and any required expiry date.' using errcode = '23514';
  end if;
  if v_next.is_default and not v_current.is_default then
    update public.product_variants set is_default = false
    where product_id = v_current.product_id and id <> v_current.id and is_default;
  end if;
  update public.product_variants set
    sku = v_next.sku, name = v_next.name, attributes = v_next.attributes,
    selling_price = v_next.selling_price, purchase_cost = v_next.purchase_cost,
    original_price = v_next.original_price, stock_quantity = v_next.stock_quantity,
    selling_unit = v_next.selling_unit, units_per_pack = v_next.units_per_pack,
    low_stock_threshold = v_next.low_stock_threshold, expiry_date = v_next.expiry_date,
    is_default = v_next.is_active and v_next.is_default, is_active = v_next.is_active
  where id = p_variant_id returning * into v_next;
  if v_next.stock_quantity is distinct from v_current.stock_quantity then
    insert into public.stock_movements (
      variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
      reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
    ) values (
      v_next.id, gen_random_uuid(), v_current.stock_quantity,
      v_next.stock_quantity - coalesce(v_current.stock_quantity, 0), v_next.stock_quantity,
      case when v_current.stock_quantity is null then 'initial_stock'::public.stock_reason
           else 'correction'::public.stock_reason end,
      v_next.purchase_cost, v_product.category_id, 'Product variant editor', auth.uid()
    );
  end if;
  return v_next;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."update_admin_variant"(uuid, jsonb) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.update_product_image (
  p_image_id uuid,
  p_patch    jsonb
)
  RETURNS public.product_images
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_current public.product_images%rowtype;
  v_updated public.product_images%rowtype;
  v_is_primary boolean;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Active administrator required' using errcode = '42501';
  end if;

  select * into v_current
  from public.product_images
  where id = p_image_id
  for update;

  if not found then
    raise exception 'Image not found.' using errcode = 'P0002';
  end if;

  perform 1
  from public.products
  where id = v_current.product_id
  for update;

  v_is_primary := case
    when p_patch ? 'is_primary' and p_patch->>'is_primary' is not null
      then (p_patch->>'is_primary')::boolean
    else v_current.is_primary
  end;

  if v_is_primary and not v_current.is_primary then
    update public.product_images
    set is_primary = false
    where product_id = v_current.product_id
      and id <> p_image_id
      and is_primary = true;
  end if;

  update public.product_images
  set
    is_primary = v_is_primary,
    variant_id = case
      when p_patch ? 'variant_id' then nullif(p_patch->>'variant_id', '')::uuid
      else v_current.variant_id
    end,
    alt_text = case
      when p_patch ? 'alt_text' then p_patch->>'alt_text'
      else v_current.alt_text
    end
  where id = p_image_id
  returning * into v_updated;

  return v_updated;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."update_product_image"(uuid, jsonb) FROM PUBLIC, "anon", "service_role";

ALTER TABLE "public"."admin_profiles"
  ADD CONSTRAINT "admin_profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."admin_audit_logs"
  ADD CONSTRAINT "admin_audit_logs_admin_id_fkey" FOREIGN KEY (admin_id) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."coupon_targets"
  ADD CONSTRAINT "coupon_targets_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "chk_coupons_percentage" CHECK (((type <> 'percentage'::public.discount_type) OR (value <= 100)));

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "chk_coupons_window" CHECK ((ends_at > starts_at));

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "coupons_created_by_fkey" FOREIGN KEY (created_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "coupons_maximum_discount_check" CHECK ((maximum_discount > 0));

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "coupons_minimum_cart_value_check" CHECK ((minimum_cart_value >= 0));

ALTER TABLE "public"."announcements"
  ADD CONSTRAINT "announcements_coupon_id_fkey" FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE SET NULL;

ALTER TABLE "public"."coupon_targets"
  ADD CONSTRAINT "coupon_targets_coupon_id_fkey" FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE CASCADE;

ALTER TABLE "public"."coupons"
  ADD CONSTRAINT "coupons_value_check" CHECK ((value > 0));

ALTER TABLE "public"."discount_campaigns"
  ADD CONSTRAINT "chk_discount_campaigns_percentage" CHECK (((type <> 'percentage'::public.discount_type) OR (value <= 100)));

ALTER TABLE "public"."discount_campaigns"
  ADD CONSTRAINT "chk_discount_campaigns_window" CHECK ((ends_at > starts_at));

ALTER TABLE "public"."discount_campaigns"
  ADD CONSTRAINT "discount_campaigns_created_by_fkey" FOREIGN KEY (created_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."discount_campaigns"
  ADD CONSTRAINT "discount_campaigns_value_check" CHECK ((value > 0));

ALTER TABLE "public"."discount_targets"
  ADD CONSTRAINT "discount_targets_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;

ALTER TABLE "public"."discount_targets"
  ADD CONSTRAINT "discount_targets_discount_id_fkey" FOREIGN KEY (discount_id) REFERENCES public.discount_campaigns(id) ON DELETE CASCADE;

ALTER TABLE "public"."image_cleanup_jobs"
  ADD CONSTRAINT "image_cleanup_jobs_attempts_check" CHECK ((attempts >= 0));

ALTER TABLE "public"."image_upload_sessions"
  ADD CONSTRAINT "image_upload_sessions_admin_id_fkey" FOREIGN KEY (admin_id) REFERENCES public.admin_profiles(id) ON DELETE RESTRICT;

ALTER TABLE "public"."product_variants"
  ADD CONSTRAINT "product_variants_import_image_filename_check" CHECK (((char_length(import_image_filename) >= 1) AND (char_length(import_image_filename) <= 255)));

ALTER TABLE "public"."product_variants"
  ADD CONSTRAINT "product_variants_low_stock_threshold_check" CHECK ((low_stock_threshold >= 0));

ALTER TABLE "public"."combo_components"
  ADD CONSTRAINT "combo_components_combo_variant_id_fkey" FOREIGN KEY (combo_variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

ALTER TABLE "public"."combo_components"
  ADD CONSTRAINT "combo_components_component_variant_id_fkey" FOREIGN KEY (component_variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT;

ALTER TABLE "public"."product_images"
  ADD CONSTRAINT "product_images_variant_id_fkey" FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE "public"."product_price_comparisons"
  ADD CONSTRAINT "product_price_comparisons_variant_id_fkey" FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE "public"."product_variants"
  ADD CONSTRAINT "product_variants_units_per_pack_check" CHECK ((units_per_pack > 0));

ALTER TABLE "public"."products"
  ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

ALTER TABLE "public"."products"
  ADD CONSTRAINT "products_created_by_fkey" FOREIGN KEY (created_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."coupon_targets"
  ADD CONSTRAINT "coupon_targets_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."discount_targets"
  ADD CONSTRAINT "discount_targets_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."image_upload_sessions"
  ADD CONSTRAINT "image_upload_sessions_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."product_images"
  ADD CONSTRAINT "product_images_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."product_price_comparisons"
  ADD CONSTRAINT "product_price_comparisons_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."product_variants"
  ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE "public"."products"
  ADD CONSTRAINT "products_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."revenue_entries"
  ADD CONSTRAINT "revenue_entries_category_id_fkey" FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE "public"."revenue_entries"
  ADD CONSTRAINT "revenue_entries_recorded_by_fkey" FOREIGN KEY (recorded_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."revenue_entries"
  ADD CONSTRAINT "revenue_entries_voided_by_fkey" FOREIGN KEY (voided_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_category_id_snapshot_fkey" FOREIGN KEY (category_id_snapshot) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_combo_variant_id_fkey" FOREIGN KEY (combo_variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_performed_by_fkey" FOREIGN KEY (performed_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_sale_amount_check" CHECK (((sale_amount IS NULL) OR (sale_amount >= 0)));

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_unit_purchase_cost_check" CHECK (((unit_purchase_cost IS NULL) OR (unit_purchase_cost >= 0)));

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_unit_sale_price_check" CHECK (((unit_sale_price IS NULL) OR (unit_sale_price >= 0)));

ALTER TABLE "public"."stock_movements"
  ADD CONSTRAINT "stock_movements_variant_id_fkey" FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT;

ALTER TABLE "public"."store_settings"
  ADD CONSTRAINT "store_settings_website_share_coupon_id_fkey" FOREIGN KEY (website_share_coupon_id) REFERENCES public.coupons(id) ON DELETE SET NULL;

CREATE VIEW "public"."public_product_variants" WITH (security_invoker=true) AS  SELECT pv.id,
    pv.product_id,
    pv.sku,
    pv.name,
    pv.attributes,
    pv.selling_price,
    pv.original_price,
    pv.stock_quantity,
    pv.selling_unit,
    pv.units_per_pack,
    pv.low_stock_threshold,
    pv.expiry_date,
    pv.is_default,
    pv.is_active
   FROM (public.product_variants pv
     JOIN public.products p ON ((p.id = pv.product_id)))
  WHERE ((p.status = 'published'::public.product_status) AND (pv.is_active = true));

CREATE VIEW "public"."public_store_settings" WITH (security_invoker=true) AS  SELECT store_name,
    address,
    contact_number,
    whatsapp_number,
    opening_hours,
    ordering_enabled,
    home_delivery_enabled,
    pickup_enabled,
    default_language
   FROM public.store_settings
  WHERE (id = 1);

CREATE VIEW "public"."public_website_share_offer" WITH (security_barrier=true) AS  SELECT c.code,
    c.type,
    c.value,
    c.minimum_cart_value,
    c.maximum_discount,
    c.applies_to_all,
    c.ends_at,
    s.website_share_message_en AS message_en,
    s.website_share_message_te AS message_te
   FROM (public.store_settings s
     JOIN public.coupons c ON ((c.id = s.website_share_coupon_id)))
  WHERE ((s.id = 1) AND c.is_public AND c.is_active AND (c.starts_at <= now()) AND (c.ends_at > now()) AND (c.applies_to_all OR (EXISTS ( SELECT 1
           FROM public.coupon_targets t
          WHERE (t.coupon_id = c.id)))));

CREATE INDEX announcements_coupon_idx ON public.announcements USING btree (coupon_id)
  WHERE (coupon_id IS NOT NULL);

CREATE INDEX announcements_schedule_idx ON public.announcements USING btree (starts_at DESC, id)
  WHERE is_active;

CREATE INDEX idx_admin_audit_logs_created ON public.admin_audit_logs USING btree (created_at DESC);

CREATE INDEX idx_admin_audit_logs_entity ON public.admin_audit_logs USING btree (entity_type, entity_id);

CREATE INDEX idx_categories_active_order ON public.categories USING btree (is_active, display_order);

CREATE INDEX idx_categories_import_name ON public.categories USING btree (lower(btrim(name)));

CREATE INDEX idx_combo_components_component_variant ON public.combo_components USING btree (component_variant_id);

CREATE INDEX idx_comparisons_product_active ON public.product_price_comparisons USING btree (product_id, is_active);

CREATE INDEX idx_coupon_targets_category_id ON public.coupon_targets USING btree (category_id)
  WHERE (category_id IS NOT NULL);

CREATE INDEX idx_coupon_targets_coupon_id ON public.coupon_targets USING btree (coupon_id);

CREATE INDEX idx_coupon_targets_product_id ON public.coupon_targets USING btree (product_id)
  WHERE (product_id IS NOT NULL);

CREATE INDEX idx_coupons_active_window ON public.coupons USING btree (is_active, starts_at, ends_at);

CREATE INDEX idx_delivery_zones_active_order ON public.delivery_zones USING btree (is_active, display_order);

CREATE INDEX idx_discount_campaigns_active_window ON public.discount_campaigns USING btree (is_active, starts_at, ends_at);

CREATE INDEX idx_discount_targets_category_id ON public.discount_targets USING btree (category_id)
  WHERE (category_id IS NOT NULL);

CREATE INDEX idx_discount_targets_discount_id ON public.discount_targets USING btree (discount_id);

CREATE INDEX idx_discount_targets_product_id ON public.discount_targets USING btree (product_id)
  WHERE (product_id IS NOT NULL);

CREATE INDEX idx_image_cleanup_jobs_pending ON public.image_cleanup_jobs USING btree (status, next_retry_at);

CREATE INDEX idx_image_upload_sessions_admin ON public.image_upload_sessions USING btree (admin_id, status);

CREATE INDEX idx_product_images_product_order ON public.product_images USING btree (product_id, display_order);

CREATE INDEX idx_product_images_variant_id ON public.product_images USING btree (variant_id)
  WHERE (variant_id IS NOT NULL);

CREATE INDEX idx_product_variants_active_name ON public.product_variants USING btree (product_id, lower(btrim(name)))
  WHERE is_active;

CREATE INDEX idx_product_variants_active_stock ON public.product_variants USING btree (is_active, stock_quantity);

CREATE INDEX idx_product_variants_import_sku ON public.product_variants USING btree (upper(sku));

CREATE INDEX idx_product_variants_product_id ON public.product_variants USING btree (product_id);

CREATE INDEX idx_products_category_id ON public.products USING btree (category_id);

CREATE INDEX idx_products_featured ON public.products USING btree (is_featured)
  WHERE (status = 'published'::public.product_status);

CREATE INDEX idx_products_import_sku ON public.products USING btree (upper(sku));

CREATE INDEX idx_products_status_published ON public.products USING btree (status, published_at DESC);

CREATE INDEX idx_revenue_entries_category_id ON public.revenue_entries USING btree (category_id)
  WHERE (category_id IS NOT NULL);

CREATE INDEX idx_revenue_entries_date ON public.revenue_entries USING btree (entry_date DESC)
  WHERE (voided_at IS NULL);

CREATE INDEX idx_stock_movements_reason_created ON public.stock_movements USING btree (reason, created_at DESC);

CREATE INDEX idx_stock_movements_variant_created ON public.stock_movements USING btree (variant_id, created_at DESC);

CREATE UNIQUE INDEX uq_product_images_primary_per_product ON public.product_images USING btree (product_id)
  WHERE (is_primary = true);

CREATE UNIQUE INDEX uq_product_variants_default_per_product ON public.product_variants USING btree (product_id)
  WHERE (is_default = true);

CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_combo_components_enforce_types
  BEFORE INSERT OR UPDATE ON public.combo_components
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_combo_component_types();

CREATE TRIGGER trg_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_delivery_zones_updated_at
  BEFORE UPDATE ON public.delivery_zones
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_discount_campaigns_updated_at
  BEFORE UPDATE ON public.discount_campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_image_cleanup_jobs_updated_at
  BEFORE UPDATE ON public.image_cleanup_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_product_images_updated_at
  BEFORE UPDATE ON public.product_images
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_product_price_comparisons_updated_at
  BEFORE UPDATE ON public.product_price_comparisons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_check_variant_changes
  BEFORE INSERT OR UPDATE OF name, product_id, is_active ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.check_variant_changes();

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_check_product_publish
  BEFORE UPDATE OF status ON public.products
  FOR EACH ROW
  WHEN (((new.status = 'published'::public.product_status) AND (old.status IS DISTINCT FROM new.status)))
  EXECUTE FUNCTION public.check_product_publish();

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "admin_audit_logs_admin_insert" ON "public"."admin_audit_logs"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (public.is_admin());

CREATE POLICY "admin_audit_logs_admin_select" ON "public"."admin_audit_logs"
  FOR SELECT
  TO "authenticated"
  USING (public.is_admin());

CREATE POLICY "admin_profiles_select_own" ON "public"."admin_profiles"
  FOR SELECT
  TO "authenticated"
  USING (((( SELECT auth.uid() AS uid) = id) AND (is_active = true)));

CREATE POLICY "announcements_admin" ON "public"."announcements"
  FOR ALL
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin))
  WITH CHECK (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "announcements_public" ON "public"."announcements"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_active AND (starts_at <= now()) AND ((ends_at IS NULL) OR (ends_at > now()))));

CREATE POLICY "categories_admin_all" ON "public"."categories"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_public_select" ON "public"."categories"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_active = true));

CREATE POLICY "combo_components_admin_all" ON "public"."combo_components"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "combo_components_public_select" ON "public"."combo_components"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM (public.product_variants pv
     JOIN public.products p ON ((p.id = pv.product_id)))
  WHERE ((pv.id = combo_components.combo_variant_id) AND (p.status = 'published'::public.product_status)))));

CREATE POLICY "coupon_targets_admin_all" ON "public"."coupon_targets"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "coupon_targets_public_select" ON "public"."coupon_targets"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.coupons c
  WHERE ((c.id = coupon_targets.coupon_id) AND (c.is_active = true) AND (c.is_public = true) AND ((now() >= c.starts_at) AND (now() <= c.ends_at))))));

CREATE POLICY "coupons_admin_all" ON "public"."coupons"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "coupons_public_select" ON "public"."coupons"
  FOR SELECT
  TO "anon", "authenticated"
  USING (((is_active = true) AND (is_public = true) AND ((now() >= starts_at) AND (now() <= ends_at))));

CREATE POLICY "delivery_zones_admin_all" ON "public"."delivery_zones"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "delivery_zones_public_select" ON "public"."delivery_zones"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_active = true));

CREATE POLICY "discount_campaigns_admin_all" ON "public"."discount_campaigns"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "discount_campaigns_public_select" ON "public"."discount_campaigns"
  FOR SELECT
  TO "anon", "authenticated"
  USING (((is_active = true) AND ((now() >= starts_at) AND (now() <= ends_at))));

CREATE POLICY "discount_targets_admin_all" ON "public"."discount_targets"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "discount_targets_public_select" ON "public"."discount_targets"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.discount_campaigns dc
  WHERE ((dc.id = discount_targets.discount_id) AND (dc.is_active = true) AND ((now() >= dc.starts_at) AND (now() <= dc.ends_at))))));

CREATE POLICY "image_cleanup_jobs_admin_all" ON "public"."image_cleanup_jobs"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "image_upload_sessions_admin_all" ON "public"."image_upload_sessions"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "product_images_admin_all" ON "public"."product_images"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "product_images_public_select" ON "public"."product_images"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_images.product_id) AND (p.status = 'published'::public.product_status)))));

CREATE POLICY "comparisons_admin_all" ON "public"."product_price_comparisons"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "comparisons_public_select" ON "public"."product_price_comparisons"
  FOR SELECT
  TO "anon", "authenticated"
  USING (((is_active = true) AND (EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_price_comparisons.product_id) AND (p.status = 'published'::public.product_status))))));

CREATE POLICY "product_variants_admin_all" ON "public"."product_variants"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "product_variants_public_select" ON "public"."product_variants"
  FOR SELECT
  TO "anon"
  USING (((is_active = true) AND (EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_variants.product_id) AND (p.status = 'published'::public.product_status))))));

CREATE POLICY "products_admin_all" ON "public"."products"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "products_public_select" ON "public"."products"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((status = 'published'::public.product_status));

CREATE POLICY "revenue_entries_admin_insert" ON "public"."revenue_entries"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (public.is_admin());

CREATE POLICY "revenue_entries_admin_select" ON "public"."revenue_entries"
  FOR SELECT
  TO "authenticated"
  USING (public.is_admin());

CREATE POLICY "revenue_entries_admin_update" ON "public"."revenue_entries"
  FOR UPDATE
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "stock_movements_admin_insert" ON "public"."stock_movements"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (public.is_admin());

CREATE POLICY "stock_movements_admin_select" ON "public"."stock_movements"
  FOR SELECT
  TO "authenticated"
  USING (public.is_admin());

CREATE POLICY "store_settings_admin_select" ON "public"."store_settings"
  FOR SELECT
  TO "authenticated"
  USING (( SELECT public.is_admin() AS is_admin));

CREATE POLICY "store_settings_admin_update" ON "public"."store_settings"
  FOR UPDATE
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "store_settings_public_select" ON "public"."store_settings"
  FOR SELECT
  TO "anon"
  USING ((id = 1));

GRANT EXECUTE ON FUNCTION "public"."adjust_stock"(uuid, uuid, public.stock_reason, integer, text) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."create_admin_variant"(uuid, jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."generate_product_sku"(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."get_combo_stock"(uuid) TO "anon", "authenticated";

GRANT EXECUTE ON FUNCTION "public"."import_products"(jsonb, uuid, boolean) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."register_product_image"(uuid, uuid, uuid, text, text, text, text, integer, integer, integer, text, uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."replace_combo_components"(uuid, jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."save_admin_coupon"(uuid, jsonb, uuid[], uuid[]) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."sell_combo"(uuid, uuid, integer, text) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."set_admin_payment_qr"(uuid, text, text) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."set_counted_stock"(uuid, uuid, integer, integer, text) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."update_admin_variant"(uuid, jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."update_product_image"(uuid, jsonb) TO "authenticated";

-- Set app permissions explicitly on stacks with different API grant defaults.
REVOKE ALL ON TABLE
  "public"."admin_audit_logs",
  "public"."admin_profiles",
  "public"."announcements",
  "public"."categories",
  "public"."combo_components",
  "public"."coupon_targets",
  "public"."coupons",
  "public"."delivery_zones",
  "public"."discount_campaigns",
  "public"."discount_targets",
  "public"."image_cleanup_jobs",
  "public"."image_upload_sessions",
  "public"."product_images",
  "public"."product_price_comparisons",
  "public"."product_variants",
  "public"."products",
  "public"."revenue_entries",
  "public"."stock_movements",
  "public"."store_settings",
  "public"."public_product_variants",
  "public"."public_store_settings",
  "public"."public_website_share_offer"
FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, SELECT ON TABLE "public"."admin_audit_logs" TO "authenticated";

GRANT SELECT ON TABLE "public"."admin_profiles" TO "authenticated";

GRANT SELECT ON TABLE "public"."announcements" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."announcements" TO "authenticated";

GRANT SELECT ON TABLE "public"."categories" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."categories" TO "authenticated";

GRANT SELECT ON TABLE "public"."combo_components" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."combo_components" TO "authenticated";

GRANT SELECT ON TABLE "public"."coupon_targets" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."coupon_targets" TO "authenticated";

GRANT SELECT ON TABLE "public"."coupons" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."coupons" TO "authenticated";

GRANT SELECT ON TABLE "public"."delivery_zones" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."delivery_zones" TO "authenticated";

GRANT SELECT ON TABLE "public"."discount_campaigns" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."discount_campaigns" TO "authenticated";

GRANT SELECT ON TABLE "public"."discount_targets" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."discount_targets" TO "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."image_cleanup_jobs" TO "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."image_upload_sessions" TO "authenticated";

GRANT SELECT ON TABLE "public"."product_images" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."product_images" TO "authenticated";

GRANT SELECT ON TABLE "public"."product_price_comparisons" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."product_price_comparisons" TO "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."product_variants" TO "authenticated";

GRANT SELECT ON TABLE "public"."products" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."products" TO "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."revenue_entries" TO "authenticated";

GRANT INSERT, SELECT ON TABLE "public"."stock_movements" TO "authenticated";

GRANT SELECT, UPDATE ON TABLE "public"."store_settings" TO "authenticated";

GRANT SELECT ON TABLE "public"."public_product_variants" TO "anon";

GRANT SELECT ON TABLE "public"."public_product_variants" TO "authenticated";

GRANT SELECT ON TABLE "public"."public_store_settings" TO "anon";

GRANT SELECT ON TABLE "public"."public_store_settings" TO "authenticated";

GRANT SELECT ON TABLE "public"."public_website_share_offer" TO "anon";

GRANT SELECT (
  "attributes", "created_at", "expiry_date", "id", "is_active",
  "is_default", "low_stock_threshold", "name", "original_price", "product_id",
  "selling_price", "selling_unit", "sku", "stock_quantity", "units_per_pack",
  "updated_at"
) ON "public"."product_variants" TO anon;

GRANT SELECT (
  "address", "contact_number", "default_language", "home_delivery_enabled", "id",
  "opening_hours", "ordering_enabled", "pickup_enabled", "store_name", "updated_at",
  "whatsapp_number"
) ON "public"."store_settings" TO anon;

-- The authenticated cron route uses a server-only client.
GRANT SELECT, UPDATE ON public.image_cleanup_jobs TO service_role;

-- Initialize the settings row required by the storefront and admin.
insert into public.store_settings (
  id,
  store_name,
  address,
  ordering_enabled,
  home_delivery_enabled,
  pickup_enabled,
  default_language,
  default_low_stock_threshold
)
values (
  1,
  'Sridevi Collections',
  'Govindapuram, Srikakulam, Andhra Pradesh 532218',
  false,
  false,
  true,
  'en',
  3
)
on conflict (id) do nothing;
