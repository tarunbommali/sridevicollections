"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/feedback/inline-error";

const endpoint = "/api/v1/admin/settings/payment-qr";

export function PaymentQrManager({ initiallyConfigured }: { initiallyConfigured: boolean }) {
  const [configured, setConfigured] = useState(initiallyConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function save(file: File | null, form?: HTMLFormElement) {
    setError("");
    setStatus("");
    setBusy(true);
    try {
      let request: RequestInit = { method: "DELETE" };
      if (file) {
        const signatureResponse = await fetch("/api/v1/admin/images/signature", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ purpose: "payment_qr", mimeType: file.type, fileSizeBytes: file.size }),
        });
        const signature = await signatureResponse.json();
        if (!signatureResponse.ok || !signature.success) {
          throw new Error(signature.error?.message ?? "Could not prepare QR upload.");
        }

        const { uploadUrl, sessionId, apiKey, timestamp, signature: token, publicId } = signature.data;
        const upload = new FormData();
        upload.set("file", file);
        upload.set("api_key", apiKey);
        upload.set("timestamp", String(timestamp));
        upload.set("signature", token);
        upload.set("public_id", publicId);
        upload.set("type", "authenticated");
        const assetResponse = await fetch(uploadUrl, { method: "POST", body: upload });
        if (!assetResponse.ok) throw new Error("Could not upload the QR image.");
        const asset = await assetResponse.json();
        request = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, publicId: asset.public_id, assetId: asset.asset_id }),
        };
      }

      const response = await fetch(endpoint, request);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message ?? "Could not save the QR.");
      setConfigured(Boolean(file));
      setStatus(file ? "Payment QR saved." : "Payment QR removed.");
      form?.reset();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update the payment QR.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Private payment QR</h2>
      <p className="text-sm text-muted-foreground">Share the QR manually after confirming the order.</p>
      {error && <InlineError>{error}</InlineError>}
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const file = new FormData(form).get("qr");
        if (file instanceof File && file.size) void save(file, form);
      }}>
        <label className="grid gap-1 text-sm">
          QR image (JPEG, PNG or WebP, up to 1 MB)
          <input name="qr" type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy} />
        </label>
        <Button type="submit" disabled={busy}>{configured ? "Replace QR" : "Upload QR"}</Button>
      </form>
      {configured && (
        <div className="flex flex-wrap items-center gap-3">
          <a className="text-sm font-medium text-primary underline" href={`${endpoint}?download=1`}>Download current QR</a>
          <Button type="button" variant="outline" disabled={busy} onClick={() => {
            if (window.confirm("Remove the current payment QR?")) void save(null);
          }}>Remove QR</Button>
        </div>
      )}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </section>
  );
}
