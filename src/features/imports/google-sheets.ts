import { AppError } from "@/lib/errors/app-error";
import { MAX_IMPORT_FILE_BYTES } from "./spreadsheet";

const ALLOWED_REDIRECT_HOSTS = /(^|\.)googleusercontent\.com$|^docs\.google\.com$/;
const FETCH_TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 3;

export interface ParsedGoogleSheet {
  spreadsheetId: string;
  gid: string;
  canonicalUrl: string;
  csvExportUrl: string;
}

export function parseGoogleSheetsUrl(rawUrl: string): ParsedGoogleSheet {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new AppError("INVALID_SHEET_URL", "Enter a valid Google Sheets URL.", 400);
  }

  if (url.protocol !== "https:" || url.hostname !== "docs.google.com") {
    throw new AppError(
      "INVALID_SHEET_URL",
      "Use an https://docs.google.com/spreadsheets/... URL.",
      400,
    );
  }

  const match = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{10,120})/);
  if (!match) {
    throw new AppError(
      "INVALID_SHEET_URL",
      "Could not find a spreadsheet ID in this Google Sheets URL.",
      400,
    );
  }

  const spreadsheetId = match[1];
  const hashGid = url.hash.match(/gid=(\d+)/)?.[1];
  const queryGid = url.searchParams.get("gid");
  const gid = queryGid ?? hashGid ?? "0";

  if (!/^\d+$/.test(gid)) {
    throw new AppError("INVALID_SHEET_URL", "Invalid Google Sheet worksheet gid.", 400);
  }

  return {
    spreadsheetId,
    gid,
    canonicalUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=${gid}`,
    csvExportUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`,
  };
}

function isAllowedGoogleUrl(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    return parsed.protocol === "https:" && ALLOWED_REDIRECT_HOSTS.test(parsed.hostname);
  } catch {
    return false;
  }
}

export async function fetchGoogleSheetCsv(rawUrl: string): Promise<{
  buffer: ArrayBuffer;
  parsed: ParsedGoogleSheet;
}> {
  const parsed = parseGoogleSheetsUrl(rawUrl);
  let currentUrl = parsed.csvExportUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new AppError("SHEET_TIMEOUT", "Google Sheets request timed out. Try again.", 504);
      }
      throw new AppError(
        "SHEET_NETWORK_ERROR",
        "Could not connect to Google Sheets. Check your connection and try again.",
        502,
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new AppError("SHEET_INACCESSIBLE", "Google Sheets returned an invalid redirect.", 502);
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedGoogleUrl(nextUrl)) {
        throw new AppError("SHEET_INACCESSIBLE", "Blocked unexpected redirect from Google Sheets.", 400);
      }
      if (nextUrl.includes("accounts.google.com")) {
        throw new AppError(
          "SHEET_PRIVATE",
          "This Google Sheet is private. Set link sharing to 'Anyone with the link (Viewer)' or use Excel/CSV upload.",
          403,
        );
      }
      currentUrl = nextUrl;
      continue;
    }

    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        "SHEET_PRIVATE",
        "This Google Sheet is private or inaccessible. Set link sharing to 'Anyone with the link (Viewer)' or use Excel/CSV upload.",
        403,
      );
    }
    if (response.status === 404) {
      throw new AppError(
        "SHEET_NOT_FOUND",
        "Google Sheet or worksheet was not found. Check the URL and gid.",
        404,
      );
    }
    if (!response.ok) {
      throw new AppError(
        "SHEET_FETCH_FAILED",
        `Google Sheets returned HTTP ${response.status}.`,
        502,
      );
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/html")) {
      throw new AppError(
        "SHEET_PRIVATE",
        "Google Sheets returned a web page instead of CSV. Ensure link sharing is 'Anyone with the link (Viewer)'.",
        403,
      );
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
      throw new AppError(
        "FILE_TOO_LARGE",
        "Google Sheet CSV exceeds the 4 MB limit.",
        400,
      );
    }
    if (buffer.byteLength === 0) {
      throw new AppError("EMPTY_IMPORT", "The Google Sheet is empty.", 400);
    }

    return { buffer, parsed };
  }

  throw new AppError("SHEET_INACCESSIBLE", "Too many redirects from Google Sheets.", 502);
}
