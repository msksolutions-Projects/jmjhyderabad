import { PdfLibraryPage, type PdfLibraryConfig } from "./PdfLibraryPage";

const config: PdfLibraryConfig = {
  id: "nf",
  endpoint: "/newsflash",
  heading: "News Flash",
  intro: "Issues shown on the website’s News Flash page, newest first, before the earlier issues.",
  noun: "issue",
  icon: "news",
  titleHint: "“News Flash 7”",
  descriptionLabel: "Date or period",
  descriptionHint: "“January – March 2026”",
  autoDescription: false,
};

/** Admin → News Flash: PDF issues for the website's News Flash page. */
export function AdminNewsFlashPage() {
  return <PdfLibraryPage config={config} />;
}
