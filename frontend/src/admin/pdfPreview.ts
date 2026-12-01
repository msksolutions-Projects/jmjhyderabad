/**
 * Reads a PDF in the admin's browser: counts its pages and draws the first page as a picture,
 * used as the document's cover on the website's Safeguarding page (like the existing cards).
 *
 * pdf.js is loaded only when an admin picks a PDF, so the public website never downloads it.
 */
export interface PdfInfo {
  pages: number;
  /** WebP (or JPEG) picture of page 1, about 900 px tall; null if the page could not be drawn. */
  cover: Blob | null;
}

const COVER_HEIGHT = 900;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function readPdf(file: File): Promise<PdfInfo> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    let cover: Blob | null = null;
    try {
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: COVER_HEIGHT / base.height });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = "#ffffff"; // PDFs without a background would otherwise be transparent
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport }).promise;
        cover = (await toBlob(canvas, "image/webp", 0.85)) ?? (await toBlob(canvas, "image/jpeg", 0.85));
      }
    } catch {
      cover = null; // an unusual PDF: still upload it, just without a cover picture
    }
    return { pages: doc.numPages, cover };
  } finally {
    void doc.destroy();
  }
}

/** "Annexure_5-visitor register.pdf" -> "Annexure 5 visitor register" */
export const titleFromFileName = (name: string) =>
  name
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const pagesLabel = (pages?: number) => (pages ? `${pages} page${pages === 1 ? "" : "s"}` : "");
