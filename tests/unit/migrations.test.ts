// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.resolve(
  import.meta.dirname,
  "../../supabase/migrations",
);

const EXPECTED_TABLES = [
  "admin_profiles",
  "categories",
  "products",
  "product_variants",
  "product_images",
  "stock_movements",
  "combo_components",
  "discount_campaigns",
  "discount_targets",
  "coupons",
  "coupon_targets",
  "product_price_comparisons",
  "delivery_zones",
  "store_settings",
  "revenue_entries",
  "image_upload_sessions",
  "image_cleanup_jobs",
  "admin_audit_logs",
];

const EXPECTED_CATEGORIES = [
  "jewellery",
  "hair-accessories",
  "bags-purses",
  "gift-items",
  "home-decor",
  "household-items",
  "toys-games",
  "stationery",
  "cosmetics",
  "party-supplies",
  "baby-care",
  "personal-care",
];

function readAllMigrations(): string {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  return files
    .map((file) => fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"))
    .join("\n");
}

describe("Phase 2 SQL migrations", () => {
  const sql = readAllMigrations();

  it("creates and enables RLS on all 18 application tables", () => {
    for (const table of EXPECTED_TABLES) {
      expect(sql).toMatch(
        new RegExp(`create table public\\.${table}\\b`, "i"),
      );
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table} enable row level security`,
          "i",
        ),
      );
    }
  });

  it("never uses deprecated auth.role() in RLS policies", () => {
    expect(sql.toLowerCase()).not.toContain("auth.role()");
  });

  it("uses security_invoker = true on public views", () => {
    expect(sql).toMatch(/view public\.public_store_settings[\s\S]*security_invoker = true/i);
    expect(sql).toMatch(/view public\.public_product_variants[\s\S]*security_invoker = true/i);
  });

  it("pins search_path and revokes public execute on security definer functions", () => {
    expect(sql).toMatch(/function public\.is_admin\(\)[\s\S]*security definer[\s\S]*set search_path = ''/i);
    expect(sql).toMatch(/revoke all on function public\.is_admin\(\) from public/i);
    expect(sql).toMatch(/function public\.generate_product_sku\([\s\S]*security definer[\s\S]*set search_path = ''/i);
    expect(sql).toMatch(/revoke all on function public\.generate_product_sku\(text\) from public/i);
  });

  it("seeds all 12 approved categories and safe store_settings defaults", () => {
    const seedSql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, "20261126000010_seed.sql"),
      "utf8",
    );
    for (const slug of EXPECTED_CATEGORIES) {
      expect(seedSql).toContain(`'${slug}'`);
    }
    expect(seedSql).toContain("'Sridevi Collections'");
    expect(seedSql).toContain("false");
  });
});
