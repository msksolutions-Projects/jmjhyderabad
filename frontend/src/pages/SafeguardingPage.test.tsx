import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { SafeguardingPage } from "./SafeguardingPage";

const uploaded = {
  _id: "s1",
  title: "Annexure 5 — Visitor Register",
  description: "Visitor register · 2 pages",
  attachments: [
    { name: "Annexure 5.pdf", url: "https://files.example.org/a5.pdf", kind: "pdf", size: 52000 },
    { name: "a5-cover.webp", url: "https://files.example.org/a5-cover.webp", kind: "image" },
  ],
  createdAt: "2026-11-20T10:00:00Z",
};

afterEach(() => vi.unstubAllGlobals());

/** The list of document cards (the page sidebar has lists too). */
const documents = () => screen.getByRole("heading", { name: "Approved Safeguarding Policy" }).closest("ul") as HTMLElement;

describe("Safeguarding page", () => {
  it("shows the five official documents, then PDFs added through the admin", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [uploaded] }), { status: 200 })));
    renderWithProviders(<SafeguardingPage />);
    const list = documents();
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(6));
    const titles = within(list).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles[0]).toBe("Approved Safeguarding Policy");
    expect(titles[5]).toBe("Annexure 5 — Visitor Register");
    expect(screen.getByRole("link", { name: "View Annexure 5 — Visitor Register" })).toHaveAttribute("href", "https://files.example.org/a5.pdf");
    expect(screen.getByRole("link", { name: "Download Annexure 5 — Visitor Register" })).toHaveAttribute("download", "Annexure 5.pdf");
  });

  it("still shows the official documents when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    renderWithProviders(<SafeguardingPage />);
    expect(within(documents()).getAllByRole("listitem")).toHaveLength(5);
    await new Promise((r) => setTimeout(r, 50));
    expect(within(documents()).getAllByRole("listitem")).toHaveLength(5);
  });
});
