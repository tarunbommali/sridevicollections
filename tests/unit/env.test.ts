// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parsePublicEnv, parseServerEnv } from "@/config/env";

describe("environment validation", () => {
  it("parses defaults for public environment variables", () => {
    const env = parsePublicEnv({});
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
    expect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBeUndefined();
  });

  it("treats empty optional strings as undefined", () => {
    const env = parseServerEnv({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
      CRON_SECRET: "",
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
    expect(env.CLOUDINARY_CLOUD_NAME).toBeUndefined();
    expect(env.CRON_SECRET).toBeUndefined();
  });

  it("rejects invalid NEXT_PUBLIC_APP_URL", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_APP_URL: "not-a-url" }),
    ).toThrow();
  });
});
