import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { NewsFlashListPage } from "./NewsFlashPage";

const staticIssues = {
  newsflash: [
    { title: "News Flash 6", file: "/documents/periodicals/news-flash-6.pdf", cover: "/media/covers/periodicals/news-flash-6.jpg", bytes: 4653256 },
    { title: "News Flash 5", file: "/documents/periodicals/news-flash-5.pdf", cover: "/media/covers/periodicals/news-flash-5.jpg", bytes: 14984683 },
  ],
};
const uploaded = [
  {
    _id: "i7",
    title: "News Flash 7",
    description: "January – March 2026",
    attachments: [
      { name: "News Flash 7.pdf", url: "https://files.example.org/nf7.pdf", kind: "pdf", size: 4000000 },
      { name: "nf7.webp", url: "https://files.example.org/nf7.webp", kind: "image" },
    ],
    createdAt: "2026-12-01T10:00:00Z",
  },
];

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => vi.unstubAllGlobals());

describe("News Flash page", () => {
  it("shows issues added through the admin first, then the earlier issues", async () => {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => (String(input).includes("/api/v1/newsflash") ? json({ data: uploaded }) : json(staticIssues))));
    renderWithProviders(<NewsFlashListPage />);
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["News Flash 7", "News Flash 6", "News Flash 5"]));
    expect(screen.getByText("January – March 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open News Flash 7 (PDF)" })).toHaveAttribute("href", "https://files.example.org/nf7.pdf");
  });

  it("still shows the earlier issues when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => (String(input).includes("/api/v1/newsflash") ? Promise.reject(new TypeError("Failed to fetch")) : json(staticIssues))));
    renderWithProviders(<NewsFlashListPage />);
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["News Flash 6", "News Flash 5"]));
  });
});
