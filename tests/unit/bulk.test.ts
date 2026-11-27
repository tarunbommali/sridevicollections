// @vitest-environment node
import ExcelJS from "exceljs";
import { importColumns } from "@/features/imports/columns";
import { describe, expect, it } from "vitest";
import {
  buildImportTemplateXlsx,
  neutralizeExportCell,
  parseSpreadsheetRows,
  rowsToSafeCsv,
} from "@/features/imports/spreadsheet";
import { validateImportRecords } from "@/features/imports/service";
import { previewBulkImageMappings } from "@/features/images/bulk-mapper";

describe("Phase 9 spreadsheet security & formula protection", () => {
  it("rejects formula injection and macro workbooks on import", async () => {
    const csvWithFormula =
      "sku,variant_sku,name,category,original_price\nSLC-001,SLC-001-A,=CMD('calc'),Jewellery,100\n";
    const buffer = new TextEncoder().encode(csvWithFormula).buffer;

    const [row] = await parseSpreadsheetRows(buffer, "products.csv");
    expect(row.errors).toEqual([expect.stringContaining("formula prefix")]);

    await expect(
      parseSpreadsheetRows(new ArrayBuffer(10), "products.xlsm"),
    ).rejects.toThrow(/Macro-enabled/);
  });

  it("enforces 5,000-row import limit", async () => {
    const header = "sku,variant_sku,name,category,original_price\n";
    const rows = Array.from(
      { length: 5001 },
      (_, i) => `SLC-${i},SLC-V-${i},Item ${i},Jewellery,100`,
    ).join("\n");
    const buffer = new TextEncoder().encode(header + rows).buffer;

    await expect(
      parseSpreadsheetRows(buffer, "too-many.csv"),
    ).rejects.toThrow(/5000 rows/);
  });

  it("neutralizes dangerous formula prefixes on CSV export (T30)", () => {
    expect(neutralizeExportCell("=1+1")).toBe("'=1+1");
    expect(neutralizeExportCell("+cmd")).toBe("'+cmd");
    expect(neutralizeExportCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(neutralizeExportCell("Normal Name")).toBe("Normal Name");

    const csv = rowsToSafeCsv(["name", "notes"], [["=HYPERLINK()", "ok"]]);
    expect(csv).toContain("'=HYPERLINK()");
  });
});

describe("Phase 9 SKU upsert & bulk image mapping", () => {
  it("accepts multiple variants of a product and rejects conflicting product fields and repeated variant SKUs", () => {
    const preview = validateImportRecords([
      { rowNumber: 2, errors: [], values: { sku: "p-01", variant_sku: "v-01", name: "Bangles", stock_quantity: "0" } },
      { rowNumber: 5, errors: [], values: { sku: "P-01", variant_sku: "V-02", name: "Bangles", purchase_cost: "", original_price: "", brand: "__CLEAR__" } },
      { rowNumber: 6, errors: [], values: { sku: "P-01", variant_sku: "v-02", name: "Conflict" } },
    ]);
    expect(preview[0].data).toMatchObject({ sku: "P-01", stock_quantity: 0 });
    expect(preview[1].data).toMatchObject({ variant_sku: "V-02", brand: null });
    expect(preview[1].data?.purchase_cost).toBeUndefined();
    expect(preview[1].data?.original_price).toBeUndefined();
    expect(preview[2].row.errors).toEqual([
      expect.stringContaining("Duplicate variant_sku"),
      expect.stringContaining("name conflicts"),
    ]);
  });

  it("writes the exact Excel template columns and flags actual formula cells on their source row", async () => {
    const workbook = new ExcelJS.Workbook();
    const template = await buildImportTemplateXlsx();
    await workbook.xlsx.load(Uint8Array.from(template).buffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.getRow(1).values).toEqual([undefined, ...importColumns]);
    sheet.getCell("A5").value = "P-01";
    sheet.getCell("F5").value = "V-01";
    sheet.getCell("K5").value = { formula: "1+1", result: 2 };
    const content = await workbook.xlsx.writeBuffer();
    const rows = await parseSpreadsheetRows(content, "products.xlsx");
    expect(rows).toMatchObject([{ rowNumber: 5, errors: [expect.stringContaining("formulas")] }]);
  });

  it("maps bulk image filenames and enforces 4-image limit", () => {
    const productsBySku = new Map([
      ["SLC-001", { id: "p1", existingImageCount: 3 }],
    ]);

    const preview = previewBulkImageMappings(
      [
        "SLC-001_01.jpg",
        "SLC-001_01.jpg",
        "SLC-001_02.png",
        "SLC-999_01.webp",
      ],
      productsBySku,
    );

    expect(preview[0].status).toBe("matched");
    expect(preview[1].status).toBe("duplicate");
    expect(preview[2].status).toBe("limit_exceeded");
    expect(preview[3].status).toBe("unknown_sku");
  });

  it("enforces a 4 MB spreadsheet import file limit compatible with Vercel payloads", async () => {
    const { MAX_IMPORT_FILE_BYTES, parseSpreadsheetRows } = await import(
      "@/features/imports/spreadsheet"
    );
    expect(MAX_IMPORT_FILE_BYTES).toBe(4 * 1024 * 1024);
    const oversized = new ArrayBuffer(MAX_IMPORT_FILE_BYTES + 1);
    await expect(parseSpreadsheetRows(oversized, "large.csv")).rejects.toThrow(
      /4 MB/,
    );
  });
});
