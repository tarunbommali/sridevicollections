import { afterEach, expect, it, vi } from "vitest";
import { compressImageForUpload } from "@/features/images/client-compress";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setupEncoder(width: number, height: number, encode: (type: string, quality?: number) => Blob) {
  const bitmap = { width, height, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
  const ctx = { drawImage: vi.fn(), imageSmoothingQuality: "low" };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  const encoder = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (done, type = "image/png", quality) => done(encode(type, quality)),
  );
  return { bitmap, encoder, ctx };
}

it("keeps a small PNG lossless at its original dimensions", async () => {
  const { bitmap, encoder } = setupEncoder(320, 400, type => new Blob(["image"], { type }));
  const result = await compressImageForUpload(new File(["input"], "product.png", { type: "image/png" }));
  expect(result).toMatchObject({ width: 320, height: 400, mimeType: "image/png" });
  expect(encoder).toHaveBeenCalledTimes(1);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it("chooses lossless output when the browser's WebP encoding would be larger", async () => {
  setupEncoder(32, 32, type => new Blob([new Uint8Array(type === "image/png" ? 164 : 598)], { type }));
  const result = await compressImageForUpload(new File([new Uint8Array(50)], "cutout.webp", { type: "image/webp" }));
  expect(result.mimeType).toBe("image/png");
  expect(result.blob.size).toBe(164);
});

it.each(["image/jpeg", "image/webp"])("uses the highest tested quality that fits for %s", async type => {
  const { encoder, ctx } = setupEncoder(2400, 1600, (mime, quality) =>
    new Blob([new Uint8Array(quality === 0.9 ? 800_000 : 1_100_000)], { type: mime }));
  const result = await compressImageForUpload(new File(["input"], "product", { type }));
  expect(result).toMatchObject({ width: 1200, height: 800, mimeType: type });
  expect(result.blob.size).toBe(800_000);
  expect(ctx.imageSmoothingQuality).toBe("high");
  expect(encoder.mock.calls.map(([, mime, quality]) => [mime, quality])).toEqual([
    ["image/png", undefined], [type, 0.95], [type, 0.9],
  ]);
});
