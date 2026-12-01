import { useCallback, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Attachment } from "@/features/attachments/attachments";
import { formatSize } from "@/features/attachments/attachments";
import adminApi from "./adminApi";
import { useResource } from "./useResource";
import { useAttachmentDraft, type AttachmentDraft } from "./useAttachmentDraft";
import { ConfirmDialog, Drawer, Empty, LoadError, Pill, SkeletonRows } from "./ui";
import { useToast } from "./adminContext";
import { StatusSwitch, Toolbar } from "./ManagerParts";
import { useManagerState } from "./useManagerState";
import { apiError, formatDate, type SafeguardingItem } from "./utils";
import { pagesLabel, readPdf, titleFromFileName } from "./pdfPreview";

/** Cloudinary's free plan stores files up to 10 MB. */
const MAX_PDF_MB = 10;
const EMPTY = { title: "", description: "", status: "published" };
const NO_CATEGORIES: readonly string[] = [];

const pdfOf = (list: Attachment[]) => list.find((a) => a.kind === "pdf");
const coverOf = (list: Attachment[]) => list.find((a) => a.kind === "image");

async function upload(file: File, onProgress?: (percent: number) => void): Promise<Attachment> {
  const data = new FormData();
  data.append("file", file);
  const res = await adminApi.post("/uploads", data, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return res.data.data as Attachment;
}

/** Choose one PDF: it is read for its page count and first-page picture, then both are uploaded. */
function PdfField({
  draft,
  pages,
  onRead,
  onBusy,
}: {
  draft: AttachmentDraft;
  pages?: number;
  onRead: (info: { pages?: number; fileName: string }) => void;
  onBusy: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"" | "reading" | "uploading">("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const pdf = pdfOf(draft.list);
  const cover = coverOf(draft.list);

  const choose = async (file?: File | null) => {
    if (!file) return;
    setError("");
    if (!(file.type === "application/pdf" || /\.pdf$/i.test(file.name))) return setError("Please choose a PDF file.");
    if (file.size > MAX_PDF_MB * 1024 * 1024) return setError(`This PDF is larger than ${MAX_PDF_MB} MB. Please make it smaller (for example with iLovePDF “Compress PDF”) and try again.`);

    onBusy(true);
    try {
      setPhase("reading");
      let info: { pages?: number; cover: Blob | null } = { cover: null };
      try {
        info = await readPdf(file);
      } catch {
        info = { cover: null }; // e.g. password-protected: upload it anyway, without a cover picture
      }

      setPhase("uploading");
      setProgress(0);
      const uploadedPdf = await upload(new File([file], file.name, { type: "application/pdf" }), setProgress);
      draft.markFresh(uploadedPdf);
      let uploadedCover: Attachment | null = null;
      if (info.cover) {
        const base = titleFromFileName(file.name).toLowerCase().replace(/[^a-z0-9]+/g, "-") || "document";
        const ext = info.cover.type === "image/webp" ? "webp" : "jpg";
        uploadedCover = await upload(new File([info.cover], `${base}-cover.${ext}`, { type: info.cover.type })).catch(() => null);
        if (uploadedCover) draft.markFresh(uploadedCover);
      }

      // Replace any earlier choice (files uploaded in this session are deleted again).
      draft.list.forEach((a) => draft.drop(a));
      draft.setList(uploadedCover ? [uploadedPdf, uploadedCover] : [uploadedPdf]);
      onRead({ pages: info.pages, fileName: file.name });
    } catch (err) {
      setError(apiError(err, "The PDF could not be uploaded. Please try again."));
    } finally {
      setPhase("");
      onBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const busy = phase !== "";

  return (
    <div className="a-field">
      <span className="a-label">
        PDF document <small>Up to {MAX_PDF_MB} MB</small>
      </span>
      <input
        ref={input}
        id="safeguarding-pdf"
        type="file"
        accept="application/pdf,.pdf"
        hidden
        aria-label="Choose a PDF"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      {busy ? (
        <div className="a-drop" aria-live="polite">
          <span className="a-spin" />
          <strong>{phase === "reading" ? "Reading the PDF…" : `Uploading… ${progress}%`}</strong>
          <span>{phase === "reading" ? "Counting pages and making the cover picture." : "Please keep this window open."}</span>
        </div>
      ) : pdf ? (
        <div className="a-sg-file">
          {cover ? <img src={cover.thumbUrl || cover.url} alt="" /> : <span className="a-sg-file__icon"><Icon name="file" /></span>}
          <div className="a-sg-file__info">
            <a href={pdf.url} target="_blank" rel="noopener noreferrer">{pdf.name}</a>
            <span>{[pagesLabel(pages), formatSize(pdf.size)].filter(Boolean).join(" · ")}</span>
            <button type="button" className="a-btn a-btn--ghost" onClick={() => input.current?.click()}>
              <Icon name="upload" /> Replace PDF
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor="safeguarding-pdf"
          className={`a-drop${over ? " is-over" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void choose(e.dataTransfer.files?.[0]);
          }}
        >
          <Icon name="upload" />
          <strong>Choose a PDF or drag it here</strong>
          <span>The cover picture is made automatically from the first page.</span>
        </label>
      )}
      {error && <span className="a-hint" style={{ color: "#8c2a20" }} role="alert">{error}</span>}
    </div>
  );
}

/** Admin → Safeguarding: PDFs shown on the website's Safeguarding page, after the Province's five official documents. */
export function AdminSafeguardingPage() {
  const toast = useToast();
  const { items: raw, loading, error, load, save, remove } = useResource<SafeguardingItem>("/safeguarding", { limit: 200, status: "" }, "documents");
  const items = useMemo(() => raw.map((d) => ({ ...d, category: "document" })), [raw]);
  const haystack = useCallback((d: SafeguardingItem) => `${d.title} ${d.description ?? ""}`, []);
  const m = useManagerState(items, haystack);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [pages, setPages] = useState<number | undefined>();
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<SafeguardingItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const files = useAttachmentDraft();

  const set = (field: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY);
    setPages(undefined);
    files.reset();
    setFormError("");
    m.setEditorOpen(true);
  };
  const openEdit = (item: SafeguardingItem) => {
    setEditingId(item._id);
    setForm({ title: item.title, description: item.description ?? "", status: item.status });
    setPages(item.pages);
    files.reset(item.attachments ?? []);
    setFormError("");
    m.setEditorOpen(true);
  };
  const { setEditorOpen } = m;
  const { discard } = files;
  const close = useCallback(() => {
    discard();
    setEditorOpen(false);
  }, [discard, setEditorOpen]);

  /** After a PDF is chosen: suggest a title and a "… · N pages" description if those are still empty. */
  const onRead = ({ pages: count, fileName }: { pages?: number; fileName: string }) => {
    setPages(count);
    setForm((f) => ({
      ...f,
      title: f.title.trim() ? f.title : titleFromFileName(fileName).slice(0, 200),
      description: f.description.trim() ? f.description : ["PDF document", pagesLabel(count)].filter(Boolean).join(" · "),
    }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFormError("");
    if (busy) return setFormError("Please wait for the PDF to finish uploading.");
    if (!pdfOf(files.list)) return setFormError("Please choose the PDF document.");
    if (form.title.trim().length < 3) return setFormError("The title needs at least 3 characters.");
    setSaving(true);
    try {
      await save({ ...form, pages, attachments: files.list }, editingId);
      files.commit();
      m.setEditorOpen(false);
      toast(editingId ? "Document updated" : form.status === "published" ? "Document published" : "Draft saved");
    } catch (err) {
      setFormError(apiError(err, "Failed to save the document."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await remove(toDelete._id);
      toast("Document deleted");
      setToDelete(null);
    } catch (err) {
      toast(apiError(err, "Failed to delete the document."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const actions = (item: SafeguardingItem) => {
    const pdf = pdfOf(item.attachments ?? []);
    return (
      <div className="a-actions">
        {pdf && (
          <a className="a-icon-btn" href={pdf.url} target="_blank" rel="noopener noreferrer" aria-label={`Open the PDF of ${item.title}`} title="Open PDF">
            <Icon name="external" />
          </a>
        )}
        <button type="button" className="a-icon-btn" onClick={() => openEdit(item)} aria-label={`Edit ${item.title}`} title="Edit">
          <Icon name="edit" />
        </button>
        <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={() => setToDelete(item)} aria-label={`Delete ${item.title}`} title="Delete">
          <Icon name="trash" />
        </button>
      </div>
    );
  };

  const thumb = (item: SafeguardingItem) => {
    const cover = coverOf(item.attachments ?? []);
    return cover ? <img className="a-sg-thumb" src={cover.thumbUrl || cover.url} alt="" loading="lazy" /> : <span className="a-sg-thumb a-sg-thumb--icon"><Icon name="file" /></span>;
  };

  return (
    <>
      <div className="a-head">
        <div>
          <h1>Safeguarding</h1>
          <p>PDFs shown on the website&rsquo;s Safeguarding page, after the Province&rsquo;s five official documents.</p>
        </div>
        <div className="a-head__actions">
          <button type="button" className="a-btn" onClick={openCreate}>
            <Icon name="plus" /> Add document
          </button>
        </div>
      </div>

      <section className="a-card">
        <Toolbar
          status={m.status}
          counts={m.counts}
          onStatus={m.setStatus}
          query={m.query}
          onQuery={m.setQuery}
          category={m.category}
          onCategory={m.setCategory}
          categories={NO_CATEGORIES}
          placeholder="Search documents"
        />
        {loading ? (
          <SkeletonRows />
        ) : error ? (
          <LoadError message={error} onRetry={load} />
        ) : m.filtered.length === 0 ? (
          items.length === 0 ? (
            <Empty icon="shield" title="No documents added yet" text="Add a safeguarding PDF to show it on the website." action={<button type="button" className="a-btn" onClick={openCreate}><Icon name="plus" /> Add document</button>} />
          ) : (
            <Empty icon="search" title="Nothing matches" text="Try another search or status." />
          )
        ) : (
          <>
            <div className="a-table-wrap a-only-desktop">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {m.filtered.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="a-sg-row">
                          {thumb(item)}
                          <div>
                            <div className="a-table__title">{item.title}</div>
                            {item.description && <div className="a-table__sub">{item.description}</div>}
                          </div>
                        </div>
                      </td>
                      <td><Pill value={item.status} /></td>
                      <td style={{ whiteSpace: "nowrap", color: "var(--a-ink-2)" }}>{formatDate(item.createdAt)}</td>
                      <td>{actions(item)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="a-mobile-list a-only-mobile">
              {m.filtered.map((item) => (
                <div className="a-mobile-item" key={item._id}>
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    {thumb(item)}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="a-table__title">{item.title}</div>
                      <div className="a-list__meta">{formatDate(item.createdAt)}</div>
                    </div>
                    {actions(item)}
                  </div>
                  <div><Pill value={item.status} /></div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <Drawer
        open={m.editorOpen}
        title={editingId ? "Edit document" : "Add a safeguarding document"}
        onClose={close}
        footer={
          <>
            <button type="button" className="a-btn a-btn--ghost" onClick={close}>Cancel</button>
            <button type="submit" form="safeguarding-form" className="a-btn" disabled={saving || busy}>
              {saving ? <span className="a-spin" /> : <Icon name="check" />}
              {saving ? "Saving…" : editingId ? "Save changes" : form.status === "published" ? "Publish" : "Save draft"}
            </button>
          </>
        }
      >
        <form id="safeguarding-form" className="a-form" onSubmit={handleSave} noValidate>
          {formError && (
            <div className="a-alert a-alert--error" role="alert"><Icon name="alert" /><span>{formError}</span></div>
          )}
          <PdfField draft={files} pages={pages} onRead={onRead} onBusy={setBusy} />
          <div className="a-field">
            <label htmlFor="sg-title">Title <small>Shown on the card, e.g. “Annexure 5 — Visitor Register”</small></label>
            <input id="sg-title" className="a-input" value={form.title} onChange={(e) => set("title")(e.target.value)} required minLength={3} maxLength={200} />
          </div>
          <div className="a-field">
            <label htmlFor="sg-description">Short description <small>Optional · e.g. “Visitor register · 2 pages”</small></label>
            <input id="sg-description" className="a-input" value={form.description} onChange={(e) => set("description")(e.target.value)} maxLength={200} />
          </div>
          <StatusSwitch value={form.status} onChange={set("status")} />
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this document?"
        message={`“${toDelete?.title ?? ""}” and its PDF will be removed from the website. This cannot be undone.`}
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
