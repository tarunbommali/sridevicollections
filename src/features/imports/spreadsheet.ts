import ExcelJS from "exceljs";
import Papa from "papaparse";
import { AppError } from "@/lib/errors/app-error";
import { importColumns } from "./columns";

export const MAX_IMPORT_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;
export const IMPORT_BATCH_SIZE = 200;
export interface SpreadsheetRow {
  rowNumber: number;
  values: Record<string, string>;
  errors: string[];
}

export function hasFormulaPrefix(value: string): boolean {
  return /^[=+\-@]/.test(value.trimStart()) || /^[\t\r]/.test(value);
}

export function neutralizeExportCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return hasFormulaPrefix(str) ? `'${str}` : str;
}

export function rowsToSafeCsv(headers: readonly string[], rows: unknown[][]): string {
  return Papa.unparse({
    fields: headers.map(neutralizeExportCell),
    data: rows.map((row) => row.map(neutralizeExportCell)),
  });
}

export async function parseSpreadsheetRows(buffer: ArrayBuffer, filename: string): Promise<SpreadsheetRow[]> {
  if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new AppError("FILE_TOO_LARGE", "Import file exceeds the 4 MB limit.", 400);
  }

  const rows: SpreadsheetRow[] = [];
  let headers: string[] = [];
  function setHeaders(values: string[]) {
    headers = values.map((value) => value.trim().toLowerCase());
    const known = new Set<string>(importColumns);
    if (!headers.includes("sku") || !headers.includes("variant_sku") ||
        new Set(headers).size !== headers.length || headers.some((header) => !known.has(header))) {
      throw new AppError("INVALID_HEADERS", "Use unique template columns including sku and variant_sku.", 400);
    }
  }
  function addRow(rowNumber: number, cells: string[], errors: string[] = []) {
    if (!errors.length && cells.every((cell) => !cell.trim())) return;
    if (rows.length === MAX_IMPORT_ROWS) {
      throw new AppError("ROW_LIMIT_EXCEEDED", `Import exceeds the maximum of ${MAX_IMPORT_ROWS} rows.`, 400);
    }
    if (cells.slice(headers.length).some((cell) => cell.trim())) errors.push("Row contains cells outside the template columns.");
    const values = Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
    for (const [header, value] of Object.entries(values)) {
      if (hasFormulaPrefix(value)) errors.push(`${header}: formula prefix is not allowed.`);
    }
    rows.push({ rowNumber, values, errors });
  }

  const lower = filename.toLowerCase();
  if (/\.(xlsm|xlsb)$/.test(lower)) {
    throw new AppError("UNSUPPORTED_FORMAT", "Macro-enabled spreadsheets are rejected.", 400);
  }
  if (lower.endsWith(".csv")) {
    let headerRead = false;
    const parsed = Papa.parse<string[]>(new TextDecoder().decode(buffer), { delimiter: "," });
    for (const [index, cells] of parsed.data.entries()) {
      if (!headerRead) {
        setHeaders(cells);
        headerRead = true;
        continue;
      }
      addRow(index + 1, cells, parsed.errors.filter((error) => error.row === index).map((error) => error.message));
    }
    if (parsed.errors.some((error) => !error.row)) {
      throw new AppError("PARSE_ERROR", "The CSV header or file is malformed.", 400);
    }
  } else if (lower.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer);
    } catch {
      throw new AppError("PARSE_ERROR", "The Excel workbook could not be opened.", 400);
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new AppError("PARSE_ERROR", "Workbook contains no sheets.", 400);
    const header = sheet.getRow(1);
    setHeaders(Array.from({ length: header.cellCount }, (_, index) => header.getCell(index + 1).text));
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const errors: string[] = [];
      const cells = Array.from({ length: row.cellCount }, (_, index) => {
        const cell = row.getCell(index + 1);
        if (cell.type === ExcelJS.ValueType.Formula || cell.type === ExcelJS.ValueType.Error) {
          errors.push(`${headers[index] ?? `Column ${index + 1}`}: formulas and Excel errors are not allowed.`);
          return "";
        }
        const value = cell.value;
        return value instanceof Date ? value.toISOString().slice(0, 10) : cell.text;
      });
      addRow(rowNumber, cells, errors);
    });
  } else {
    throw new AppError("UNSUPPORTED_FORMAT", "Only .csv and .xlsx files are supported.", 400);
  }
  if (!rows.length) throw new AppError("EMPTY_IMPORT", "The file has no product rows.", 400);
  return rows;
}

export async function buildImportTemplateXlsx(): Promise<Uint8Array> {
  return buildProductsXlsx([]);
}

export async function buildProductsXlsx(rows: (string | number | boolean | null)[][]): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Products", { views: [{ state: "frozen", xSplit: 0, ySplit: 1 }] });
  sheet.columns = importColumns.map((key) => ({
    header: key,
    key,
    width: key === "description" ? 36 : Math.max(16, key.length + 3),
    style: ["sku", "variant_sku"].includes(key) ? { numFmt: "@" } : {},
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.addRows(rows);
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
