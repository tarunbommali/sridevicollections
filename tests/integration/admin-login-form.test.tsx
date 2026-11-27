import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { signInAdminAction } from "@/features/auth/actions";
import { AdminLoginForm } from "@/features/auth/components/admin-login-form";

vi.mock("@/features/auth/actions", () => ({ signInAdminAction: vi.fn() }));

it("shows and hides the entered password without submitting sign-in", () => {
  render(<AdminLoginForm />);
  const password = screen.getByLabelText("Password");
  fireEvent.change(password, { target: { value: "test-password" } });
  expect(password).toHaveAttribute("type", "password");

  const showPassword = screen.getByRole("button", { name: "Show password" });
  expect(showPassword).toHaveAttribute("type", "button");
  fireEvent.click(showPassword);
  expect(password).toHaveAttribute("type", "text");
  expect(password).toHaveValue("test-password");

  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveAttribute("type", "password");
  expect(password).toHaveValue("test-password");
  expect(signInAdminAction).not.toHaveBeenCalled();
});
