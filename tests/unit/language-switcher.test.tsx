import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { LanguageSwitcher } from "@/components/shared/language-switcher";

afterEach(() => {
  cleanup();
  window.localStorage.removeItem("slc-lang");
  document.documentElement.lang = "en";
});

it("displays తెలుగు in English mode, switches directly to English on click, and persists locale", () => {
  render(<LanguageSwitcher />);

  const button = screen.getByRole("button", { name: "Switch language to Telugu" });
  expect(button).toHaveTextContent("తెలుగు");
  expect(button.querySelector("svg")).toBeNull();

  fireEvent.click(button);
  expect(screen.getByRole("button", { name: "Switch language to English" })).toHaveTextContent("English");
  expect(document.documentElement.lang).toBe("te");
  expect(window.localStorage.getItem("slc-lang")).toBe("te");

  fireEvent.click(screen.getByRole("button", { name: "Switch language to English" }));
  expect(screen.getByRole("button", { name: "Switch language to Telugu" })).toHaveTextContent("తెలుగు");
  expect(document.documentElement.lang).toBe("en");
  expect(window.localStorage.getItem("slc-lang")).toBe("en");
});
