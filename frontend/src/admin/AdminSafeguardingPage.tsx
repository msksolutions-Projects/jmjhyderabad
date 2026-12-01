import { PdfLibraryPage, type PdfLibraryConfig } from "./PdfLibraryPage";

const config: PdfLibraryConfig = {
  id: "sg",
  endpoint: "/safeguarding",
  heading: "Safeguarding",
  intro: "PDFs shown on the website’s Safeguarding page, after the Province’s five official documents.",
  noun: "document",
  icon: "shield",
  titleHint: "“Annexure 5 — Visitor Register”",
  descriptionLabel: "Short description",
  descriptionHint: "“Visitor register · 2 pages”",
  autoDescription: true,
};

/** Admin → Safeguarding: PDFs for the website's Safeguarding page. */
export function AdminSafeguardingPage() {
  return <PdfLibraryPage config={config} />;
}
