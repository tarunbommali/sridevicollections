import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ShareControl } from "@/components/shared/share-control";

describe("ShareControl", () => {
  it("attaches sharing behavior to its trigger without invoking a render prop", () => {
    const data = { title: "Store", text: "Visit our store", url: "https://store.example.com" };
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });

    render(
      <ShareControl label="Share store" getData={() => data}>
        <button type="button">Share</button>
      </ShareControl>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    expect(share).toHaveBeenCalledWith(data);
  });
});
