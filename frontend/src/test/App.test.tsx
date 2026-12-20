import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../contexts/AuthContext";
import { ToastProvider } from "../contexts/ToastContext";
import { ProfileSetupPage } from "../pages/ProfileSetupPage";
import { formatINR } from "../utils/format";

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("SmartWallet AI Frontend (No-Login Profile Mode)", () => {
  it("formats INR currency accurately", () => {
    expect(formatINR(12500)).toContain("12,500.00");
    expect(formatINR("450.5")).toContain("450.50");
  });

  it("renders Create Profile entry page with Customer balance/budget and Merchant toggle", () => {
    renderWithProviders(<ProfileSetupPage />);

    expect(screen.getByText(/Create Your SmartWallet AI Profile/i)).toBeInTheDocument();
    expect(screen.getByText(/Starting Balance/i)).toBeInTheDocument();
    expect(screen.getByText(/Monthly Budget/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create Customer Profile/i })).toBeInTheDocument();

    // Switch to Merchant Profile creation
    fireEvent.click(screen.getByRole("button", { name: /Merchant Profile/i }));
    expect(screen.getByPlaceholderText(/Chai & Bite Cafe/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create Merchant Profile/i })).toBeInTheDocument();
  });
});
