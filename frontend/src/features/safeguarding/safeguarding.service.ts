import type { Attachment } from "@/features/attachments/attachments";
import { apiGet } from "@/features/news/news.service";

/** A safeguarding PDF added through the admin (Admin → Safeguarding). */
export interface UploadedSafeguardingDoc {
  _id: string;
  title: string;
  description?: string;
  pages?: number;
  attachments?: Attachment[];
  createdAt: string;
}

/** What a document card needs. */
export interface SafeguardingCardData {
  key: string;
  title: string;
  description?: string;
  file: string;
  bytes: number;
  thumbnail?: string;
  downloadName?: string;
}

/** Published documents, oldest first, so new ones appear after the earlier ones. */
export async function fetchSafeguardingDocs(signal?: AbortSignal): Promise<SafeguardingCardData[]> {
  const body = await apiGet<{ data?: UploadedSafeguardingDoc[] }>("/safeguarding", { status: "published", limit: 200 }, signal);
  const docs = [...(body.data ?? [])].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const cards: SafeguardingCardData[] = [];
  for (const doc of docs) {
    const pdf = doc.attachments?.find((a) => a.kind === "pdf");
    if (!pdf) continue;
    const cover = doc.attachments?.find((a) => a.kind === "image");
    const card: SafeguardingCardData = { key: doc._id, title: doc.title, file: pdf.url, bytes: pdf.size ?? 0, downloadName: pdf.name };
    if (doc.description) card.description = doc.description;
    if (cover) card.thumbnail = cover.thumbUrl || cover.url;
    cards.push(card);
  }
  return cards;
}
