import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ImageUploader } from "@/features/images/components/image-uploader";

const { request, send } = vi.hoisted(() => ({ request: vi.fn(), send: vi.fn() }));
vi.mock("@/features/images/product-image-upload", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/features/images/product-image-upload")>(),
  requestImageData: request,
  uploadProductImage: send,
}));

const image = {
  id: "image-1", secure_url: "/image.png", alt_text: null, is_primary: true,
};
const uploaded = { sessionId: "session" };
const makeFile = (name: string, data = "image data") => {
  const file = new File([data], name, { type: "image/png" });
  file.arrayBuffer = async () => new Uint8Array([...data].map((char) => char.charCodeAt(0))).buffer;
  return file;
};

beforeEach(() => {
  request.mockReset();
  send.mockReset();
  vi.stubGlobal("URL", Object.assign(class extends URL {}, {
    createObjectURL: (file: File) => `blob:preview-${file.name}`,
    revokeObjectURL: vi.fn(),
  }));
});
afterEach(() => vi.unstubAllGlobals());

it("pastes only inside the uploader and deduplicates identical bytes across file names", async () => {
  send.mockResolvedValue(uploaded);
  request.mockResolvedValue({ image });
  render(<><input aria-label="Product name" /><ImageUploader productId="product" initialImages={[]} /></>);
  const first = makeFile("one.png");
  const duplicate = makeFile("different.png");
  fireEvent.paste(screen.getByLabelText("Product name"), { clipboardData: { files: [first], items: [] } });
  expect(send).not.toHaveBeenCalled();
  fireEvent.paste(screen.getByRole("button", { name: "Browse images" }), { clipboardData: { files: [first, duplicate], items: [] } });
  expect(await screen.findByText("1 of 4 images")).toBeVisible();
  expect(await screen.findByRole("alert")).toHaveTextContent("already in this upload session");
  expect(send).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledTimes(1);
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});

it("retries a failed attachment with the same signed asset and cancels an in-progress drop", async () => {
  send.mockResolvedValueOnce(uploaded).mockImplementationOnce((_id, _file, signal: AbortSignal, progress) => {
    progress(65);
    return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  });
  request.mockRejectedValueOnce(new Error("Could not attach")).mockResolvedValueOnce({ image });
  render(<ImageUploader productId="product" initialImages={[]} />);
  const uploader = screen.getByRole("region", { name: "Product images" });
  fireEvent.drop(uploader, { dataTransfer: { types: ["Files"], files: [makeFile("first.png")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not attach");
  expect(screen.getByRole("button", { name: "Preview first.png" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("1 of 4 images")).toBeVisible();
  expect(send).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[1][2].body).toEqual(request.mock.calls[0][2].body);
  fireEvent.drop(uploader, { dataTransfer: { types: ["Files"], files: [makeFile("second.png", "different bits")] } });
  expect(await screen.findByRole("progressbar")).toHaveValue(65);
  fireEvent.click(screen.getByRole("button", { name: "Cancel second.png" }));
  await waitFor(() => expect(send.mock.calls[1][2].aborted).toBe(true));
  expect(screen.queryByRole("button", { name: "Preview second.png" })).toBeNull();
  expect(request).toHaveBeenCalledTimes(2);
});
