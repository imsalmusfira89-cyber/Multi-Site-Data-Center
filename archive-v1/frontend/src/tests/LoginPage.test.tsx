import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { api } from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import { LoginPage } from "../pages/LoginPage";

describe("LoginPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("submits credentials and invokes api.login", async () => {
    const loginSpy = vi.spyOn(api, "login").mockResolvedValue({
      access_token: "test-jwt",
      token_type: "bearer",
      user: { id: 1, username: "admin", full_name: "Site Reliability Admin", role: "admin" }
    });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.clear(screen.getByLabelText(/username/i));
    await user.type(screen.getByLabelText(/username/i), "admin");
    await user.type(screen.getByLabelText(/^password$/i), "Admin@SNA2026!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(loginSpy).toHaveBeenCalledWith("admin", "Admin@SNA2026!");
  });

  it("supports forgot password recovery reset with infrastructure key", async () => {
    const resetSpy = vi.spyOn(api, "resetPassword").mockResolvedValue({
      status: "ok",
      message: "Password reset for 'admin'"
    });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /forgot password\?/i }));
    await user.type(screen.getByLabelText(/infrastructure recovery key/i), "SNA-DR-CONFIRM-2026");
    await user.type(screen.getByLabelText(/new password/i), "NewAdmin@2026!");
    await user.click(screen.getByRole("button", { name: /reset password/i }));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith("admin", "SNA-DR-CONFIRM-2026", "NewAdmin@2026!");
      expect(screen.getByText(/you can now sign in with your new password/i)).toBeInTheDocument();
    });
  });
});
