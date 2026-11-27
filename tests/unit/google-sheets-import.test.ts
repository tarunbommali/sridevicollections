// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fetchGoogleSheetCsv,
  parseGoogleSheetsUrl,
} from "@/features/imports/google-sheets";
import {
  IMPORT_BATCH_SIZE,
  MAX_IMPORT_ROWS,
  parseSpreadsheetRows,
} from "@/features/imports/spreadsheet";
import {
  deriveBatchOperationId,
  validateImportRecords,
} from "@/features/imports/service";

describe("Google Sheets URL parsing, SSRF protection, and batch scalability", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("extracts spreadsheet ID and gid from valid Google Sheets URLs", () => {
    const parsed = parseGoogleSheetsUrl(
      "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=12345",
    );
    expect(parsed.spreadsheetId).toBe(
      "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms",
    );
    expect(parsed.gid).toBe("12345");
    expect(parsed.csvExportUrl).toBe(
      "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/export?format=csv&gid=12345",
    );
  });

  it("rejects non-Google-Sheets or non-HTTPS URLs to prevent SSRF", () => {
    expect(() => parseGoogleSheetsUrl("http://127.0.0.1:8080/secret")).toThrow(
      /https:\/\/docs\.google\.com/,
    );
    expect(() =>
      parseGoogleSheetsUrl("https://evil.example.com/spreadsheets/d/1234567890"),
    ).toThrow(/https:\/\/docs\.google\.com/);
  });

  it("blocks unexpected external redirects and private HTML responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "https://internal.local/metadata" },
      }),
    );

    await expect(
      fetchGoogleSheetCsv(
        "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit",
      ),
    ).rejects.toThrow(/Blocked unexpected redirect/);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("<html>Sign in</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
    );

    await expect(
      fetchGoogleSheetCsv(
        "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit",
      ),
    ).rejects.toThrow(/Anyone with the link/);
  });

  it("supports up to 5,000 rows in 200-row batches and detects duplicate SKUs across batches", async () => {
    expect(MAX_IMPORT_ROWS).toBe(5000);
    expect(IMPORT_BATCH_SIZE).toBe(200);

    const header = "sku,variant_sku,name,category,original_price,stock_quantity";
    const lines = [header];
    for (let i = 1; i <= 550; i++) {
      lines.push(`SKU-${i},VAR-${i},Product ${i},Jewellery,100,5`);
    }
    const csv = new TextEncoder().encode(lines.join("\n")).buffer;
    const rows = await parseSpreadsheetRows(csv, "master.csv");
    expect(rows.length).toBe(550);

    // Duplicate variant_sku across batch boundary (row 2 and row 450)
    rows[449].values.variant_sku = "VAR-1";
    const validated = validateImportRecords(rows);
    expect(validated[449].row.errors[0]).toContain("Duplicate variant_sku");

    // Deterministic batch operation IDs for safe retry
    const opId = "11111111-1111-4111-8111-111111111111";
    expect(deriveBatchOperationId(opId, 0)).toBe(
      deriveBatchOperationId(opId, 0),
    );
    expect(deriveBatchOperationId(opId, 0)).not.toBe(
      deriveBatchOperationId(opId, 1),
    );
  });
});
