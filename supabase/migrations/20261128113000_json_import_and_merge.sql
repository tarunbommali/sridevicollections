-- Allow draft products to be created without an assigned category (e.g. AI JSON imports),
-- while enforcing that published products always have a category.
ALTER TABLE "public"."products"
  ALTER COLUMN "category_id" DROP NOT NULL;

ALTER TABLE "public"."products"
  ADD CONSTRAINT "chk_products_published_requires_category"
  CHECK (("status" <> 'published'::public.product_status) OR ("category_id" IS NOT NULL));

-- Concurrency-safe SKU allocation for SLC-NNN products and SLC-NNN-VNNN variants.
CREATE OR REPLACE FUNCTION "public"."next_slc_product_sku"()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_max integer;
  v_next integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('slc_product_sku'));
  SELECT COALESCE(MAX((substring(sku FROM '^SLC-(\d+)$'))::integer), 0)
  INTO v_max
  FROM public.products
  WHERE sku ~ '^SLC-\d+$';

  v_next := v_max + 1;
  RETURN 'SLC-' || lpad(v_next::text, 3, '0');
END;
$$;

CREATE OR REPLACE FUNCTION "public"."next_slc_variant_sku"("p_product_id" uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parent_sku text;
  v_max integer;
  v_next integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('slc_variant_sku:' || p_product_id::text));
  SELECT sku INTO v_parent_sku
  FROM public.products
  WHERE id = p_product_id;

  IF v_parent_sku IS NULL THEN
    RAISE EXCEPTION 'Parent product not found.' USING errcode = 'P0001';
  END IF;

  SELECT COALESCE(MAX((substring(sku FROM '-V(\d+)$'))::integer), 0)
  INTO v_max
  FROM public.product_variants
  WHERE product_id = p_product_id
    AND sku ~ '-V\d+$';

  v_next := v_max + 1;
  RETURN v_parent_sku || '-V' || lpad(v_next::text, 3, '0');
END;
$$;

-- Atomic JSON product import (creates drafts with server-generated SKUs or updates approved targets).
CREATE OR REPLACE FUNCTION "public"."import_json_products"(
  "p_items" jsonb,
  "p_operation_id" uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_item jsonb;
  v_resolution text;
  v_name text;
  v_description text;
  v_category_id uuid;
  v_original_price integer;
  v_selling_price integer;
  v_sku text;
  v_variant_sku text;
  v_slug text;
  v_product_id uuid;
  v_target_product public.products%rowtype;
  v_target_variant public.product_variants%rowtype;
  v_created integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_failed integer := 0;
  v_results jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_active_admin(v_admin) THEN
    RAISE EXCEPTION 'An active administrator is required.' USING errcode = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Items payload must be a JSON array.' USING errcode = 'P0001';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_resolution := COALESCE(v_item->>'resolution', 'create_new');
    IF v_resolution = 'skip' THEN
      v_skipped := v_skipped + 1;
      v_results := v_results || jsonb_build_object(
        'index', (v_item->>'index')::integer,
        'action', 'skipped'
      );
      CONTINUE;
    END IF;

    v_name := btrim(COALESCE(v_item->>'name', ''));
    v_description := btrim(COALESCE(v_item->>'description', ''));
    v_category_id := NULLIF(btrim(COALESCE(v_item->>'categoryId', '')), '')::uuid;
    IF v_category_id IS NULL AND NULLIF(btrim(COALESCE(v_item->>'category', '')), '') IS NOT NULL THEN
      SELECT id INTO v_category_id
      FROM public.categories
      WHERE lower(btrim(name)) = lower(btrim(v_item->>'category'))
      LIMIT 1;
    END IF;
    v_original_price := (v_item->>'original_price')::integer;
    v_selling_price := (v_item->>'selling_price')::integer;

    IF length(v_name) < 2 OR length(v_name) > 120
      OR length(v_description) < 1 OR length(v_description) > 2000
      OR v_original_price IS NULL OR v_original_price <= 0
      OR v_selling_price IS NULL OR v_selling_price < 0 OR v_selling_price > v_original_price THEN
      v_failed := v_failed + 1;
      v_results := v_results || jsonb_build_object(
        'index', (v_item->>'index')::integer,
        'action', 'failed',
        'error', 'Invalid product name, description, or price range.'
      );
      CONTINUE;
    END IF;

    IF v_resolution = 'update_existing' THEN
      SELECT * INTO v_target_product
      FROM public.products
      WHERE id = (v_item->>'targetProductId')::uuid
      FOR UPDATE;

      IF v_target_product.id IS NULL OR v_target_product.status = 'archived' THEN
        v_failed := v_failed + 1;
        v_results := v_results || jsonb_build_object(
          'index', (v_item->>'index')::integer,
          'action', 'failed',
          'error', 'Selected target product is no longer eligible for update.'
        );
        CONTINUE;
      END IF;

      SELECT * INTO v_target_variant
      FROM public.product_variants
      WHERE id = (v_item->>'targetVariantId')::uuid
        AND product_id = v_target_product.id
      FOR UPDATE;

      IF v_target_variant.id IS NULL THEN
        SELECT * INTO v_target_variant
        FROM public.product_variants
        WHERE product_id = v_target_product.id
        ORDER BY is_default DESC, created_at ASC
        LIMIT 1
        FOR UPDATE;
      END IF;

      IF v_target_variant.id IS NULL THEN
        v_failed := v_failed + 1;
        v_results := v_results || jsonb_build_object(
          'index', (v_item->>'index')::integer,
          'action', 'failed',
          'error', 'Target product has no variant to update.'
        );
        CONTINUE;
      END IF;

      UPDATE public.products
      SET name = v_name,
          description = v_description,
          category_id = COALESCE(v_category_id, v_target_product.category_id),
          updated_by = v_admin
      WHERE id = v_target_product.id;

      UPDATE public.product_variants
      SET original_price = v_original_price,
          selling_price = v_selling_price
      WHERE id = v_target_variant.id;

      v_updated := v_updated + 1;
      v_results := v_results || jsonb_build_object(
        'index', (v_item->>'index')::integer,
        'action', 'updated',
        'productId', v_target_product.id,
        'sku', v_target_product.sku
      );
    ELSE
      v_sku := public.next_slc_product_sku();
      v_slug := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
      v_slug := trim(BOTH '-' FROM v_slug);
      IF v_slug = '' THEN
        v_slug := 'product';
      END IF;
      v_slug := left(v_slug, 90) || '-' || lower(v_sku);

      INSERT INTO public.products (
        sku, name, slug, category_id, description, status, created_by, updated_by
      ) VALUES (
        v_sku, v_name, v_slug, v_category_id, v_description, 'draft', v_admin, v_admin
      )
      RETURNING id INTO v_product_id;

      v_variant_sku := public.next_slc_variant_sku(v_product_id);

      INSERT INTO public.product_variants (
        product_id, sku, name, original_price, selling_price,
        stock_quantity, selling_unit, units_per_pack, low_stock_threshold,
        is_default, is_active
      ) VALUES (
        v_product_id, v_variant_sku, 'Default', v_original_price, v_selling_price,
        NULL, 'piece', 1, 3, true, true
      );

      v_created := v_created + 1;
      v_results := v_results || jsonb_build_object(
        'index', (v_item->>'index')::integer,
        'action', 'created',
        'productId', v_product_id,
        'sku', v_sku,
        'variantSku', v_variant_sku
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'operationId', p_operation_id,
    'created', v_created,
    'updated', v_updated,
    'skipped', v_skipped,
    'failed', v_failed,
    'results', v_results
  );
END;
$$;

-- Atomic merge of a draft product into an existing product, archiving the source draft.
CREATE OR REPLACE FUNCTION "public"."merge_draft_product"(
  "p_source_id" uuid,
  "p_target_id" uuid,
  "p_target_variant_id" uuid,
  "p_fields" jsonb,
  "p_include_source_images" boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_source public.products%rowtype;
  v_target public.products%rowtype;
  v_target_variant public.product_variants%rowtype;
  v_existing_image_count integer;
  v_has_primary boolean;
  v_next_order integer;
  v_img record;
BEGIN
  IF NOT public.is_active_admin(v_admin) THEN
    RAISE EXCEPTION 'An active administrator is required.' USING errcode = '42501';
  END IF;

  IF p_source_id = p_target_id THEN
    RAISE EXCEPTION 'Source and target products must be different.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_source FROM public.products WHERE id = p_source_id FOR UPDATE;
  IF v_source.id IS NULL THEN
    RAISE EXCEPTION 'Source product not found.' USING errcode = 'P0001';
  END IF;
  IF v_source.status <> 'draft' THEN
    RAISE EXCEPTION 'Only draft products can be merged.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_target FROM public.products WHERE id = p_target_id FOR UPDATE;
  IF v_target.id IS NULL OR v_target.status = 'archived' THEN
    RAISE EXCEPTION 'Target product is unavailable for merging.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_target_variant
  FROM public.product_variants
  WHERE id = p_target_variant_id AND product_id = v_target.id
  FOR UPDATE;

  IF v_target_variant.id IS NULL THEN
    RAISE EXCEPTION 'Selected target variant was not found.' USING errcode = 'P0001';
  END IF;

  UPDATE public.products
  SET name = COALESCE(NULLIF(btrim(p_fields->>'name'), ''), v_target.name),
      description = CASE
        WHEN p_fields ? 'description' THEN NULLIF(btrim(p_fields->>'description'), '')
        ELSE v_target.description
      END,
      brand = CASE
        WHEN p_fields ? 'brand' THEN NULLIF(btrim(p_fields->>'brand'), '')
        ELSE v_target.brand
      END,
      category_id = COALESCE((p_fields->>'categoryId')::uuid, v_target.category_id),
      updated_by = v_admin
  WHERE id = v_target.id;

  UPDATE public.product_variants
  SET original_price = CASE
        WHEN p_fields ? 'originalPrice' THEN (p_fields->>'originalPrice')::integer
        ELSE v_target_variant.original_price
      END,
      selling_price = CASE
        WHEN p_fields ? 'sellingPrice' THEN (p_fields->>'sellingPrice')::integer
        ELSE v_target_variant.selling_price
      END,
      purchase_cost = CASE
        WHEN p_fields ? 'purchaseCost' THEN (p_fields->>'purchaseCost')::integer
        ELSE v_target_variant.purchase_cost
      END
  WHERE id = v_target_variant.id;

  IF p_include_source_images THEN
    SELECT COUNT(*), COALESCE(BOOL_OR(is_primary), false), COALESCE(MAX(display_order), -1) + 1
    INTO v_existing_image_count, v_has_primary, v_next_order
    FROM public.product_images
    WHERE product_id = v_target.id;

    FOR v_img IN
      SELECT *
      FROM public.product_images
      WHERE product_id = v_source.id
      ORDER BY is_primary DESC, display_order ASC
    LOOP
      EXIT WHEN v_existing_image_count >= 4;
      IF NOT EXISTS (
        SELECT 1 FROM public.product_images
        WHERE product_id = v_target.id AND secure_url = v_img.secure_url
      ) THEN
        INSERT INTO public.product_images (
          product_id, variant_id, public_id, secure_url, width, height,
          format, file_size_bytes, alt_text, display_order, is_primary
        ) VALUES (
          v_target.id, v_target_variant.id, v_img.public_id || '-merged-' || substr(gen_random_uuid()::text, 1, 8),
          v_img.secure_url, v_img.width, v_img.height,
          v_img.format, v_img.file_size_bytes, v_img.alt_text,
          v_next_order, NOT v_has_primary
        );
        v_has_primary := true;
        v_existing_image_count := v_existing_image_count + 1;
        v_next_order := v_next_order + 1;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.products
  SET status = 'archived',
      archived_at = now(),
      updated_by = v_admin
  WHERE id = v_source.id;

  RETURN jsonb_build_object(
    'sourceId', v_source.id,
    'targetId', v_target.id,
    'targetSku', v_target.sku,
    'targetVariantId', v_target_variant.id
  );
END;
$$;

-- Atomic conversion of a draft product into a variant of an existing parent product.
CREATE OR REPLACE FUNCTION "public"."convert_draft_to_variant"(
  "p_source_id" uuid,
  "p_parent_id" uuid,
  "p_variant_name" text,
  "p_attributes" jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_source public.products%rowtype;
  v_parent public.products%rowtype;
  v_source_variant public.product_variants%rowtype;
  v_new_variant public.product_variants%rowtype;
  v_variant_sku text;
  v_trimmed_name text := btrim(COALESCE(p_variant_name, ''));
  v_existing_image_count integer;
  v_has_primary boolean;
  v_next_order integer;
  v_img record;
BEGIN
  IF NOT public.is_active_admin(v_admin) THEN
    RAISE EXCEPTION 'An active administrator is required.' USING errcode = '42501';
  END IF;

  IF p_source_id = p_parent_id THEN
    RAISE EXCEPTION 'Source and parent products must be different.' USING errcode = 'P0001';
  END IF;

  IF length(v_trimmed_name) < 1 OR length(v_trimmed_name) > 80 THEN
    RAISE EXCEPTION 'Variant name must be between 1 and 80 characters.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_source FROM public.products WHERE id = p_source_id FOR UPDATE;
  IF v_source.id IS NULL THEN
    RAISE EXCEPTION 'Source product not found.' USING errcode = 'P0001';
  END IF;
  IF v_source.status <> 'draft' THEN
    RAISE EXCEPTION 'Only draft products can be converted into variants.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_parent FROM public.products WHERE id = p_parent_id FOR UPDATE;
  IF v_parent.id IS NULL OR v_parent.status = 'archived' THEN
    RAISE EXCEPTION 'Selected parent product is unavailable.' USING errcode = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.product_variants
    WHERE product_id = v_parent.id
      AND is_active = true
      AND lower(btrim(name)) = lower(v_trimmed_name)
  ) THEN
    RAISE EXCEPTION 'An active variant with this name already exists on the parent product.' USING errcode = 'P0001';
  END IF;

  SELECT * INTO v_source_variant
  FROM public.product_variants
  WHERE product_id = v_source.id
  ORDER BY is_default DESC, created_at ASC
  LIMIT 1
  FOR UPDATE;

  IF v_source_variant.id IS NULL THEN
    RAISE EXCEPTION 'Source draft has no variant to convert.' USING errcode = 'P0001';
  END IF;

  v_variant_sku := public.next_slc_variant_sku(v_parent.id);

  INSERT INTO public.product_variants (
    product_id, sku, name, attributes, selling_price, purchase_cost,
    original_price, stock_quantity, selling_unit, units_per_pack,
    low_stock_threshold, expiry_date, import_image_filename, is_default, is_active
  ) VALUES (
    v_parent.id, v_variant_sku, v_trimmed_name, COALESCE(p_attributes, '{}'::jsonb),
    v_source_variant.selling_price, v_source_variant.purchase_cost,
    v_source_variant.original_price, v_source_variant.stock_quantity,
    v_source_variant.selling_unit, v_source_variant.units_per_pack,
    v_source_variant.low_stock_threshold, v_source_variant.expiry_date,
    v_source_variant.import_image_filename, false,
    CASE
      WHEN v_parent.status = 'published' AND (
        v_source_variant.stock_quantity IS NULL
        OR v_source_variant.selling_price IS NULL
        OR (v_parent.requires_expiry AND v_source_variant.expiry_date IS NULL)
      ) THEN false
      ELSE true
    END
  )
  RETURNING * INTO v_new_variant;

  IF v_new_variant.stock_quantity IS NOT NULL THEN
    INSERT INTO public.stock_movements (
      variant_id, operation_id, previous_quantity, quantity_change, new_quantity,
      reason, unit_purchase_cost, category_id_snapshot, notes, performed_by
    ) VALUES (
      v_new_variant.id, gen_random_uuid(), NULL, v_new_variant.stock_quantity, v_new_variant.stock_quantity,
      'initial_stock'::public.stock_reason, v_new_variant.purchase_cost, v_parent.category_id,
      'Converted from draft ' || v_source.sku, v_admin
    );
  END IF;

  SELECT COUNT(*), COALESCE(BOOL_OR(is_primary), false), COALESCE(MAX(display_order), -1) + 1
  INTO v_existing_image_count, v_has_primary, v_next_order
  FROM public.product_images
  WHERE product_id = v_parent.id;

  FOR v_img IN
    SELECT *
    FROM public.product_images
    WHERE product_id = v_source.id
    ORDER BY is_primary DESC, display_order ASC
  LOOP
    EXIT WHEN v_existing_image_count >= 4;
    INSERT INTO public.product_images (
      product_id, variant_id, public_id, secure_url, width, height,
      format, file_size_bytes, alt_text, display_order, is_primary
    ) VALUES (
      v_parent.id, v_new_variant.id, v_img.public_id || '-var-' || substr(gen_random_uuid()::text, 1, 8),
      v_img.secure_url, v_img.width, v_img.height,
      v_img.format, v_img.file_size_bytes, v_img.alt_text,
      v_next_order, NOT v_has_primary
    );
    v_has_primary := true;
    v_existing_image_count := v_existing_image_count + 1;
    v_next_order := v_next_order + 1;
  END LOOP;

  UPDATE public.products
  SET status = 'archived',
      archived_at = now(),
      updated_by = v_admin
  WHERE id = v_source.id;

  RETURN jsonb_build_object(
    'sourceId', v_source.id,
    'parentId', v_parent.id,
    'parentSku', v_parent.sku,
    'variantId', v_new_variant.id,
    'variantSku', v_new_variant.sku
  );
END;
$$;

REVOKE ALL ON FUNCTION "public"."next_slc_product_sku"() FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."next_slc_variant_sku"(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."import_json_products"(jsonb, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."merge_draft_product"(uuid, uuid, uuid, jsonb, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION "public"."convert_draft_to_variant"(uuid, uuid, text, jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."import_json_products"(jsonb, uuid) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."merge_draft_product"(uuid, uuid, uuid, jsonb, boolean) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."convert_draft_to_variant"(uuid, uuid, text, jsonb) TO "authenticated";
