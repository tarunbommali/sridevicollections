// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import en from "@/i18n/dictionaries/en.json";
import te from "@/i18n/dictionaries/te.json";
import { checkRateLimit, resetRateLimitStore } from "@/lib/api/rate-limit";

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      files.push(full);
    }
  }
  return files;
}

describe("Phase 11 security headers, bundle isolation & i18n", () => {
  it("configures required security headers in next.config.ts", async () => {
    const headerGroups = await nextConfig.headers?.();
    expect(headerGroups).toBeDefined();
    const headers = headerGroups?.[0]?.headers ?? [];
    const byKey = new Map(headers.map((h) => [h.key, h.value]));

    expect(byKey.get("X-Content-Type-Options")).toBe("nosniff");
    expect(byKey.get("X-Frame-Options")).toBe("DENY");
    expect(byKey.get("Strict-Transport-Security")).toContain("max-age=");
    expect(byKey.get("Permissions-Policy")).toBe(
      "camera=(self), microphone=(), geolocation=()",
    );
    expect(byKey.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("never references server-only secrets inside 'use client' modules (T38)", () => {
    const srcFiles = walkFiles(path.resolve(import.meta.dirname, "../../src"));
    const forbiddenTokens = [
      "CLOUDINARY_API_SECRET",
      "CRON_SECRET",
      "SUPABASE_SERVICE_ROLE_KEY",
      "parseServerEnv",
    ];

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, "utf8");
      if (!content.startsWith('"use client"') && !content.startsWith("'use client'")) {
        continue;
      }
      for (const token of forbiddenTokens) {
        expect(content).not.toContain(token);
      }
    }
  });

  it("keeps English and Telugu dictionaries synchronized (T33)", () => {
    expect(Object.keys(te).sort()).toEqual(Object.keys(en).sort());
    expect(te.store.name).toBe("శ్రీదేవి లేడీస్ కార్నర్");
    expect(te.catalogue.soldOut).toBeTruthy();
  });

  it("rate limits public write requests per IP and endpoint prefix", async () => {
    resetRateLimitStore();
    const makeReq = (ip: string) =>
      new Request("http://localhost/api/v1/checkout/whatsapp", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
      });

    expect(
      checkRateLimit(makeReq("1.2.3.4"), {
        keyPrefix: "checkout-whatsapp",
        maxRequests: 2,
        windowMs: 60_000,
      }).allowed,
    ).toBe(true);
    expect(
      checkRateLimit(makeReq("1.2.3.4"), {
        keyPrefix: "checkout-whatsapp",
        maxRequests: 2,
        windowMs: 60_000,
      }).allowed,
    ).toBe(true);

    const blocked = checkRateLimit(makeReq("1.2.3.4"), {
      keyPrefix: "checkout-whatsapp",
      maxRequests: 2,
      windowMs: 60_000,
    });
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.response.status).toBe(429);
      expect(blocked.response.headers.get("Retry-After")).toBeTruthy();
    }

    expect(
      checkRateLimit(makeReq("5.6.7.8"), {
        keyPrefix: "checkout-whatsapp",
        maxRequests: 2,
        windowMs: 60_000,
      }).allowed,
    ).toBe(true);
  });
});
