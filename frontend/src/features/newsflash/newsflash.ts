import type { Attachment } from "@/features/attachments/attachments";
import { apiGet } from "@/features/news/news.service";

export interface FlashIssue {
  /** Unique key for lists (issues added through the admin); falls back to the title. */
  key?: string;
  title: string;
  /** A promised issue whose file has not yet been delivered. */
  status?: "pending";
  /** A locally hosted PDF in frontend/public. */
  file?: string;
  cover?: string;
  date?: string;
  bytes?: number;
  /** File name to save as (issues added through the admin). */
  downloadName?: string;
}

/** Local PDF routes only; no external Drive links. */
export function issueLinks(issue: FlashIssue) {
  return { view: issue.file ?? "", download: issue.file ?? "", cover: issue.cover };
}

export type Kind = "jubilee" | "newsflash";

/** Issues listed in public/data/newsflash.json (no rebuild needed to add one). */
export async function fetchIssues(kind: Kind, signal?: AbortSignal): Promise<FlashIssue[]> {
  const response = await fetch("/data/newsflash.json", { signal });
  if (!response.ok) throw new Error("The list of issues could not be loaded.");
  const data = (await response.json()) as Partial<Record<Kind, FlashIssue[]>>;
  return Array.isArray(data[kind]) ? data[kind]! : [];
}


interface UploadedIssue {
  _id: string;
  title: string;
  description?: string;
  attachments?: Attachment[];
  createdAt: string;
}

/** News Flash issues added through Admin → News Flash, newest first. */
export async function fetchUploadedIssues(signal?: AbortSignal): Promise<FlashIssue[]> {
  const body = await apiGet<{ data?: UploadedIssue[] }>("/newsflash", { status: "published", limit: 200 }, signal);
  const issues = [...(body.data ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const list: FlashIssue[] = [];
  for (const issue of issues) {
    const pdf = issue.attachments?.find((a) => a.kind === "pdf");
    if (!pdf) continue;
    const cover = issue.attachments?.find((a) => a.kind === "image");
    const item: FlashIssue = { key: issue._id, title: issue.title, file: pdf.url, downloadName: pdf.name };
    if (issue.description) item.date = issue.description;
    if (pdf.size) item.bytes = pdf.size;
    if (cover) item.cover = cover.thumbUrl || cover.url;
    list.push(item);
  }
  return list;
}
