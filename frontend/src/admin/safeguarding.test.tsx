import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "@/test/utils";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn(), patch: vi.fn() }));
vi.mock("./adminApi", () => ({ default: api, adminApi: api }));

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  verify: vi.fn(),
  logout: vi.fn(),
  isLoggedIn: vi.fn(),
  registrationOpen: vi.fn(),
}));
vi.mock("./authService", () => ({ default: auth, authService: auth }));

// pdf.js needs a real browser; here we only check what the page does with its result.
const pdf = vi.hoisted(() => ({ readPdf: vi.fn() }));
vi.mock("./pdfPreview", async (original) => ({ ...(await original<typeof import("./pdfPreview")>()), readPdf: pdf.readPdf }));

import AdminRoot from "./AdminRoot";
import AdminLayout from "./AdminLayout";
import { AdminSafeguardingPage } from "./AdminSafeguardingPage";

const existing = {
  _id: "s1",
  title: "Annexure 5 — Visitor Register",
  description: "Visitor register · 2 pages",
  pages: 2,
  status: "published",
  attachments: [
    { name: "Annexure 5.pdf", url: "https://files.example.org/a5.pdf", kind: "pdf", size: 52000, publicId: "a5.pdf", resourceType: "raw" },
    { name: "a5-cover.webp", url: "https://files.example.org/a5-cover.webp", kind: "image", publicId: "a5-cover", resourceType: "image" },
  ],
  createdAt: "2026-11-20T10:00:00Z",
};

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/admin" element={<AdminRoot />}>
        <Route element={<AdminLayout />}>
          <Route path="safeguarding" element={<AdminSafeguardingPage />} />
        </Route>
      </Route>
    </Routes>,
    { initialEntries: ["/admin/safeguarding"] },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoggedIn.mockReturnValue(true);
  auth.verify.mockResolvedValue({ success: true, admin: { id: "1", name: "JMJ Admin", email: "admin@example.org", role: "super_admin" } });
  api.get.mockImplementation((path: string) => Promise.resolve({ data: { data: path === "/safeguarding" ? [existing] : [] } }));
  api.post.mockResolvedValue({ data: { success: true } });
});

describe("Admin → Safeguarding", () => {
  it("is in the sidebar below Messages and lists the uploaded documents", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Safeguarding", level: 1 })).toBeInTheDocument();
    const links = screen.getAllByRole("link").map((a) => a.textContent?.trim());
    expect(links.indexOf("Safeguarding")).toBe(links.indexOf("Messages") + 1);
    expect(await screen.findAllByText("Annexure 5 — Visitor Register")).not.toHaveLength(0);
    expect(api.get).toHaveBeenCalledWith("/safeguarding", { params: { limit: 200, status: "" } });
  });

  it("needs a PDF before saving", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click((await screen.findAllByRole("button", { name: /add document/i }))[0]!);
    await user.type(screen.getByLabelText(/^Title/), "Visitor register");
    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByText("Please choose the PDF document.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalledWith("/safeguarding", expect.anything(), undefined);
  });

  it("uploads a PDF with its first-page cover, suggests the title and pages, and publishes it", async () => {
    const user = userEvent.setup();
    pdf.readPdf.mockResolvedValue({ pages: 3, cover: new Blob(["cover"], { type: "image/webp" }) });
    const uploadedPdf = { name: "Annexure_6-Code of Conduct.pdf", url: "https://files.example.org/a6.pdf", kind: "pdf", size: 90000, publicId: "a6.pdf", resourceType: "raw" };
    const uploadedCover = { name: "annexure-6-code-of-conduct-cover.webp", url: "https://files.example.org/a6.webp", kind: "image", publicId: "a6", resourceType: "image" };
    api.post.mockImplementation((path: string, body: FormData) => {
      if (path === "/uploads") {
        const file = body.get("file") as File;
        return Promise.resolve({ data: { success: true, data: file.type === "application/pdf" ? uploadedPdf : uploadedCover } });
      }
      return Promise.resolve({ data: { success: true } });
    });

    renderPage();
    await user.click((await screen.findAllByRole("button", { name: /add document/i }))[0]!);
    await user.upload(screen.getByLabelText("Choose a PDF"), new File(["%PDF-1.4"], "Annexure_6-Code of Conduct.pdf", { type: "application/pdf" }));

    expect(await screen.findByRole("link", { name: "Annexure_6-Code of Conduct.pdf" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Annexure 6 Code of Conduct");
    expect(screen.getByLabelText(/^Short description/)).toHaveValue("PDF document · 3 pages");

    await user.clear(screen.getByLabelText(/^Title/));
    await user.type(screen.getByLabelText(/^Title/), "Annexure 6 — Code of Conduct");
    await user.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/safeguarding",
        { title: "Annexure 6 — Code of Conduct", description: "PDF document · 3 pages", status: "published", pages: 3, attachments: [uploadedPdf, uploadedCover] },
        undefined,
      ),
    );
  });

  it("refuses files that are not PDFs or are too large", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPage();
    await user.click((await screen.findAllByRole("button", { name: /add document/i }))[0]!);
    await user.upload(screen.getByLabelText("Choose a PDF"), new File(["x"], "photo.jpg", { type: "image/jpeg" }));
    expect(await screen.findByText("Please choose a PDF file.")).toBeInTheDocument();
    const big = new File(["x"], "big.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await user.upload(screen.getByLabelText("Choose a PDF"), big);
    expect(await screen.findByText(/larger than 10 MB/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
});
