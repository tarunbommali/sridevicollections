// @vitest-environment node

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/v1/admin/categories/[id]/route";

const { requireActiveAdminApi, update, revalidateTag } = vi.hoisted(() => ({
  requireActiveAdminApi: vi.fn(), update: vi.fn(), revalidateTag: vi.fn(),
}));
vi.mock("@/features/auth/service", () => ({ requireActiveAdminApi, NO_STORE_HEADERS: {} }));
vi.mock("@/features/storefront/service", () => ({ PUBLIC_CATEGORIES_TAG: "public-categories" }));
vi.mock("next/cache", () => ({ revalidateTag }));
vi.mock("@/lib/server", () => ({
  createClient: async () => ({ from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: categoryId } }) }) }),
    update,
  }) }),
}));
vi.mock("@/lib/cloudinary/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/cloudinary/server")>(),
  getCloudinaryConfig: () => ({ cloudName: "example", apiKey: "test-key", apiSecret: "test-secret" }),
}));

const categoryId = "11111111-1111-4111-8111-111111111111";
const context = { params: Promise.resolve({ id: categoryId }) };

beforeEach(() => {
  vi.clearAllMocks();
  requireActiveAdminApi.mockResolvedValue({ ok: true });
  update.mockImplementation((patch) => ({ eq: () => ({
    select: () => ({ maybeSingle: async () => ({ data: { id: categoryId, ...patch } }) }),
  }) }));
});

afterEach(() => vi.unstubAllGlobals());

function categoryUpload(mimeType = "image/png", fields = { name: "Decor" }) {
  const form = new FormData();
  form.set("fields", JSON.stringify(fields));
  form.set("thumbnail", new File(["test image bytes"], "test.png", { type: mimeType }));
  return new Request(`http://localhost/api/v1/admin/categories/${categoryId}`, { method: "PATCH", body: form });
}

it("saves the provider's image URL and public ID with the category fields and invalidates the storefront cache", async () => {
  const upload = vi.fn(async (_url: string, init: { body: FormData }) => {
    const publicId = String(init.body.get("public_id"));
    expect(publicId).toMatch(new RegExp(`^sridevi-ladies-corner/categories/${categoryId}/`));
    expect(init.body.get("allowed_formats")).toBe("jpg,jpeg,png,webp");
    expect(init.body.get("signature")).toMatch(/^[a-f0-9]{40}$/);
    return Response.json({ public_id: publicId, secure_url: `https://res.cloudinary.com/example/image/upload/v123/${publicId}.png`, format: "png", bytes: 20, width: 10, height: 10 });
  });
  vi.stubGlobal("fetch", upload);

  const response = await PATCH(categoryUpload(), context);

  expect(response.status).toBe(200);
  expect(upload).toHaveBeenCalledWith("https://api.cloudinary.com/v1_1/example/image/upload", expect.any(Object));
  expect(update).toHaveBeenCalledWith({ name: "Decor", image_url: expect.stringContaining("/categories/"), image_public_id: expect.stringContaining(`/${categoryId}/`) });
  expect(revalidateTag).toHaveBeenCalledWith("public-categories", { expire: 0 });
});

it("rejects unsupported MIME types and denies unauthorized uploads before calling the provider", async () => {
  const upload = vi.fn();
  vi.stubGlobal("fetch", upload);
  expect((await PATCH(categoryUpload("image/svg+xml"), context)).status).toBe(400);
  requireActiveAdminApi.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
  expect((await PATCH(categoryUpload(), context)).status).toBe(401);
  expect(upload).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it("keeps the current category data if Cloudinary rejects the file", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 400 })));
  expect((await PATCH(categoryUpload(), context)).status).toBe(502);
  expect(update).not.toHaveBeenCalled();
  expect(revalidateTag).not.toHaveBeenCalled();
});
